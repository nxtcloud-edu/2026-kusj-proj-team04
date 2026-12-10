import {DatabaseSync} from 'node:sqlite';
import {mkdirSync} from 'node:fs';
import {resolve, dirname} from 'node:path';

if (!process.argv[2]) throw new Error('Usage: npm run backup -- <new-backup-path>');
const source = resolve(process.env.DB_PATH || './data/library.db');
const target = resolve(process.argv[2]);
if (source === target) throw new Error('Backup must use a new path');
mkdirSync(dirname(target), {recursive: true});
const db = new DatabaseSync(source, {readOnly: true});
try {db.exec(`VACUUM INTO '${target.replaceAll("'", "''")}'`); console.log('SQLite backup created.');}
finally {db.close();}
