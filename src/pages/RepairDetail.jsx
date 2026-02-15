import React, { useState, useEffect } from 'react';
import AIAssistant from './AIAssistant';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  ArrowLeft, Clock, CheckCircle, PauseCircle, Bot, Play, Trash2, Plus,
  Zap, Cpu, ClipboardList, Edit3, Save, X, ChevronDown, ChevronUp,
  FileText, Upload, Download
} from 'lucide-react';
import { api } from '../api';

const STATUS_CONFIG = {
  active: { label: 'Activa', icon: Clock, color: '#3b82f6', next: 'paused', nextLabel: 'Pausar' },
  paused: { label: 'Pausada', icon: PauseCircle, color: '#f59e0b', next: 'active', nextLabel: 'Reanudar' },
  completed: { label: 'Completada', icon: CheckCircle, color: '#10b981', next: 'active', nextLabel: 'Reabrir' },
};

export default function RepairDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [repair, setRepair] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('steps');
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState({});

  useEffect(() => { loadRepair(); }, [id]);

  async function loadRepair() {
    try {
      const data = await api.getRepair(id);
      setRepair(data);
      setEditForm({
        title: data.title,
        device_model: data.device_model || '',
        serial_number: data.serial_number || '',
        client_name: data.client_name || '',
        description: data.description || '',
        status: data.status,
      });
    } catch (err) {
      console.error(err);
    }
    setLoading(false);
  }

  async function handleStatusChange(newStatus) {
    await api.updateRepair(id, { ...editForm, status: newStatus });
    loadRepair();
  }

  async function handleSaveEdit() {
    await api.updateRepair(id, editForm);
    setEditing(false);
    loadRepair();
  }

  async function handleDelete() {
    if (!confirm('¿Eliminar esta reparación y todos sus datos? Esta acción no se puede deshacer.')) return;
    await api.deleteRepair(id);
    navigate('/');
  }

  if (loading) return <div className="page"><div className="empty-state">Cargando...</div></div>;
  if (!repair) return <div className="page"><div className="empty-state">Reparación no encontrada</div></div>;

  const status = STATUS_CONFIG[repair.status] || STATUS_CONFIG.active;
  const StatusIcon = status.icon;

  return (
    <div className="page">
      {/* Back + Actions */}
      <div className="page-header">
        <Link to="/" className="btn btn-ghost"><ArrowLeft size={18} /> Volver</Link>
        <div className="header-actions">
          <button className="btn btn-ghost" onClick={() => setEditing(!editing)}>
            <Edit3 size={16} /> {editing ? 'Cancelar' : 'Editar'}
          </button>
          <button className="btn btn-danger-ghost" onClick={handleDelete}>
            <Trash2 size={16} />
          </button>
        </div>
      </div>

      {/* Repair Header */}
      <div className="detail-header">
        {editing ? (
          <div className="edit-form">
            <input className="edit-title" value={editForm.title} onChange={e => setEditForm(p => ({ ...p, title: e.target.value }))} />
            <div className="form-row">
              <input placeholder="Modelo" value={editForm.device_model} onChange={e => setEditForm(p => ({ ...p, device_model: e.target.value }))} />
              <input placeholder="Serial" value={editForm.serial_number} onChange={e => setEditForm(p => ({ ...p, serial_number: e.target.value }))} />
              <input placeholder="Cliente" value={editForm.client_name} onChange={e => setEditForm(p => ({ ...p, client_name: e.target.value }))} />
            </div>
            <textarea value={editForm.description} onChange={e => setEditForm(p => ({ ...p, description: e.target.value }))} rows={3} />
            <button className="btn btn-primary" onClick={handleSaveEdit}><Save size={16} /> Guardar</button>
          </div>
        ) : (
          <>
            <div className="detail-title-row">
              <div>
                {repair.order_number && <span className="order-number">{repair.order_number}</span>}
                <h1>{repair.title}</h1>
              </div>
              <span className="status-badge" style={{ background: `${status.color}20`, color: status.color }}>
                <StatusIcon size={14} /> {status.label}
              </span>
            </div>

            <div className="repair-card-meta">
              {repair.device_model && <span className="meta-tag">📱 {repair.device_model}</span>}
              {repair.client_name && <span className="meta-tag">👤 {repair.client_name}</span>}
              {repair.serial_number && <span className="meta-tag">🔢 {repair.serial_number}</span>}
              <span className="meta-tag">📅 {new Date(repair.created_at + 'Z').toLocaleDateString('es')}</span>
            </div>

            {repair.description && <p className="detail-description">{repair.description}</p>}
          </>
        )}

        {/* Status buttons */}
        <div className="status-actions">
          {repair.status !== 'completed' && (
            <button className="btn btn-success" onClick={() => handleStatusChange('completed')}>
              <CheckCircle size={16} /> Marcar Completada
            </button>
          )}
          <button
            className="btn btn-outline"
            onClick={() => handleStatusChange(status.next)}
            style={{ borderColor: status.color, color: status.color }}
          >
            {status.next === 'active' ? <Play size={16} /> : <PauseCircle size={16} />}
            {status.nextLabel}
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="tabs">
        <button className={activeTab === 'steps' ? 'tab-active' : ''} onClick={() => setActiveTab('steps')}>
          <ClipboardList size={16} /> Pasos ({repair.steps?.length || 0})
        </button>
        <button className={activeTab === 'measurements' ? 'tab-active' : ''} onClick={() => setActiveTab('measurements')}>
          <Zap size={16} /> Mediciones ({repair.measurements?.length || 0})
        </button>
        <button className={activeTab === 'components' ? 'tab-active' : ''} onClick={() => setActiveTab('components')}>
          <Cpu size={16} /> Componentes ({repair.components?.length || 0})
        </button>
        <button className={activeTab === 'schematics' ? 'tab-active' : ''} onClick={() => setActiveTab('schematics')}>
          <FileText size={16} /> Esquemáticos ({repair.schematics?.length || 0})
        </button>
        <button className={activeTab === 'ai' ? 'tab-active' : ''} onClick={() => setActiveTab('ai')}>
          <Bot size={16} /> Asistente IA
        </button>
      </div>

      {/* Tab content */}
      <div className="tab-content">
        {activeTab === 'steps' && <StepsTab repairId={id} steps={repair.steps || []} onUpdate={loadRepair} />}
        {activeTab === 'measurements' && <MeasurementsTab repairId={id} measurements={repair.measurements || []} onUpdate={loadRepair} />}
        {activeTab === 'components' && <ComponentsTab repairId={id} components={repair.components || []} onUpdate={loadRepair} />}
        {activeTab === 'schematics' && <SchematicsTab repairId={id} schematics={repair.schematics || []} onUpdate={loadRepair} />}
        {activeTab === 'ai' && <AIAssistant repairId={id} />}
      </div>
    </div>
  );
}

