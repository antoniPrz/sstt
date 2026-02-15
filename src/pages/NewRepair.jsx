import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Save, ArrowLeft } from 'lucide-react';
import { api } from '../api';

export default function NewRepair() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    title: '',
    device_model: '',
    serial_number: '',
    client_name: '',
    description: '',
    client_id: '',
    equipment_id: '',
  });
  const [saving, setSaving] = useState(false);
  const [clients, setClients] = useState([]);
  const [equipmentList, setEquipmentList] = useState([]);

  useEffect(() => {
    api.getClients().then(setClients).catch(() => { });
  }, []);

  // When client changes, load their equipment
  useEffect(() => {
    if (form.client_id) {
      api.getEquipment({ client_id: form.client_id }).then(setEquipmentList).catch(() => { });
      // Auto-fill client_name from selection
      const selectedClient = clients.find(c => c.id === form.client_id);
      if (selectedClient && !form.client_name) {
        setForm(prev => ({ ...prev, client_name: selectedClient.name }));
      }
    } else {
      setEquipmentList([]);
    }
  }, [form.client_id]);

  // When equipment changes, auto-fill device_model and serial_number
  useEffect(() => {
    if (form.equipment_id) {
      const eq = equipmentList.find(e => e.id === form.equipment_id);
      if (eq) {
        setForm(prev => ({
          ...prev,
          device_model: prev.device_model || [eq.brand, eq.model].filter(Boolean).join(' '),
          serial_number: prev.serial_number || eq.serial_number || '',
        }));
      }
    }
  }, [form.equipment_id]);

  function handleChange(e) {
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.title.trim()) return;

    setSaving(true);
    try {
      const repair = await api.createRepair(form);
      navigate(`/repair/${repair.id}`);
    } catch (err) {
      console.error('Error creating repair:', err);
      alert('Error al crear la reparación');
    }
    setSaving(false);
  }

  return (
    <div className="page">
      <div className="page-header">
        <button onClick={() => navigate('/')} className="btn btn-ghost">
          <ArrowLeft size={18} /> Volver
        </button>
      </div>

      <div className="form-container">
        <h1>Nueva Reparación</h1>
        <p className="form-subtitle">Registra los datos iniciales del equipo a reparar</p>

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="title">Título de la reparación *</label>
            <input
              id="title"
              name="title"
              type="text"
              placeholder="Ej: MacBook Air A1466 - No enciende"
              value={form.title}
              onChange={handleChange}
              required
              autoFocus
            />
          </div>

          {/* Client & Equipment selectors */}
          <div className="form-row">
            <div className="form-group">
              <label htmlFor="client_id">Cliente</label>
              <select id="client_id" name="client_id" value={form.client_id} onChange={handleChange}>
                <option value="">— Seleccionar cliente —</option>
                {clients.map(c => (
                  <option key={c.id} value={c.id}>{c.name}{c.company ? ` (${c.company})` : ''}</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="equipment_id">Equipo</label>
              <select
                id="equipment_id"
                name="equipment_id"
                value={form.equipment_id}
                onChange={handleChange}
                disabled={!form.client_id}
              >
                <option value="">
                  {form.client_id ? '— Seleccionar equipo —' : '— Primero seleccione un cliente —'}
                </option>
                {equipmentList.map(eq => (
                  <option key={eq.id} value={eq.id}>
                    {[eq.brand, eq.model].filter(Boolean).join(' ')} {eq.board_number ? `(${eq.board_number})` : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="device_model">Modelo del equipo</label>
              <input
                id="device_model"
                name="device_model"
                type="text"
                placeholder="Ej: MacBook Air A1466 (820-00165)"
                value={form.device_model}
                onChange={handleChange}
              />
            </div>

            <div className="form-group">
              <label htmlFor="serial_number">Número de serie</label>
              <input
                id="serial_number"
                name="serial_number"
                type="text"
                placeholder="Ej: C02X..."
                value={form.serial_number}
                onChange={handleChange}
              />
            </div>
          </div>

          {!form.client_id && (
            <div className="form-group">
              <label htmlFor="client_name">Nombre del cliente (texto libre)</label>
              <input
                id="client_name"
                name="client_name"
                type="text"
                placeholder="Si no seleccionó un cliente arriba"
                value={form.client_name}
                onChange={handleChange}
              />
            </div>
          )}

          <div className="form-group">
            <label htmlFor="description">Descripción / Síntomas</label>
            <textarea
              id="description"
              name="description"
              placeholder="Describe el problema reportado, síntomas observados, comportamiento del equipo..."
              value={form.description}
              onChange={handleChange}
              rows={4}
            />
          </div>

          <button type="submit" className="btn btn-primary btn-lg" disabled={saving || !form.title.trim()}>
            <Save size={18} />
            {saving ? 'Guardando...' : 'Crear Reparación'}
          </button>
        </form>
      </div>
    </div>
  );
}
