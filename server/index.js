import express from 'express';
import cors from 'cors';
import { v4 as uuidv4 } from 'uuid';
import { getDb, saveDb } from './database.js';

const app = express();
const PORT = 3001;

app.use(cors());
app.use(express.json());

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

  res.json(repair);
});

// Create repair
app.post('/api/repairs', async (req, res) => {
  const db = await getDb();
  const id = uuidv4();
  const { title, device_model, serial_number, client_name, description } = req.body;

  db.run(
    `INSERT INTO repairs (id, title, device_model, serial_number, client_name, description)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [id, title, device_model || null, serial_number || null, client_name || null, description || null]
  );

  saveDb();
  const repair = execOne(db, 'SELECT * FROM repairs WHERE id = ?', [id]);
  res.status(201).json(repair);
});

// Update repair
app.put('/api/repairs/:id', async (req, res) => {
  const db = await getDb();
  const { id } = req.params;
  const { title, device_model, serial_number, client_name, description, status } = req.body;

  db.run(
    `UPDATE repairs SET title=?, device_model=?, serial_number=?, client_name=?, description=?, status=?, updated_at=datetime('now')
     WHERE id=?`,
    [title, device_model, serial_number, client_name, description, status, id]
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

// ============ START ============


// New change 

const claudeService = require('./claude-service');

// ============ CLAUDE AI ============

app.post('/api/ai/set-key', (req, res) => {
  const { apiKey } = req.body;
  if (!apiKey) return res.status(400).json({ error: 'API key requerida' });
  claudeService.setApiKey(apiKey);
  res.json({ success: true });
});

app.get('/api/ai/status', (req, res) => {
  res.json({ hasApiKey: claudeService.hasApiKey() });
});

app.post('/api/ai/diagnose', async (req, res) => {
  const { repairId, message } = req.body;
  
  if (!claudeService.hasApiKey()) {
    return res.status(400).json({ error: 'API key no configurada' });
  }

  const db = await getDb();
  const repair = execOne(db, 'SELECT * FROM repairs WHERE id = ?', [repairId]);
  const steps = execAll(db, 'SELECT * FROM repair_steps WHERE repair_id = ? ORDER BY step_number', [repairId]);
  const measurements = execAll(db, 'SELECT * FROM measurements WHERE repair_id = ? ORDER BY created_at DESC', [repairId]);
  const components = execAll(db, 'SELECT * FROM components WHERE repair_id = ?', [repairId]);

  try {
    const result = await claudeService.getDiagnosticAssistance(repair, steps, measurements, components, message);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.listen(PORT, () => {
  console.log(`\n🔧 Repair Tracker API running at http://localhost:${PORT}`);
  console.log(`📁 Database stored in ./data/repairs.db\n`);
});
