import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import pdfParse from 'pdf-parse';
import { fileURLToPath } from 'url';
import { v4 as uuidv4 } from 'uuid';
import { getDb, saveDb, resetDb } from './database.js';
import aiService from './ai-service.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const UPLOAD_DIR = path.join(__dirname, '..', 'uploads', 'schematics');

if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const timestamp = Date.now();
    const safeName = file.originalname.replace(/\s+/g, '_');
    cb(null, `${timestamp}-${safeName}`);
  },
});

const upload = multer({
  storage,
  fileFilter: (_req, file, cb) => {
    if (file.mimetype !== 'application/pdf') {
      return cb(new Error('Solo se permiten archivos PDF'));
    }
    cb(null, true);
  },
  limits: { fileSize: 12 * 1024 * 1024 },
});

const app = express();
const PORT = 3001;

app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));

// ============ CLIENTS ============

// List clients (with optional search)
app.get('/api/clients', async (req, res) => {
  const db = await getDb();
  const { search } = req.query;
  let query = 'SELECT * FROM clients';
  const params = [];

  if (search && search.trim()) {
    query += ` WHERE name LIKE ? OR phone LIKE ? OR email LIKE ? OR company LIKE ?`;
    const term = `%${search.trim()}%`;
    params.push(term, term, term, term);
  }

  query += ' ORDER BY name ASC';
  const results = db.exec(query, params);
  if (!results.length || !results[0].values.length) return res.json([]);

  const columns = results[0].columns;
  const rows = results[0].values.map(row => {
    const obj = {};
    columns.forEach((col, i) => (obj[col] = row[i]));
    return obj;
  });

  res.json(rows);
});

// Get single client with their repairs
app.get('/api/clients/:id', async (req, res) => {
  const db = await getDb();
  const { id } = req.params;

  const client = execOne(db, 'SELECT * FROM clients WHERE id = ?', [id]);
  if (!client) return res.status(404).json({ error: 'Client not found' });

  // Get repairs linked to this client (by client_id FK or legacy client_name)
  client.repairs = execAll(
    db,
    `SELECT id, order_number, title, device_model, status, created_at, updated_at
     FROM repairs
     WHERE client_id = ? OR (client_id IS NULL AND client_name = ?)
     ORDER BY updated_at DESC`,
    [id, client.name]
  );

  res.json(client);
});

// Create client
app.post('/api/clients', async (req, res) => {
  const db = await getDb();
  const id = uuidv4();
  const { name, phone, email, address, company, notes } = req.body;

  if (!name || !name.trim()) {
    return res.status(400).json({ error: 'El nombre del cliente es requerido' });
  }

  db.run(
    `INSERT INTO clients (id, name, phone, email, address, company, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [id, name.trim(), phone || null, email || null, address || null, company || null, notes || null]
  );

  saveDb();
  const client = execOne(db, 'SELECT * FROM clients WHERE id = ?', [id]);
  res.status(201).json(client);
});

// Update client
app.put('/api/clients/:id', async (req, res) => {
  const db = await getDb();
  const { id } = req.params;
  const existing = execOne(db, 'SELECT id FROM clients WHERE id = ?', [id]);
  if (!existing) return res.status(404).json({ error: 'Client not found' });

  const { name, phone, email, address, company, notes } = req.body;

  if (!name || !name.trim()) {
    return res.status(400).json({ error: 'El nombre del cliente es requerido' });
  }

  db.run(
    `UPDATE clients SET name=?, phone=?, email=?, address=?, company=?, notes=?, updated_at=datetime('now')
     WHERE id=?`,
    [name.trim(), phone || null, email || null, address || null, company || null, notes || null, id]
  );

  saveDb();
  const client = execOne(db, 'SELECT * FROM clients WHERE id = ?', [id]);
  res.json(client);
});

// Delete client
app.delete('/api/clients/:id', async (req, res) => {
  const db = await getDb();
  const { id } = req.params;
  const existing = execOne(db, 'SELECT id FROM clients WHERE id = ?', [id]);
  if (!existing) return res.status(404).json({ error: 'Client not found' });

  db.run('DELETE FROM clients WHERE id = ?', [id]);
  saveDb();
  res.json({ success: true });
});

// ============ EQUIPMENT ============

// List equipment (with optional search and client filter)
app.get('/api/equipment', async (req, res) => {
  const db = await getDb();
  const { search, client_id } = req.query;
  let query = `SELECT e.*, c.name as client_name
               FROM equipment e
               LEFT JOIN clients c ON e.client_id = c.id`;
  const conditions = [];
  const params = [];

  if (client_id) {
    conditions.push('e.client_id = ?');
    params.push(client_id);
  }

  if (search && search.trim()) {
    conditions.push(`(e.brand LIKE ? OR e.model LIKE ? OR e.serial_number LIKE ? OR e.board_number LIKE ?)`);
    const term = `%${search.trim()}%`;
    params.push(term, term, term, term);
  }

  if (conditions.length) query += ' WHERE ' + conditions.join(' AND ');
  query += ' ORDER BY e.updated_at DESC';

  const results = db.exec(query, params);
  if (!results.length || !results[0].values.length) return res.json([]);

  const columns = results[0].columns;
  const rows = results[0].values.map(row => {
    const obj = {};
    columns.forEach((col, i) => (obj[col] = row[i]));
    return obj;
  });

  res.json(rows);
});

// Get single equipment
app.get('/api/equipment/:id', async (req, res) => {
  const db = await getDb();
  const { id } = req.params;

  const results = db.exec(
    `SELECT e.*, c.name as client_name
     FROM equipment e
     LEFT JOIN clients c ON e.client_id = c.id
     WHERE e.id = ?`,
    [id]
  );

  if (!results.length || !results[0].values.length) {
    return res.status(404).json({ error: 'Equipment not found' });
  }

  const columns = results[0].columns;
  const equipment = {};
  columns.forEach((col, i) => (equipment[col] = results[0].values[0][i]));
  res.json(equipment);
});

// Create equipment
app.post('/api/equipment', async (req, res) => {
  const db = await getDb();
  const id = uuidv4();
  const { client_id, type, brand, model, serial_number, board_number, notes } = req.body;

  if (!brand && !model) {
    return res.status(400).json({ error: 'Se requiere al menos marca o modelo' });
  }

  // Validate client exists if specified
  if (client_id) {
    const client = execOne(db, 'SELECT id FROM clients WHERE id = ?', [client_id]);
    if (!client) return res.status(400).json({ error: 'Cliente no encontrado' });
  }

  db.run(
    `INSERT INTO equipment (id, client_id, type, brand, model, serial_number, board_number, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, client_id || null, type || 'other', brand || null, model || null, serial_number || null, board_number || null, notes || null]
  );

  saveDb();
  // Return with client_name joined
  const results = db.exec(
    `SELECT e.*, c.name as client_name FROM equipment e LEFT JOIN clients c ON e.client_id = c.id WHERE e.id = ?`,
    [id]
  );
  const columns = results[0].columns;
  const equipment = {};
  columns.forEach((col, i) => (equipment[col] = results[0].values[0][i]));
  res.status(201).json(equipment);
});

