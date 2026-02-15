import initSqlJs from 'sql.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = path.join(__dirname, '..', 'data', 'repairs.db');

let db = null;
let currentDbPath = DB_PATH;
const TOOL_SEED = [
  { id: 'tool_multimeter', tool_key: 'multimeter', label: 'Multimetro', available: 1 },
  { id: 'tool_psu', tool_key: 'psu', label: 'Fuente de poder', available: 1 },
  { id: 'tool_oscilloscope', tool_key: 'oscilloscope', label: 'Osciloscopio', available: 1 },
  { id: 'tool_microscope', tool_key: 'microscope', label: 'Microscopio', available: 1 },
  { id: 'tool_thermal_camera', tool_key: 'thermal_camera', label: 'Camara termica', available: 1 },
  { id: 'tool_soldering_iron', tool_key: 'soldering_iron', label: 'Cautin / microsoldadura', available: 1 },
  { id: 'tool_hot_air', tool_key: 'hot_air', label: 'Estacion de aire caliente', available: 1 },
];

export async function getDb(dbPath) {
  if (db) return db;

  const SQL = await initSqlJs();
  currentDbPath = dbPath || DB_PATH;
  const isMemory = currentDbPath === ':memory:';

  if (!isMemory) {
    const dataDir = path.dirname(currentDbPath);
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
  }

  if (!isMemory && fs.existsSync(currentDbPath)) {
    const buffer = fs.readFileSync(currentDbPath);
    db = new SQL.Database(buffer);
  } else {
    db = new SQL.Database();
  }

  // Create tables
  db.run(`
    CREATE TABLE IF NOT EXISTS repairs (
      id TEXT PRIMARY KEY,
      order_number TEXT UNIQUE,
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

  // Add order_number column if missing (migration for existing DBs)
  try {
    db.run(`ALTER TABLE repairs ADD COLUMN order_number TEXT UNIQUE`);
  } catch (_e) { /* column already exists */ }

  // Add client_id / equipment_id FKs if missing (Phase 1c migration)
  try { db.run(`ALTER TABLE repairs ADD COLUMN client_id TEXT REFERENCES clients(id)`); } catch (_e) { /**/ }
  try { db.run(`ALTER TABLE repairs ADD COLUMN equipment_id TEXT REFERENCES equipment(id)`); } catch (_e) { /**/ }

  db.run(`
    CREATE TABLE IF NOT EXISTS order_number_seq (
      prefix TEXT NOT NULL,
      year_month TEXT NOT NULL,
      last_seq INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (prefix, year_month)
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS clients (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      phone TEXT,
      email TEXT,
      address TEXT,
      company TEXT,
      notes TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS equipment (
      id TEXT PRIMARY KEY,
      client_id TEXT,
      type TEXT DEFAULT 'other',
      brand TEXT,
      model TEXT,
      serial_number TEXT,
      board_number TEXT,
      notes TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE SET NULL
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

  db.run(`
    CREATE TABLE IF NOT EXISTS ai_messages (
      id TEXT PRIMARY KEY,
      repair_id TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'error', 'system')),
      content TEXT NOT NULL,
      usage_input_tokens INTEGER,
      usage_output_tokens INTEGER,
      model TEXT,
      meta_json TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (repair_id) REFERENCES repairs(id) ON DELETE CASCADE
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS ai_context_summaries (
      id TEXT PRIMARY KEY,
      repair_id TEXT NOT NULL,
      summary_text TEXT NOT NULL,
      last_message_at TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (repair_id) REFERENCES repairs(id) ON DELETE CASCADE
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS measurement_tasks (
      id TEXT PRIMARY KEY,
      repair_id TEXT NOT NULL,
      source_message_id TEXT,
      component_ref TEXT,
      net_name TEXT,
      probe_point TEXT,
      expected_value TEXT,
      unit TEXT,
      condition_text TEXT,
      priority INTEGER DEFAULT 0,
      status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'done', 'skipped')),
      measured_value TEXT,
      notes TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      completed_at TEXT,
      FOREIGN KEY (repair_id) REFERENCES repairs(id) ON DELETE CASCADE,
      FOREIGN KEY (source_message_id) REFERENCES ai_messages(id) ON DELETE SET NULL
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS workshop_tools (
      id TEXT PRIMARY KEY,
      tool_key TEXT NOT NULL UNIQUE,
      label TEXT NOT NULL,
      available INTEGER DEFAULT 1 CHECK (available IN (0,1)),
      notes TEXT,
      updated_at TEXT DEFAULT (datetime('now'))
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS repair_tool_overrides (
      id TEXT PRIMARY KEY,
      repair_id TEXT NOT NULL,
      tool_key TEXT NOT NULL,
      available INTEGER NOT NULL CHECK (available IN (0,1)),
      notes TEXT,
      updated_at TEXT DEFAULT (datetime('now')),
      UNIQUE (repair_id, tool_key),
      FOREIGN KEY (repair_id) REFERENCES repairs(id) ON DELETE CASCADE,
      FOREIGN KEY (tool_key) REFERENCES workshop_tools(tool_key) ON DELETE CASCADE
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS diagnoses (
      id TEXT PRIMARY KEY,
      repair_id TEXT NOT NULL,
      diagnosis_number INTEGER NOT NULL DEFAULT 1,
      title TEXT NOT NULL,
      type TEXT DEFAULT 'diagnostic',
      involves_repair INTEGER DEFAULT 0,
      conclusion TEXT,
      status TEXT DEFAULT 'in_progress',
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (repair_id) REFERENCES repairs(id) ON DELETE CASCADE
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS status_history (
      id TEXT PRIMARY KEY,
      repair_id TEXT NOT NULL,
      from_status TEXT,
      to_status TEXT NOT NULL,
      notes TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (repair_id) REFERENCES repairs(id) ON DELETE CASCADE
    )
  `);

  db.run(`
    CREATE INDEX IF NOT EXISTS idx_ai_messages_repair_created
    ON ai_messages (repair_id, created_at DESC)
  `);

  db.run(`
    CREATE INDEX IF NOT EXISTS idx_ai_context_summaries_repair_created
    ON ai_context_summaries (repair_id, created_at DESC)
  `);

  db.run(`
    CREATE INDEX IF NOT EXISTS idx_measurement_tasks_repair_status
    ON measurement_tasks (repair_id, status, created_at DESC)
  `);

  db.run(`
    CREATE INDEX IF NOT EXISTS idx_repair_tool_overrides_repair
    ON repair_tool_overrides (repair_id)
  `);

  seedWorkshopTools(db);

  saveDb();
  return db;
}

function seedWorkshopTools(database) {
  const countResult = database.exec('SELECT COUNT(*) FROM workshop_tools');
  const count = countResult?.[0]?.values?.[0]?.[0] || 0;
  if (count > 0) return;

  TOOL_SEED.forEach(tool => {
    database.run(
      'INSERT INTO workshop_tools (id, tool_key, label, available) VALUES (?, ?, ?, ?)',
      [tool.id, tool.tool_key, tool.label, tool.available]
    );
  });
}

export function saveDb() {
  if (!db) return;
  if (currentDbPath === ':memory:') return;
  const data = db.export();
  const buffer = Buffer.from(data);
  fs.writeFileSync(currentDbPath, buffer);
}

export function resetDb() {
  if (db) {
    db.close();
    db = null;
  }
  currentDbPath = DB_PATH;
}
