import {ensureVoterRole} from './user-roles.js';
import {applyBallotComments} from './ballot-comments.js';
import {applyTopThreeBallots} from './ballot-migrations.js';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { randomBytes, scryptSync } from 'node:crypto';
import { applyNominationCatalog } from './nominations.js';

export const dataDir = process.env.DATA_DIR || fileURLToPath(new URL('../data/', import.meta.url));
mkdirSync(dataDir, { recursive: true });
mkdirSync(dataDir + '/media', { recursive: true });
export const db = new DatabaseSync(dataDir + '/awards.sqlite');
db.exec(`
PRAGMA foreign_keys=ON;
PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS users (
 id INTEGER PRIMARY KEY, login TEXT NOT NULL UNIQUE COLLATE NOCASE,
 name TEXT NOT NULL, password_hash TEXT NOT NULL,
 role TEXT NOT NULL CHECK(role IN ('root','participant','voter')), avatar TEXT
);
CREATE TABLE IF NOT EXISTS nominations (
 id INTEGER PRIMARY KEY, title TEXT NOT NULL, description TEXT NOT NULL, emoji TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS ballots (
 voter_id INTEGER NOT NULL REFERENCES users(id), nomination_id INTEGER NOT NULL REFERENCES nominations(id),
 ranking_json TEXT NOT NULL, comment TEXT NOT NULL DEFAULT '', updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(voter_id, nomination_id)
);
CREATE TABLE IF NOT EXISTS vote_file_imports (voter_id INTEGER PRIMARY KEY REFERENCES users(id), imported_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS sessions (
 token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), expires INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
`);
ensureVoterRole(db);

export function hashPassword(password) {
 const salt = randomBytes(16).toString('hex');
 return salt + ':' + scryptSync(password, salt, 64).toString('hex');
}
export function setting(key) { return db.prepare('SELECT value FROM settings WHERE key=?').get(key)?.value; }
export function putSetting(key, value) { db.prepare('INSERT OR REPLACE INTO settings(key,value) VALUES (?,?)').run(key, value); }
if (!setting('seed')) putSetting('seed', randomBytes(16).toString('hex'));
if (!setting('closed')) putSetting('closed', 'false');
if (!db.prepare("SELECT id FROM users WHERE role='root'").get()) {
 const password = process.env.ROOT_PASSWORD || randomBytes(15).toString('base64url');
 db.prepare('INSERT INTO users(login,name,password_hash,role) VALUES (?,?,?,?)').run('root','Организатор',hashPassword(password),'root');
 if (!process.env.ROOT_PASSWORD) {
   writeFileSync(dataDir + '/first-login.txt', 'Логин: root\nПароль: ' + password + '\n', { mode: 0o600 });
   console.log('Данные первого входа: data/first-login.txt');
 }
}
applyNominationCatalog(db);

applyTopThreeBallots(db);

applyBallotComments(db);