// Update equipment
app.put('/api/equipment/:id', async (req, res) => {
  const db = await getDb();
  const { id } = req.params;
  const existing = execOne(db, 'SELECT id FROM equipment WHERE id = ?', [id]);
  if (!existing) return res.status(404).json({ error: 'Equipment not found' });

  const { client_id, type, brand, model, serial_number, board_number, notes } = req.body;

  if (!brand && !model) {
    return res.status(400).json({ error: 'Se requiere al menos marca o modelo' });
  }

  db.run(
    `UPDATE equipment SET client_id=?, type=?, brand=?, model=?, serial_number=?, board_number=?, notes=?, updated_at=datetime('now')
     WHERE id=?`,
    [client_id || null, type || 'other', brand || null, model || null, serial_number || null, board_number || null, notes || null, id]
  );

  saveDb();
  const results = db.exec(
    `SELECT e.*, c.name as client_name FROM equipment e LEFT JOIN clients c ON e.client_id = c.id WHERE e.id = ?`,
    [id]
  );
  const columns = results[0].columns;
  const equipment = {};
  columns.forEach((col, i) => (equipment[col] = results[0].values[0][i]));
  res.json(equipment);
});

// Delete equipment
app.delete('/api/equipment/:id', async (req, res) => {
  const db = await getDb();
  const { id } = req.params;
  const existing = execOne(db, 'SELECT id FROM equipment WHERE id = ?', [id]);
  if (!existing) return res.status(404).json({ error: 'Equipment not found' });

  db.run('DELETE FROM equipment WHERE id = ?', [id]);
  saveDb();
  res.json({ success: true });
});

// ============ REPAIRS ============

// Get all repairs
app.get('/api/repairs', async (req, res) => {
  const db = await getDb();
  const { status } = req.query;
  let query = 'SELECT * FROM repairs';
  const params = [];

  if (status && status !== 'all') {
    query += ' WHERE status = ?';
    params.push(status);
  }

  query += ' ORDER BY updated_at DESC';
  const repairs = db.exec(query, params);

  if (!repairs.length) return res.json([]);

  const columns = repairs[0].columns;
  const rows = repairs[0].values.map(row => {
    const obj = {};
    columns.forEach((col, i) => (obj[col] = row[i]));
    return obj;
  });

  res.json(rows);
});

// Get single repair with all related data
app.get('/api/repairs/:id', async (req, res) => {
  const db = await getDb();
  const { id } = req.params;

  const repair = execOne(db, 'SELECT * FROM repairs WHERE id = ?', [id]);
  if (!repair) return res.status(404).json({ error: 'Repair not found' });

  repair.steps = execAll(db, 'SELECT * FROM repair_steps WHERE repair_id = ? ORDER BY step_number ASC', [id]);
  repair.measurements = execAll(db, 'SELECT * FROM measurements WHERE repair_id = ? ORDER BY created_at DESC', [id]);
  repair.components = execAll(db, 'SELECT * FROM components WHERE repair_id = ? ORDER BY created_at DESC', [id]);
  repair.schematics = execAll(db, 'SELECT * FROM schematics WHERE repair_id = ? ORDER BY uploaded_at DESC', [id]);

  res.json(repair);
});

// Create repair
// ============ ORDER NUMBER GENERATION ============
function generateOrderNumber(db, prefix = 'OT') {
  const now = new Date();
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yearMonth = `${yy}${mm}`;

  // Get or create sequence for this prefix+month
  const existing = execOne(
    db,
    'SELECT last_seq FROM order_number_seq WHERE prefix = ? AND year_month = ?',
    [prefix, yearMonth]
  );

  let nextSeq;
  if (existing) {
    nextSeq = existing.last_seq + 1;
    db.run(
      'UPDATE order_number_seq SET last_seq = ? WHERE prefix = ? AND year_month = ?',
      [nextSeq, prefix, yearMonth]
    );
  } else {
    nextSeq = 1;
    db.run(
      'INSERT INTO order_number_seq (prefix, year_month, last_seq) VALUES (?, ?, ?)',
      [prefix, yearMonth, nextSeq]
    );
  }

  return `${prefix}-${yearMonth}-${String(nextSeq).padStart(5, '0')}`;
}

