import React, { useState, useEffect } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import {
    ArrowLeft, Edit3, Save, Trash2, User, Monitor, Smartphone, Tablet, Laptop, HardDrive,
} from 'lucide-react';
import api from '../api';

const TYPES = [
    { value: 'laptop', label: 'Laptop', icon: Laptop },
    { value: 'phone', label: 'Celular', icon: Smartphone },
    { value: 'tablet', label: 'Tablet', icon: Tablet },
    { value: 'desktop', label: 'Desktop', icon: Monitor },
    { value: 'other', label: 'Otro', icon: HardDrive },
];

export default function EquipmentDetail() {
    const { id } = useParams();
    const navigate = useNavigate();
    const [equipment, setEquipment] = useState(null);
    const [loading, setLoading] = useState(true);
    const [editing, setEditing] = useState(false);
    const [editForm, setEditForm] = useState({});
    const [isNew, setIsNew] = useState(false);
    const [clients, setClients] = useState([]);

    useEffect(() => {
        loadClients();
        if (id === 'new') {
            setIsNew(true);
            setEditing(true);
            setEditForm({ type: 'laptop', brand: '', model: '', serial_number: '', board_number: '', notes: '', client_id: '' });
            setLoading(false);
        } else {
            loadEquipment();
        }
    }, [id]);

    async function loadEquipment() {
        try {
            const data = await api.getEquipmentById(id);
            setEquipment(data);
            setEditForm({
                type: data.type || 'other',
                brand: data.brand || '',
                model: data.model || '',
                serial_number: data.serial_number || '',
                board_number: data.board_number || '',
                notes: data.notes || '',
                client_id: data.client_id || '',
            });
        } catch (err) {
            console.error(err);
        }
        setLoading(false);
    }

    async function loadClients() {
        try {
            const data = await api.getClients();
            setClients(data);
        } catch (_err) { /* ignore */ }
    }

    async function handleSave() {
        if (!editForm.brand && !editForm.model) return;

        try {
            if (isNew) {
                const created = await api.createEquipment(editForm);
                navigate(`/equipment/${created.id}`, { replace: true });
            } else {
                await api.updateEquipment(id, editForm);
                setEditing(false);
                loadEquipment();
            }
        } catch (err) {
            console.error(err);
        }
    }

    async function handleDelete() {
        if (!confirm('¿Eliminar este equipo? Esta acción no se puede deshacer.')) return;
        await api.deleteEquipment(id);
        navigate('/equipment');
    }

    if (loading) return <div className="page"><div className="empty-state">Cargando...</div></div>;
    if (!equipment && !isNew) return <div className="page"><div className="empty-state">Equipo no encontrado</div></div>;

    const TypeEntry = TYPES.find(t => t.value === (equipment?.type || editForm.type)) || TYPES[4];
    const TypeIcon = TypeEntry.icon;

    return (
        <div className="page">
            <div className="page-header">
                <Link to="/equipment" className="btn btn-ghost"><ArrowLeft size={18} /> Equipos</Link>
                {!isNew && (
                    <div className="header-actions">
                        <button className="btn btn-ghost" onClick={() => setEditing(!editing)}>
                            <Edit3 size={16} /> {editing ? 'Cancelar' : 'Editar'}
                        </button>
                        <button className="btn btn-danger-ghost" onClick={handleDelete}>
                            <Trash2 size={16} />
                        </button>
                    </div>
                )}
            </div>

            <div className="detail-header">
                {editing ? (
                    <div className="edit-form">
                        <div className="form-row">
                            <div className="form-group" style={{ flex: '0 0 auto' }}>
                                <label>Tipo</label>
                                <select
                                    value={editForm.type}
                                    onChange={e => setEditForm(p => ({ ...p, type: e.target.value }))}
                                >
                                    {TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                                </select>
                            </div>
                            <div className="form-group" style={{ flex: 1 }}>
                                <label>Cliente (opcional)</label>
                                <select
                                    value={editForm.client_id}
                                    onChange={e => setEditForm(p => ({ ...p, client_id: e.target.value }))}
                                >
                                    <option value="">— Sin cliente —</option>
                                    {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                                </select>
                            </div>
                        </div>
                        <div className="form-row">
                            <div className="form-group">
                                <label>Marca</label>
                                <input value={editForm.brand} onChange={e => setEditForm(p => ({ ...p, brand: e.target.value }))} placeholder="Ej: Apple" />
                            </div>
                            <div className="form-group">
                                <label>Modelo</label>
                                <input value={editForm.model} onChange={e => setEditForm(p => ({ ...p, model: e.target.value }))} placeholder="Ej: MacBook Pro 2017" />
                            </div>
                        </div>
                        <div className="form-row">
                            <div className="form-group">
                                <label>Número de serie</label>
                                <input value={editForm.serial_number} onChange={e => setEditForm(p => ({ ...p, serial_number: e.target.value }))} placeholder="S/N" />
                            </div>
                            <div className="form-group">
                                <label>Número de placa / board</label>
                                <input value={editForm.board_number} onChange={e => setEditForm(p => ({ ...p, board_number: e.target.value }))} placeholder="Ej: 820-00239" />
                            </div>
                        </div>
                        <div className="form-group">
                            <label>Notas</label>
                            <textarea value={editForm.notes} onChange={e => setEditForm(p => ({ ...p, notes: e.target.value }))} rows={3} placeholder="Detalles adicionales..." />
                        </div>
                        <button className="btn btn-primary" onClick={handleSave} disabled={!editForm.brand && !editForm.model}>
                            <Save size={16} /> {isNew ? 'Crear Equipo' : 'Guardar'}
                        </button>
                    </div>
                ) : (
                    <>
                        <div className="detail-title-row">
                            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                <div className="equipment-icon equipment-icon-lg">
                                    <TypeIcon size={28} />
                                </div>
                                <div>
                                    <span className="meta-tag" style={{ marginBottom: '4px', display: 'inline-block' }}>{TypeEntry.label}</span>
                                    <h1>{[equipment.brand, equipment.model].filter(Boolean).join(' ') || 'Equipo'}</h1>
                                </div>
                            </div>
                        </div>

                        <div className="client-contact-grid">
                            {equipment.serial_number && (
                                <div className="contact-item">
                                    <span style={{ fontWeight: 600, fontSize: '12px', color: 'var(--text-muted)' }}>S/N</span>
                                    <span>{equipment.serial_number}</span>
                                </div>
                            )}
                            {equipment.board_number && (
                                <div className="contact-item">
                                    <span style={{ fontWeight: 600, fontSize: '12px', color: 'var(--text-muted)' }}>Placa</span>
                                    <span>{equipment.board_number}</span>
                                </div>
                            )}
                            {equipment.client_name && (
                                <div className="contact-item">
                                    <User size={14} />
                                    <Link to={`/client/${equipment.client_id}`} style={{ color: 'var(--primary)' }}>
                                        {equipment.client_name}
                                    </Link>
                                </div>
                            )}
                        </div>

                        {equipment.notes && (
                            <p className="detail-description">{equipment.notes}</p>
                        )}
                    </>
                )}
            </div>
        </div>
    );
}
