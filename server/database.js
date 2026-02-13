import initSqlJs from 'sql.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = path.join(__dirname, '..', 'data', 'repairs.db');

let db = null;

export async function getDb() {
  if (db) return db;

  const SQL = await initSqlJs();
  const dataDir = path.dirname(DB_PATH);

  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  if (fs.existsSync(DB_PATH)) {
    const buffer = fs.readFileSync(DB_PATH);
    db = new SQL.Database(buffer);
  } else {
    db = new SQL.Database();
  }

  // Create tables
  db.run(`
    CREATE TABLE IF NOT EXISTS repairs (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      device_model TEXT,
      serial_number TEXT,
      client_name TEXT,
      description TEXT,
      status TEXT DEFAULT 'active',
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS repair_steps (
      id TEXT PRIMARY KEY,
      repair_id TEXT NOT NULL,
      step_number INTEGER,
      title TEXT NOT NULL,
      description TEXT,
      step_type TEXT DEFAULT 'action',
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (repair_id) REFERENCES repairs(id) ON DELETE CASCADE
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS measurements (
      id TEXT PRIMARY KEY,
      repair_id TEXT NOT NULL,
      step_id TEXT,
      label TEXT NOT NULL,
      value TEXT NOT NULL,
      unit TEXT,
      expected_value TEXT,
      is_normal INTEGER DEFAULT 1,
      notes TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (repair_id) REFERENCES repairs(id) ON DELETE CASCADE
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS components (
      id TEXT PRIMARY KEY,
      repair_id TEXT NOT NULL,
      name TEXT NOT NULL,
      reference TEXT,
      action TEXT DEFAULT 'checked',
      status TEXT DEFAULT 'pending',
      notes TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (repair_id) REFERENCES repairs(id) ON DELETE CASCADE
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS schematics (
      id TEXT PRIMARY KEY,
      repair_id TEXT NOT NULL,
      model TEXT,
      file_name TEXT NOT NULL,
      file_path TEXT NOT NULL,
      notes TEXT,
      text_content TEXT,
      uploaded_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (repair_id) REFERENCES repairs(id) ON DELETE CASCADE
    )
  `);

  saveDb();
  return db;
}

export function saveDb() {
  if (!db) return;
  const data = db.export();
  const buffer = Buffer.from(data);
  fs.writeFileSync(DB_PATH, buffer);
}