app.post('/api/repairs', async (req, res) => {
  const db = await getDb();
  const id = uuidv4();
  const orderNumber = generateOrderNumber(db);
  const { title, device_model, serial_number, client_name, description, client_id, equipment_id } = req.body;

  db.run(
    `INSERT INTO repairs (id, order_number, title, device_model, serial_number, client_name, description, client_id, equipment_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, orderNumber, title, device_model || null, serial_number || null, client_name || null, description || null, client_id || null, equipment_id || null]
  );

  saveDb();
  const repair = execOne(db, 'SELECT * FROM repairs WHERE id = ?', [id]);
  res.status(201).json(repair);
});

// Update repair
app.put('/api/repairs/:id', async (req, res) => {
  const db = await getDb();
  const { id } = req.params;

  // Fetch current values so partial updates are safe (undefined fields keep current value)
  const current = execOne(db, 'SELECT * FROM repairs WHERE id = ?', [id]);
  if (!current) return res.status(404).json({ error: 'Repair not found' });

  const title = req.body.title !== undefined ? req.body.title : current.title;
  const device_model = req.body.device_model !== undefined ? req.body.device_model : current.device_model;
  const serial_number = req.body.serial_number !== undefined ? req.body.serial_number : current.serial_number;
  const client_name = req.body.client_name !== undefined ? req.body.client_name : current.client_name;
  const description = req.body.description !== undefined ? req.body.description : current.description;
  const status = req.body.status !== undefined ? req.body.status : current.status;
  const client_id = req.body.client_id !== undefined ? (req.body.client_id || null) : current.client_id;
  const equipment_id = req.body.equipment_id !== undefined ? (req.body.equipment_id || null) : current.equipment_id;

  // Auto-log status transition to status_history
  if (status !== current.status) {
    db.run(
      `INSERT INTO status_history (id, repair_id, from_status, to_status)
       VALUES (?, ?, ?, ?)`,
      [uuidv4(), id, current.status, status]
    );
  }

  db.run(
    `UPDATE repairs SET title=?, device_model=?, serial_number=?, client_name=?, description=?, status=?, client_id=?, equipment_id=?, updated_at=datetime('now')
     WHERE id=?`,
    [title, device_model, serial_number, client_name, description, status, client_id, equipment_id, id]
  );

  saveDb();
  const repair = execOne(db, 'SELECT * FROM repairs WHERE id = ?', [id]);
  res.json(repair);
});

// Delete repair
app.delete('/api/repairs/:id', async (req, res) => {
  const db = await getDb();
  const { id } = req.params;
  db.run('DELETE FROM repair_steps WHERE repair_id = ?', [id]);
  db.run('DELETE FROM measurements WHERE repair_id = ?', [id]);
  db.run('DELETE FROM components WHERE repair_id = ?', [id]);
  db.run('DELETE FROM repairs WHERE id = ?', [id]);
  saveDb();
  res.json({ success: true });
});

// ============ STEPS ============

app.post('/api/repairs/:repairId/steps', async (req, res) => {
  const db = await getDb();
  const { repairId } = req.params;
  const id = uuidv4();
  const { title, description, step_type } = req.body;

  // Get next step number
  const result = execOne(db, 'SELECT COALESCE(MAX(step_number), 0) + 1 as next_num FROM repair_steps WHERE repair_id = ?', [repairId]);
  const stepNumber = result.next_num;

  db.run(
    'INSERT INTO repair_steps (id, repair_id, step_number, title, description, step_type) VALUES (?, ?, ?, ?, ?, ?)',
    [id, repairId, stepNumber, title, description || null, step_type || 'action']
  );

  db.run("UPDATE repairs SET updated_at = datetime('now') WHERE id = ?", [repairId]);
  saveDb();

  const step = execOne(db, 'SELECT * FROM repair_steps WHERE id = ?', [id]);
  res.status(201).json(step);
});

app.delete('/api/steps/:id', async (req, res) => {
  const db = await getDb();
  const { id } = req.params;
  db.run('DELETE FROM repair_steps WHERE id = ?', [id]);
  saveDb();
  res.json({ success: true });
});

// ============ MEASUREMENTS ============

app.post('/api/repairs/:repairId/measurements', async (req, res) => {
  const db = await getDb();
  const { repairId } = req.params;
  const id = uuidv4();
  const { label, value, unit, expected_value, is_normal, notes, step_id } = req.body;

  db.run(
    `INSERT INTO measurements (id, repair_id, step_id, label, value, unit, expected_value, is_normal, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, repairId, step_id || null, label, value, unit || null, expected_value || null, is_normal ?? 1, notes || null]
  );

  db.run("UPDATE repairs SET updated_at = datetime('now') WHERE id = ?", [repairId]);
  saveDb();

  const measurement = execOne(db, 'SELECT * FROM measurements WHERE id = ?', [id]);
  res.status(201).json(measurement);
});

app.delete('/api/measurements/:id', async (req, res) => {
  const db = await getDb();
  const { id } = req.params;
  db.run('DELETE FROM measurements WHERE id = ?', [id]);
  saveDb();
  res.json({ success: true });
});

// ============ COMPONENTS ============

