import React from 'react';
import {UsersBackupExport,UsersBackupImport} from './UsersBackup.jsx';
export function BrowserUsersAdmin({state,api,onImported}){
 return <section className="admin"><div className="page-heading"><h1>Пользователи.</h1></div><div className="browser-backup-actions"><UsersBackupExport api={api}/><UsersBackupImport onImported={onImported}/></div><p className="muted small">Загрузка JSON меняет аккаунты в этом браузере. Чтобы обновить их для всех, замени users.json в опубликованном сайте. Создание и редактирование аккаунтов доступны в локальной панели.</p><div className="browser-user-list">{(state.users||[]).map(person=><div key={person.id}><strong>{person.name}</strong><span>{person.login}</span><small>{person.role==='root'?'Организатор':person.role==='voter'?'Только голосует':'Номинант и голосующий'}</small></div>)}</div></section>;
}