// ============ STEPS TAB ============

function StepsTab({ repairId, steps, onUpdate }) {
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ title: '', description: '', step_type: 'action' });

  async function handleAdd(e) {
    e.preventDefault();
    if (!form.title.trim()) return;
    await api.addStep(repairId, form);
    setForm({ title: '', description: '', step_type: 'action' });
    setShowForm(false);
    onUpdate();
  }

  async function handleDelete(stepId) {
    if (!confirm('¿Eliminar este paso?')) return;
    await api.deleteStep(stepId);
    onUpdate();
  }

  const typeLabels = { action: '🔧 Acción', measurement: '📏 Medición', observation: '👁 Observación', test: '🧪 Prueba' };

  return (
    <div>
      <button className="btn btn-outline add-btn" onClick={() => setShowForm(!showForm)}>
        {showForm ? <><X size={16} /> Cancelar</> : <><Plus size={16} /> Agregar Paso</>}
      </button>

      {showForm && (
        <form className="inline-form" onSubmit={handleAdd}>
          <div className="form-row">
            <select value={form.step_type} onChange={e => setForm(p => ({ ...p, step_type: e.target.value }))}>
              <option value="action">🔧 Acción</option>
              <option value="measurement">📏 Medición</option>
              <option value="observation">👁 Observación</option>
              <option value="test">🧪 Prueba</option>
            </select>
            <input
              placeholder="¿Qué hiciste?"
              value={form.title}
              onChange={e => setForm(p => ({ ...p, title: e.target.value }))}
              required
              autoFocus
            />
          </div>
          <textarea
            placeholder="Detalles adicionales (opcional)"
            value={form.description}
            onChange={e => setForm(p => ({ ...p, description: e.target.value }))}
            rows={2}
          />
          <button type="submit" className="btn btn-primary"><Save size={16} /> Guardar Paso</button>
        </form>
      )}

      {steps.length === 0 ? (
        <div className="empty-tab">No hay pasos registrados. ¡Agrega el primero!</div>
      ) : (
        <div className="timeline">
          {steps.map((step, i) => (
            <div key={step.id} className="timeline-item">
              <div className="timeline-number">{step.step_number || i + 1}</div>
              <div className="timeline-content">
                <div className="timeline-header">
                  <span className="step-type">{typeLabels[step.step_type] || '🔧 Acción'}</span>
                  <span className="timeline-time">{new Date(step.created_at + 'Z').toLocaleString('es')}</span>
                  <button className="btn-icon" onClick={() => handleDelete(step.id)}><Trash2 size={14} /></button>
                </div>
                <h4>{step.title}</h4>
                {step.description && <p>{step.description}</p>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ============ MEASUREMENTS TAB ============

function MeasurementsTab({ repairId, measurements, onUpdate }) {
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ label: '', value: '', unit: 'V', expected_value: '', is_normal: 1, notes: '' });

  async function handleAdd(e) {
    e.preventDefault();
    if (!form.label.trim() || !form.value.trim()) return;
    await api.addMeasurement(repairId, form);
    setForm({ label: '', value: '', unit: 'V', expected_value: '', is_normal: 1, notes: '' });
    setShowForm(false);
    onUpdate();
  }

  async function handleDelete(id) {
    await api.deleteMeasurement(id);
    onUpdate();
  }

  return (
    <div>
      <button className="btn btn-outline add-btn" onClick={() => setShowForm(!showForm)}>
        {showForm ? <><X size={16} /> Cancelar</> : <><Plus size={16} /> Agregar Medición</>}
      </button>

      {showForm && (
        <form className="inline-form" onSubmit={handleAdd}>
          <div className="form-row">
            <input placeholder="Punto de medición (ej: PPBUS_G3H)" value={form.label} onChange={e => setForm(p => ({ ...p, label: e.target.value }))} required autoFocus />
            <input placeholder="Valor medido" value={form.value} onChange={e => setForm(p => ({ ...p, value: e.target.value }))} required />
            <select value={form.unit} onChange={e => setForm(p => ({ ...p, unit: e.target.value }))}>
              <option value="V">V</option>
              <option value="mV">mV</option>
              <option value="A">A</option>
              <option value="mA">mA</option>
              <option value="Ω">Ω</option>
              <option value="kΩ">kΩ</option>
              <option value="MΩ">MΩ</option>
              <option value="°C">°C</option>
              <option value="">Otro</option>
            </select>
          </div>
          <div className="form-row">
            <input placeholder="Valor esperado (opcional)" value={form.expected_value} onChange={e => setForm(p => ({ ...p, expected_value: e.target.value }))} />
            <select value={form.is_normal} onChange={e => setForm(p => ({ ...p, is_normal: parseInt(e.target.value) }))}>
              <option value={1}>✅ Normal</option>
              <option value={0}>⚠️ Anormal</option>
            </select>
          </div>
          <input placeholder="Notas (opcional)" value={form.notes} onChange={e => setForm(p => ({ ...p, notes: e.target.value }))} />
          <button type="submit" className="btn btn-primary"><Save size={16} /> Guardar</button>
        </form>
      )}

      {measurements.length === 0 ? (
        <div className="empty-tab">No hay mediciones registradas.</div>
      ) : (
        <div className="measurements-grid">
          {measurements.map(m => (
            <div key={m.id} className={`measurement-card ${m.is_normal ? '' : 'measurement-abnormal'}`}>
              <div className="measurement-header">
                <span className="measurement-label">{m.label}</span>
                <button className="btn-icon" onClick={() => handleDelete(m.id)}><Trash2 size={14} /></button>
              </div>
              <div className="measurement-value">
                <span className="big-value">{m.value}</span>
                <span className="unit">{m.unit}</span>
              </div>
              {m.expected_value && (
                <div className="measurement-expected">
                  Esperado: {m.expected_value} {m.unit}
                </div>
              )}
              <div className="measurement-status">
                {m.is_normal ? '✅ Normal' : '⚠️ Anormal'}
              </div>
              {m.notes && <p className="measurement-notes">{m.notes}</p>}
              <span className="measurement-time">{new Date(m.created_at + 'Z').toLocaleString('es')}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ============ COMPONENTS TAB ============

function ComponentsTab({ repairId, components, onUpdate }) {
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: '', reference: '', action: 'checked', status: 'pending', notes: '' });

  async function handleAdd(e) {
    e.preventDefault();
    if (!form.name.trim()) return;
    await api.addComponent(repairId, form);
    setForm({ name: '', reference: '', action: 'checked', status: 'pending', notes: '' });
    setShowForm(false);
    onUpdate();
  }

  async function handleToggleStatus(comp) {
    const nextStatus = comp.status === 'pending' ? 'done' : 'pending';
    await api.updateComponent(comp.id, { ...comp, status: nextStatus });
    onUpdate();
  }

  async function handleDelete(id) {
    await api.deleteComponent(id);
    onUpdate();
  }

  const actionLabels = { checked: '🔍 Revisado', replaced: '🔄 Reemplazado', removed: '❌ Removido', added: '➕ Agregado' };

  return (
    <div>
      <button className="btn btn-outline add-btn" onClick={() => setShowForm(!showForm)}>
        {showForm ? <><X size={16} /> Cancelar</> : <><Plus size={16} /> Agregar Componente</>}
      </button>

      {showForm && (
        <form className="inline-form" onSubmit={handleAdd}>
          <div className="form-row">
            <input placeholder="Componente (ej: U7000, Q5810)" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} required autoFocus />
            <input placeholder="Referencia (ej: ISL6259)" value={form.reference} onChange={e => setForm(p => ({ ...p, reference: e.target.value }))} />
          </div>
          <div className="form-row">
            <select value={form.action} onChange={e => setForm(p => ({ ...p, action: e.target.value }))}>
              <option value="checked">🔍 Revisado</option>
              <option value="replaced">🔄 Reemplazado</option>
              <option value="removed">❌ Removido</option>
              <option value="added">➕ Agregado</option>
            </select>
          </div>
          <input placeholder="Notas (opcional)" value={form.notes} onChange={e => setForm(p => ({ ...p, notes: e.target.value }))} />
          <button type="submit" className="btn btn-primary"><Save size={16} /> Guardar</button>
        </form>
      )}

      {components.length === 0 ? (
        <div className="empty-tab">No hay componentes registrados.</div>
      ) : (
        <div className="components-list">
          {components.map(comp => (
            <div key={comp.id} className={`component-item ${comp.status === 'done' ? 'component-done' : ''}`}>
              <button className="component-check" onClick={() => handleToggleStatus(comp)}>
                {comp.status === 'done' ? <CheckCircle size={20} /> : <div className="check-empty" />}
              </button>
              <div className="component-info">
                <div className="component-name">
                  <strong>{comp.name}</strong>
                  {comp.reference && <span className="component-ref">({comp.reference})</span>}
                </div>
                <span className="component-action">{actionLabels[comp.action] || comp.action}</span>
                {comp.notes && <p className="component-notes">{comp.notes}</p>}
              </div>
              <button className="btn-icon" onClick={() => handleDelete(comp.id)}><Trash2 size={14} /></button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function SchematicsTab({ repairId, schematics, onUpdate }) {
  const [model, setModel] = useState('');
  const [notes, setNotes] = useState('');
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  async function handleUpload(e) {
    e.preventDefault();
    if (!file) {
      setError('Selecciona un PDF');
      return;
    }
    setUploading(true);
    setError('');
    try {
      await api.uploadSchematic(repairId, { file, model, notes });
      setModel('');
      setNotes('');
      setFile(null);
      onUpdate();
    } catch (err) {
      setError(err.message || 'Error al subir el archivo');
    }
    setUploading(false);
  }

  async function handleDelete(id) {
    if (!confirm('¿Eliminar este esquemático?')) return;
    await api.deleteSchematic(id);
    onUpdate();
  }

  return (
    <div className="schematics-tab">
      <form className="schematic-form" onSubmit={handleUpload}>
        <div className="form-row">
          <input
            type="text"
            placeholder="Modelo (opcional)"
            value={model}
            onChange={e => setModel(e.target.value)}
          />
          <input
            type="text"
            placeholder="Notas"
            value={notes}
            onChange={e => setNotes(e.target.value)}
          />
        </div>
        <div className="form-row">
          <input type="file" accept="application/pdf" onChange={e => setFile(e.target.files?.[0] || null)} />
          <button className="btn btn-primary" type="submit" disabled={uploading}>
            <Upload size={16} /> {uploading ? 'Subiendo...' : 'Adjuntar PDF'}
          </button>
        </div>
        {error && <p className="form-error">{error}</p>}
      </form>

      {schematics.length === 0 ? (
        <div className="empty-tab">No hay esquemáticos adjuntos.</div>
      ) : (
        <div className="schematic-list">
          {schematics.map(s => (
            <div key={s.id} className="schematic-card">
              <div>
                <h4>{s.file_name}</h4>
                <p className="meta">
                  {s.model && <span>Modelo: {s.model}</span>}
                  <span>{new Date(s.uploaded_at + 'Z').toLocaleDateString('es')}</span>
                </p>
                {s.notes && <p className="notes">{s.notes}</p>}
              </div>
              <div className="card-actions">
                <a className="btn btn-ghost" href={s.file_path} target="_blank" rel="noopener noreferrer">
                  <Download size={16} /> Abrir
                </a>
                <button className="btn btn-danger-ghost" onClick={() => handleDelete(s.id)}>
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