app.post('/api/repairs/:repairId/components', async (req, res) => {
  const db = await getDb();
  const { repairId } = req.params;
  const id = uuidv4();
  const { name, reference, action, status, notes } = req.body;

  db.run(
    `INSERT INTO components (id, repair_id, name, reference, action, status, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [id, repairId, name, reference || null, action || 'checked', status || 'pending', notes || null]
  );

  db.run("UPDATE repairs SET updated_at = datetime('now') WHERE id = ?", [repairId]);
  saveDb();

  const component = execOne(db, 'SELECT * FROM components WHERE id = ?', [id]);
  res.status(201).json(component);
});

app.put('/api/components/:id', async (req, res) => {
  const db = await getDb();
  const { id } = req.params;
  const { name, reference, action, status, notes } = req.body;

  db.run(
    'UPDATE components SET name=?, reference=?, action=?, status=?, notes=? WHERE id=?',
    [name, reference, action, status, notes, id]
  );

  saveDb();
  const component = execOne(db, 'SELECT * FROM components WHERE id = ?', [id]);
  res.json(component);
});

app.delete('/api/components/:id', async (req, res) => {
  const db = await getDb();
  const { id } = req.params;
  db.run('DELETE FROM components WHERE id = ?', [id]);
  saveDb();
  res.json({ success: true });
});

// ============ SCHEMATICS ============

app.get('/api/repairs/:repairId/schematics', async (req, res) => {
  const db = await getDb();
  const { repairId } = req.params;
  const schematics = execAll(db, 'SELECT * FROM schematics WHERE repair_id = ? ORDER BY uploaded_at DESC', [repairId]);
  res.json(schematics);
});

app.post(
  '/api/repairs/:repairId/schematics',
  upload.single('file'),
  async (req, res) => {
    const db = await getDb();
    const { repairId } = req.params;
    const repair = execOne(db, 'SELECT * FROM repairs WHERE id = ?', [repairId]);
    if (!repair) return res.status(404).json({ error: 'Repair not found' });

    if (!req.file) return res.status(400).json({ error: 'Archivo PDF requerido' });

    const { model, notes } = req.body;
    const id = uuidv4();
    const storedPath = path.posix.join('uploads', 'schematics', path.basename(req.file.filename));
    let textContent = '';

    try {
      const buffer = fs.readFileSync(req.file.path);
      const parsed = await pdfParse(buffer);
      textContent = (parsed.text || '').slice(0, 20000);
    } catch (error) {
      console.warn('No se pudo extraer texto del PDF:', error.message);
    }

    db.run(
      `INSERT INTO schematics (id, repair_id, model, file_name, file_path, notes, text_content)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        repairId,
        model || repair.device_model || null,
        req.file.originalname,
        `/${storedPath}`,
        notes || null,
        textContent,
      ]
    );

    saveDb();
    const schematic = execOne(db, 'SELECT * FROM schematics WHERE id = ?', [id]);
    res.status(201).json(schematic);
  }
);

