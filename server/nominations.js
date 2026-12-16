export const nominationCatalog = [
  { category: 'Успешный успех', category_description: '', title: 'Гринд года', description: 'За упорную работу ради цели', emoji: '🎯' },
  { category: 'Лор братика', category_description: 'Главные жизненные события и сюжетные повороты за год.', title: 'Сценаристы перегнули', description: 'За невероятное количество событий за год', emoji: '🎬' },
  { category: 'Любовь, отношения и делюжен', category_description: '', title: 'Френдзона Premium', description: 'За выдающиеся успехи в дружбе с девушками', emoji: '💌' },
  { category: 'Факапы и потеря ауры', category_description: 'За решения, после которых вся компания задавалась вопросами.', title: '−1000 ауры', description: 'За самый неловкий момент года', emoji: '🫣' },
  { category: 'Вайб и образ жизни', category_description: '', title: 'Мистер «Мне похуй»', description: 'За феноменальное отсутствие переживаний', emoji: '😎' },
  { category: 'За заслуги перед бро', category_description: 'Роль каждого внутри вашей компании.', title: 'Бро на все случаи жизни', description: 'За готовность помочь в любой момент', emoji: '🤝' },
  { category: 'Мемы, рофлы и легендарные истории', category_description: '', title: 'Разрыв ебала года', description: 'За момент, когда смеялись абсолютно все', emoji: '😂' },
  { category: 'Прокачка персонажа (с переменным успехом)', category_description: '', title: 'Начну с понедельника', description: 'За грандиозные нереализованные планы', emoji: '📅' },
];

// Update the existing demo once, retaining nomination IDs and subsequent admin edits.
export function applyNominationCatalog(db) {
  const marker = 'nomination_catalog_2026_v1';
  db.exec('BEGIN IMMEDIATE');
  try {
    const columns = db.prepare('PRAGMA table_info(nominations)').all().map(c => c.name);
    if (!columns.includes('category')) db.exec("ALTER TABLE nominations ADD COLUMN category TEXT NOT NULL DEFAULT ''");
    if (!columns.includes('category_description')) db.exec("ALTER TABLE nominations ADD COLUMN category_description TEXT NOT NULL DEFAULT ''");
    if (!db.prepare('SELECT 1 FROM settings WHERE key=?').get(marker)) {
      const current = db.prepare('SELECT id FROM nominations ORDER BY id').all();
      if (current.length && current.length !== 8) throw new Error('Для обновления каталога нужны восемь номинаций.');
      const insert = db.prepare('INSERT INTO nominations(title,description,emoji,category,category_description) VALUES (?,?,?,?,?)');
      const update = db.prepare('UPDATE nominations SET title=?,description=?,emoji=?,category=?,category_description=? WHERE id=?');
      nominationCatalog.forEach((nomination, i) => {
        const values = [nomination.title, nomination.description, nomination.emoji, nomination.category, nomination.category_description];
        if (current.length) update.run(...values, current[i].id);
        else insert.run(...values);
      });
      db.prepare('INSERT INTO settings(key,value) VALUES (?,?)').run(marker, 'applied');
    }
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
