import React, { useState } from 'react';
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
  });
  const [saving, setSaving] = useState(false);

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

          <div className="form-group">
            <label htmlFor="client_name">Cliente</label>
            <input
              id="client_name"
              name="client_name"
              type="text"
              placeholder="Nombre del cliente (opcional)"
              value={form.client_name}
              onChange={handleChange}
            />
          </div>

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