app.delete('/api/schematics/:id', async (req, res) => {
  const db = await getDb();
  const { id } = req.params;
  const schematic = execOne(db, 'SELECT * FROM schematics WHERE id = ?', [id]);
  if (!schematic) return res.status(404).json({ error: 'Schematic not found' });

  const absolutePath = path.join(__dirname, '..', schematic.file_path.replace(/^\//, ''));
  if (fs.existsSync(absolutePath)) {
    fs.unlinkSync(absolutePath);
  }

  db.run('DELETE FROM schematics WHERE id = ?', [id]);
  saveDb();
  res.json({ success: true });
});

// ============ DIAGNOSES ============

// List diagnoses for a repair
app.get('/api/repairs/:repairId/diagnoses', async (req, res) => {
  const db = await getDb();
  const { repairId } = req.params;
  const diagnoses = execAll(
    db,
    'SELECT * FROM diagnoses WHERE repair_id = ? ORDER BY diagnosis_number ASC',
    [repairId]
  );
  res.json(diagnoses);
});

// Create diagnosis
app.post('/api/repairs/:repairId/diagnoses', async (req, res) => {
  const db = await getDb();
  const { repairId } = req.params;
  const id = uuidv4();
  const { title, type, involves_repair } = req.body;

  if (!title || !title.trim()) {
    return res.status(400).json({ error: 'Se requiere un título para el diagnóstico' });
  }

  // Auto-increment diagnosis_number for this repair
  const last = execOne(
    db,
    'SELECT MAX(diagnosis_number) as max_num FROM diagnoses WHERE repair_id = ?',
    [repairId]
  );
  const nextNum = (last?.max_num || 0) + 1;

  db.run(
    `INSERT INTO diagnoses (id, repair_id, diagnosis_number, title, type, involves_repair)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [id, repairId, nextNum, title.trim(), type || 'diagnostic', involves_repair ? 1 : 0]
  );

  saveDb();
  const diagnosis = execOne(db, 'SELECT * FROM diagnoses WHERE id = ?', [id]);
  res.status(201).json(diagnosis);
});

// Update diagnosis
app.put('/api/diagnoses/:id', async (req, res) => {
  const db = await getDb();
  const { id } = req.params;
  const existing = execOne(db, 'SELECT id FROM diagnoses WHERE id = ?', [id]);
  if (!existing) return res.status(404).json({ error: 'Diagnosis not found' });

  const { title, type, involves_repair, conclusion, status } = req.body;

  db.run(
    `UPDATE diagnoses SET title=?, type=?, involves_repair=?, conclusion=?, status=?, updated_at=datetime('now')
     WHERE id=?`,
    [title, type || 'diagnostic', involves_repair ? 1 : 0, conclusion || null, status || 'in_progress', id]
  );

  saveDb();
  const diagnosis = execOne(db, 'SELECT * FROM diagnoses WHERE id = ?', [id]);
  res.json(diagnosis);
});

// Delete diagnosis
app.delete('/api/diagnoses/:id', async (req, res) => {
  const db = await getDb();
  const { id } = req.params;
  const existing = execOne(db, 'SELECT id FROM diagnoses WHERE id = ?', [id]);
  if (!existing) return res.status(404).json({ error: 'Diagnosis not found' });

  db.run('DELETE FROM diagnoses WHERE id = ?', [id]);
  saveDb();
  res.json({ success: true });
});

// ============ STATUS HISTORY ============

// Get status history for a repair (timeline)
app.get('/api/repairs/:repairId/status-history', async (req, res) => {
  const db = await getDb();
  const { repairId } = req.params;
  const history = execAll(
    db,
    'SELECT * FROM status_history WHERE repair_id = ? ORDER BY created_at ASC',
    [repairId]
  );
  res.json(history);
});

// Manually log a status change (usually auto-logged by PUT /api/repairs/:id)
app.post('/api/repairs/:repairId/status-history', async (req, res) => {
  const db = await getDb();
  const { repairId } = req.params;
  const id = uuidv4();
  const { from_status, to_status, notes } = req.body;

  if (!to_status) {
    return res.status(400).json({ error: 'to_status es requerido' });
  }

  db.run(
    `INSERT INTO status_history (id, repair_id, from_status, to_status, notes)
     VALUES (?, ?, ?, ?, ?)`,
    [id, repairId, from_status || null, to_status, notes || null]
  );

  saveDb();
  const entry = execOne(db, 'SELECT * FROM status_history WHERE id = ?', [id]);
  res.status(201).json(entry);
});

// ============ AI MESSAGES ============

app.get('/api/repairs/:repairId/ai/messages', async (req, res) => {
  const db = await getDb();
  const { repairId } = req.params;
  const repair = execOne(db, 'SELECT id FROM repairs WHERE id = ?', [repairId]);
  if (!repair) return res.status(404).json({ error: 'Repair not found' });

  const requestedLimit = Number.parseInt(req.query.limit, 10);
  const limit = Number.isFinite(requestedLimit) ? Math.min(Math.max(requestedLimit, 1), 200) : 50;
  const before = normalizeSqliteDate(req.query.before);
  const params = [repairId];
  let query = 'SELECT * FROM ai_messages WHERE repair_id = ?';

  if (before) {
    query += ' AND created_at < ?';
    params.push(before);
  }

  query += ' ORDER BY created_at DESC LIMIT ?';
  params.push(limit + 1);

  const rows = execAll(db, query, params);
  const hasMore = rows.length > limit;
  const items = rows.slice(0, limit).reverse().map(formatAiMessage);
  res.json({ items, has_more: hasMore });
});

app.post('/api/repairs/:repairId/ai/chat', async (req, res) => {
  const { repairId } = req.params;
  const { message, client_message_id } = req.body || {};
  if (!message || !String(message).trim()) {
    return res.status(400).json({ error: 'message requerido' });
  }

  if (!aiService.hasApiKey()) {
    return res.status(400).json({ error: 'API key no configurada' });
  }

  const db = await getDb();
  const repair = execOne(db, 'SELECT id FROM repairs WHERE id = ?', [repairId]);
  if (!repair) return res.status(404).json({ error: 'Repair not found' });

  try {
    const result = await runAiChatExchange(db, repairId, String(message).trim(), client_message_id || null);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ============ MEASUREMENT TASKS ============

app.get('/api/repairs/:repairId/measurement-tasks', async (req, res) => {
  const db = await getDb();
  const { repairId } = req.params;
  const { status } = req.query;
  const repair = execOne(db, 'SELECT id FROM repairs WHERE id = ?', [repairId]);
  if (!repair) return res.status(404).json({ error: 'Repair not found' });

  const params = [repairId];
  let query = 'SELECT * FROM measurement_tasks WHERE repair_id = ?';
  if (status && status !== 'all') {
    query += ' AND status = ?';
    params.push(status);
  }
  query += ' ORDER BY created_at DESC';

  const tasks = execAll(db, query, params);
  res.json(tasks);
});

app.patch('/api/measurement-tasks/:id', async (req, res) => {
  const db = await getDb();
  const { id } = req.params;
  const task = execOne(db, 'SELECT * FROM measurement_tasks WHERE id = ?', [id]);
  if (!task) return res.status(404).json({ error: 'Measurement task not found' });

  const allowed = [
    'component_ref',
    'net_name',
    'probe_point',
    'expected_value',
    'unit',
    'condition_text',
    'priority',
    'status',
    'measured_value',
    'notes',
  ];
  const updates = {};
  allowed.forEach(key => {
    if (Object.prototype.hasOwnProperty.call(req.body || {}, key)) {
      updates[key] = req.body[key];
    }
  });

  if (Object.prototype.hasOwnProperty.call(updates, 'status')) {
    const validStatuses = new Set(['pending', 'done', 'skipped']);
    if (!validStatuses.has(updates.status)) {
      return res.status(400).json({ error: 'status invalido' });
    }
  }

  const keys = Object.keys(updates);
  if (!keys.length) {
    return res.status(400).json({ error: 'No hay campos para actualizar' });
  }

  const sets = [];
  const values = [];
  keys.forEach(key => {
    sets.push(`${key} = ?`);
    values.push(updates[key]);
  });

  if (updates.status === 'done' || updates.status === 'skipped') {
    sets.push("completed_at = datetime('now')");
  } else if (updates.status === 'pending') {
    sets.push('completed_at = NULL');
  }

  db.run(`UPDATE measurement_tasks SET ${sets.join(', ')} WHERE id = ?`, [...values, id]);
  saveDb();
  const updatedTask = execOne(db, 'SELECT * FROM measurement_tasks WHERE id = ?', [id]);
  res.json(updatedTask);
});

app.post('/api/measurement-tasks/:id/submit', async (req, res) => {
  const db = await getDb();
  const { id } = req.params;
  const task = execOne(db, 'SELECT * FROM measurement_tasks WHERE id = ?', [id]);
  if (!task) return res.status(404).json({ error: 'Measurement task not found' });

  const measuredValue = req.body?.measured_value ?? task.measured_value;
  if (measuredValue === undefined || measuredValue === null || String(measuredValue).trim() === '') {
    return res.status(400).json({ error: 'measured_value requerido' });
  }

  const notes = req.body?.notes ?? task.notes ?? null;
  db.run(
    `UPDATE measurement_tasks
     SET measured_value = ?, notes = ?, status = 'done', completed_at = datetime('now')
     WHERE id = ?`,
    [String(measuredValue), notes, id]
  );

  const measurementId = uuidv4();
  const label = [task.net_name, task.component_ref].filter(Boolean).join(' / ') || 'Medicion desde IA';
  db.run(
    `INSERT INTO measurements (id, repair_id, step_id, label, value, unit, expected_value, is_normal, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      measurementId,
      task.repair_id,
      null,
      label,
      String(measuredValue),
      task.unit || null,
      task.expected_value || null,
      1,
      notes,
    ]
  );

  saveDb();
  const updatedTask = execOne(db, 'SELECT * FROM measurement_tasks WHERE id = ?', [id]);
  const measurement = execOne(db, 'SELECT * FROM measurements WHERE id = ?', [measurementId]);

  // Check if all pending tasks for this repair are now completed
  const remainingPending = execAll(
    db,
    `SELECT id FROM measurement_tasks WHERE repair_id = ? AND status = 'pending'`,
    [task.repair_id]
  );

  let aiResponse = null;
  if (remainingPending.length === 0) {
    // All measurement tasks done — auto-trigger AI with a summary of completed measurements
    const completedTasks = execAll(
      db,
      `SELECT * FROM measurement_tasks WHERE repair_id = ? AND source_message_id = ? AND status = 'done'`,
      [task.repair_id, task.source_message_id]
    );

    const summaryLines = completedTasks.map(t => {
      const ref = [t.component_ref, t.net_name].filter(Boolean).join(' / ') || 'Punto';
      const expected = t.expected_value ? ` (esperado: ${t.expected_value}${t.unit || ''})` : '';
      return `- ${ref}: ${t.measured_value}${t.unit || ''}${expected}${t.notes ? ` — ${t.notes}` : ''}`;
    });

    const autoMessage = `[Mediciones completadas]\n${summaryLines.join('\n')}\n\nAnaliza estos resultados y dime qué debo hacer a continuación.`;

    try {
      aiResponse = await runAiChatExchange(db, task.repair_id, autoMessage);
    } catch (_err) {
      // Non-critical: if AI fails, we still return the task/measurement
    }
  }

  res.json({ task: updatedTask, measurement, ai_response: aiResponse });
});

// ============ TOOLS ============

app.get('/api/tools', async (_req, res) => {
  const db = await getDb();
  const tools = execAll(db, 'SELECT * FROM workshop_tools ORDER BY label ASC');
  res.json(tools);
});

app.put('/api/tools', async (req, res) => {
  const db = await getDb();
  const inputTools = Array.isArray(req.body) ? req.body : req.body?.tools;
  if (!Array.isArray(inputTools)) {
    return res.status(400).json({ error: 'tools debe ser un arreglo' });
  }

  for (const item of inputTools) {
    if (!item?.tool_key) continue;
    const existing = execOne(db, 'SELECT * FROM workshop_tools WHERE tool_key = ?', [item.tool_key]);
    const parsedAvailable = parseBoolToSql(item.available);
    const available = parsedAvailable ?? existing?.available ?? 1;
    const label = item.label ?? existing?.label ?? item.tool_key;
    const notes = Object.prototype.hasOwnProperty.call(item, 'notes') ? item.notes : (existing?.notes ?? null);
    const id = existing?.id || `tool_${item.tool_key}`;

    db.run(
      `INSERT OR REPLACE INTO workshop_tools (id, tool_key, label, available, notes, updated_at)
       VALUES (?, ?, ?, ?, ?, datetime('now'))`,
      [id, item.tool_key, label, available, notes]
    );
  }

  saveDb();
  const tools = execAll(db, 'SELECT * FROM workshop_tools ORDER BY label ASC');
  res.json(tools);
});

app.get('/api/repairs/:repairId/tools', async (req, res) => {
  const db = await getDb();
  const { repairId } = req.params;
  const repair = execOne(db, 'SELECT id FROM repairs WHERE id = ?', [repairId]);
  if (!repair) return res.status(404).json({ error: 'Repair not found' });

  const tools = getEffectiveTools(db, repairId);
  res.json(tools);
});

app.put('/api/repairs/:repairId/tools', async (req, res) => {
  const db = await getDb();
  const { repairId } = req.params;
  const repair = execOne(db, 'SELECT id FROM repairs WHERE id = ?', [repairId]);
  if (!repair) return res.status(404).json({ error: 'Repair not found' });

  const inputTools = Array.isArray(req.body) ? req.body : req.body?.tools;
  if (!Array.isArray(inputTools)) {
    return res.status(400).json({ error: 'tools debe ser un arreglo' });
  }

  for (const item of inputTools) {
    if (!item?.tool_key) continue;
    const baseTool = execOne(db, 'SELECT * FROM workshop_tools WHERE tool_key = ?', [item.tool_key]);
    if (!baseTool) continue;

    const parsedAvailable = parseBoolToSql(item.available);
    if (parsedAvailable === null) continue;

    const existing = execOne(
      db,
      'SELECT * FROM repair_tool_overrides WHERE repair_id = ? AND tool_key = ?',
      [repairId, item.tool_key]
    );
    const notes = Object.prototype.hasOwnProperty.call(item, 'notes') ? item.notes : (existing?.notes ?? null);
    const id = existing?.id || uuidv4();

    db.run(
      `INSERT OR REPLACE INTO repair_tool_overrides (id, repair_id, tool_key, available, notes, updated_at)
       VALUES (?, ?, ?, ?, ?, datetime('now'))`,
      [id, repairId, item.tool_key, parsedAvailable, notes]
    );
  }

  saveDb();
  const tools = getEffectiveTools(db, repairId);
  res.json(tools);
});

// ============ HELPERS ============

function execAll(db, query, params = []) {
  const result = db.exec(query, params);
  if (!result.length) return [];
  const columns = result[0].columns;
  return result[0].values.map(row => {
    const obj = {};
    columns.forEach((col, i) => (obj[col] = row[i]));
    return obj;
  });
}

function execOne(db, query, params = []) {
  const rows = execAll(db, query, params);
  return rows[0] || null;
}

function normalizeSqliteDate(value) {
  if (!value || typeof value !== 'string') return null;
  return value.replace('T', ' ').replace('Z', '');
}

function formatAiMessage(message) {
  if (!message) return null;
  let meta = null;
  if (message.meta_json) {
    try {
      meta = JSON.parse(message.meta_json);
    } catch (_error) {
      meta = null;
    }
  }

  return {
    ...message,
    meta,
  };
}

function parseBoolToSql(value) {
  if (value === true || value === 1 || value === '1' || value === 'true') return 1;
  if (value === false || value === 0 || value === '0' || value === 'false') return 0;
  return null;
}

function getRepairContext(db, repairId) {
  const repair = execOne(db, 'SELECT * FROM repairs WHERE id = ?', [repairId]);
  if (!repair) return null;

  const steps = execAll(db, 'SELECT * FROM repair_steps WHERE repair_id = ? ORDER BY step_number', [repairId]);
  const measurements = execAll(db, 'SELECT * FROM measurements WHERE repair_id = ? ORDER BY created_at DESC', [repairId]);
  const components = execAll(db, 'SELECT * FROM components WHERE repair_id = ?', [repairId]);
  const schematics = execAll(db, 'SELECT * FROM schematics WHERE repair_id = ? ORDER BY uploaded_at DESC', [repairId]);
  const tools = getEffectiveTools(db, repairId);
  const summary = execOne(
    db,
    'SELECT * FROM ai_context_summaries WHERE repair_id = ? ORDER BY created_at DESC LIMIT 1',
    [repairId]
  );
  const recentMessages = execAll(
    db,
    'SELECT id, role, content, created_at FROM ai_messages WHERE repair_id = ? ORDER BY created_at DESC LIMIT 20',
    [repairId]
  ).reverse();

  return {
    repair,
    steps,
    measurements,
    components,
    schematics,
    tools,
    summary,
    recent_messages: recentMessages,
  };
}

function insertAiMessage(db, message) {
  db.run(
    `INSERT INTO ai_messages
      (id, repair_id, role, content, usage_input_tokens, usage_output_tokens, model, meta_json)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      message.id,
      message.repair_id,
      message.role,
      message.content,
      message.usage_input_tokens ?? null,
      message.usage_output_tokens ?? null,
      message.model ?? null,
      message.meta_json ?? null,
    ]
  );
  return execOne(db, 'SELECT * FROM ai_messages WHERE id = ?', [message.id]);
}

function createMeasurementTasks(db, repairId, sourceMessageId, measurementRequests = []) {
  if (!Array.isArray(measurementRequests) || !measurementRequests.length) return [];

  const created = [];
  measurementRequests.forEach(request => {
    const id = uuidv4();
    db.run(
      `INSERT INTO measurement_tasks
        (id, repair_id, source_message_id, component_ref, net_name, probe_point, expected_value, unit, condition_text, priority, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
      [
        id,
        repairId,
        sourceMessageId,
        request.component_ref || null,
        request.net_name || null,
        request.probe_point || null,
        request.expected_value || null,
        request.unit || null,
        request.condition_text || null,
        Number.isFinite(request.priority) ? request.priority : 0,
      ]
    );
    const task = execOne(db, 'SELECT * FROM measurement_tasks WHERE id = ?', [id]);
    created.push(task);
  });

  return created;
}

function getEffectiveTools(db, repairId) {
  const rows = execAll(
    db,
    `SELECT
      wt.id AS workshop_tool_id,
      wt.tool_key,
      wt.label,
      wt.available AS global_available,
      wt.notes AS global_notes,
      rto.id AS override_id,
      rto.available AS override_available,
      rto.notes AS override_notes,
      COALESCE(rto.available, wt.available) AS available,
      COALESCE(rto.notes, wt.notes) AS notes
    FROM workshop_tools wt
    LEFT JOIN repair_tool_overrides rto
      ON rto.tool_key = wt.tool_key AND rto.repair_id = ?
    ORDER BY wt.label ASC`,
    [repairId]
  );
  return rows;
}

async function runAiChatExchange(db, repairId, userText, clientMessageId = null) {
  const context = getRepairContext(db, repairId);
  if (!context) {
    const error = new Error('Repair not found');
    error.status = 404;
    throw error;
  }

  const userMessage = insertAiMessage(db, {
    id: uuidv4(),
    repair_id: repairId,
    role: 'user',
    content: userText,
    meta_json: clientMessageId ? JSON.stringify({ client_message_id: clientMessageId }) : null,
  });

  try {
    const aiResult = await aiService.getDiagnosticAssistance(
      {
        ...context,
        recent_messages: [...(context.recent_messages || []), userMessage].slice(-20),
      },
      userText
    );

    const assistantMessage = insertAiMessage(db, {
      id: uuidv4(),
      repair_id: repairId,
      role: aiResult?.success === false ? 'error' : 'assistant',
      content: aiResult?.response || aiResult?.error || 'Sin respuesta generada',
      usage_input_tokens: aiResult?.usage?.input_tokens ?? null,
      usage_output_tokens: aiResult?.usage?.output_tokens ?? null,
      model: aiResult?.model || 'gpt-4o-mini',
      meta_json: null,
    });

    const measurementRequests = Array.isArray(aiResult?.measurement_requests)
      ? aiResult.measurement_requests
      : [];
    const measurementTasksCreated = createMeasurementTasks(
      db,
      repairId,
      assistantMessage.id,
      measurementRequests
    );

    maybeCreateContextSummary(db, repairId);
    saveDb();

    return {
      user_message: formatAiMessage(userMessage),
      assistant_message: {
        ...formatAiMessage(assistantMessage),
        usage: {
          input_tokens: aiResult?.usage?.input_tokens ?? 0,
          output_tokens: aiResult?.usage?.output_tokens ?? 0,
          model: aiResult?.model || 'gpt-4o-mini',
        },
      },
      actions: {
        measurement_tasks_created: measurementTasksCreated,
      },
    };
  } catch (error) {
    const errorMessage = insertAiMessage(db, {
      id: uuidv4(),
      repair_id: repairId,
      role: 'error',
      content: error.message || 'Error al generar respuesta',
      meta_json: null,
    });
    saveDb();
    error.message_record = formatAiMessage(errorMessage);
    throw error;
  }
}

function maybeCreateContextSummary(db, repairId) {
  const totalResult = execOne(db, 'SELECT COUNT(*) AS count FROM ai_messages WHERE repair_id = ?', [repairId]);
  const totalMessages = Number(totalResult?.count || 0);
  if (totalMessages < 20 || totalMessages % 20 !== 0) return;

  const recentMessages = execAll(
    db,
    'SELECT role, content, created_at FROM ai_messages WHERE repair_id = ? ORDER BY created_at DESC LIMIT 20',
    [repairId]
  ).reverse();
  if (!recentMessages.length) return;

  const summaryLines = recentMessages.map(msg => {
    const role = msg.role === 'assistant' ? 'Asistente' : msg.role === 'user' ? 'Tecnico' : msg.role;
    const content = String(msg.content || '').replace(/\s+/g, ' ').trim().slice(0, 220);
    return `- ${role}: ${content}`;
  });
  const summaryText = summaryLines.join('\n');
  const lastMessageAt = recentMessages[recentMessages.length - 1].created_at;

  db.run(
    `INSERT INTO ai_context_summaries (id, repair_id, summary_text, last_message_at)
     VALUES (?, ?, ?, ?)`,
    [uuidv4(), repairId, summaryText.slice(0, 4000), lastMessageAt]
  );
}

// ============ START ============

// ============ AI ============

app.post('/api/ai/set-key', (req, res) => {
  const { apiKey } = req.body;
  if (!apiKey) return res.status(400).json({ error: 'API key requerida' });
  aiService.setApiKey(apiKey);
  res.json({ success: true });
});

app.get('/api/ai/status', (req, res) => {
  res.json({ hasApiKey: aiService.hasApiKey() });
});

app.post('/api/ai/diagnose', async (req, res) => {
  const { repairId, message } = req.body;
  const normalizedMessage = String(message || '').trim();

  if (!aiService.hasApiKey()) {
    return res.status(400).json({ error: 'API key no configurada' });
  }
  if (!normalizedMessage) {
    return res.status(400).json({ error: 'message requerido' });
  }

  try {
    const db = await getDb();
    const result = await runAiChatExchange(db, repairId, normalizedMessage);
    res.json({
      success: result.assistant_message.role !== 'error',
      response: result.assistant_message.content,
      usage: result.assistant_message.usage,
    });
  } catch (error) {
    if (error.status === 404) {
      return res.status(404).json({ error: error.message });
    }
    res.status(500).json({ error: error.message });
  }
});

app.use((err, _req, res, next) => {
  if (err instanceof multer.MulterError || err.message?.includes('PDF')) {
    return res.status(400).json({ error: err.message });
  }
  next(err);
});

export { app };

// Only start the server when this file is run directly (not when imported by tests)
const isDirectRun = process.argv[1] && (process.argv[1].endsWith('server/index.js') || process.argv[1].endsWith('server/index'));
if (isDirectRun) {
  app.listen(PORT, () => {
    console.log(`\n🔧 Repair Tracker API running at http://localhost:${PORT}`);
    console.log(`📁 Database stored in ./data/repairs.db\n`);
  });
}
