import React, { useState, useEffect } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import {
    ArrowLeft, Edit3, Save, Trash2, Phone, Mail, MapPin, Building2, User,
    Wrench, Clock,
} from 'lucide-react';
import api from '../api';

const STATUS_CONFIG = {
    active: { label: 'Activo', color: '#3b82f6' },
    waiting_parts: { label: 'Esperando piezas', color: '#f59e0b' },
    completed: { label: 'Completado', color: '#10b981' },
    cancelled: { label: 'Cancelado', color: '#ef4444' },
};

export default function ClientDetail() {
    const { id } = useParams();
    const navigate = useNavigate();
    const [client, setClient] = useState(null);
    const [loading, setLoading] = useState(true);
    const [editing, setEditing] = useState(false);
    const [editForm, setEditForm] = useState({});
    const [isNew, setIsNew] = useState(false);

    useEffect(() => {
        if (id === 'new') {
            setIsNew(true);
            setEditing(true);
            setEditForm({ name: '', phone: '', email: '', address: '', company: '', notes: '' });
            setLoading(false);
        } else {
            loadClient();
        }
    }, [id]);

    async function loadClient() {
        try {
            const data = await api.getClient(id);
            setClient(data);
            setEditForm({
                name: data.name || '',
                phone: data.phone || '',
                email: data.email || '',
                address: data.address || '',
                company: data.company || '',
                notes: data.notes || '',
            });
        } catch (err) {
            console.error(err);
        }
        setLoading(false);
    }

    async function handleSave() {
        if (!editForm.name?.trim()) return;

        try {
            if (isNew) {
                const created = await api.createClient(editForm);
                navigate(`/client/${created.id}`, { replace: true });
            } else {
                await api.updateClient(id, editForm);
                setEditing(false);
                loadClient();
            }
        } catch (err) {
            console.error(err);
        }
    }

    async function handleDelete() {
        if (!confirm('¿Eliminar este cliente? Esta acción no se puede deshacer.')) return;
        await api.deleteClient(id);
        navigate('/clients');
    }

    if (loading) return <div className="page"><div className="empty-state">Cargando...</div></div>;
    if (!client && !isNew) return <div className="page"><div className="empty-state">Cliente no encontrado</div></div>;

    return (
        <div className="page">
            <div className="page-header">
                <Link to="/clients" className="btn btn-ghost"><ArrowLeft size={18} /> Clientes</Link>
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
                        <input
                            className="edit-title"
                            placeholder="Nombre del cliente *"
                            value={editForm.name}
                            onChange={e => setEditForm(p => ({ ...p, name: e.target.value }))}
                        />
                        <div className="form-row">
                            <input
                                placeholder="Teléfono"
                                value={editForm.phone}
                                onChange={e => setEditForm(p => ({ ...p, phone: e.target.value }))}
                            />
                            <input
                                placeholder="Email"
                                value={editForm.email}
                                onChange={e => setEditForm(p => ({ ...p, email: e.target.value }))}
                            />
                        </div>
                        <div className="form-row">
                            <input
                                placeholder="Empresa / Taller"
                                value={editForm.company}
                                onChange={e => setEditForm(p => ({ ...p, company: e.target.value }))}
                            />
                            <input
                                placeholder="Dirección"
                                value={editForm.address}
                                onChange={e => setEditForm(p => ({ ...p, address: e.target.value }))}
                            />
                        </div>
                        <textarea
                            placeholder="Notas"
                            value={editForm.notes}
                            onChange={e => setEditForm(p => ({ ...p, notes: e.target.value }))}
                            rows={3}
                        />
                        <button className="btn btn-primary" onClick={handleSave} disabled={!editForm.name?.trim()}>
                            <Save size={16} /> {isNew ? 'Crear Cliente' : 'Guardar'}
                        </button>
                    </div>
                ) : (
                    <>
                        <div className="detail-title-row">
                            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                <div className="client-avatar client-avatar-lg">
                                    <User size={28} />
                                </div>
                                <h1>{client.name}</h1>
                            </div>
                        </div>

                        <div className="client-contact-grid">
                            {client.company && (
                                <div className="contact-item">
                                    <Building2 size={14} />
                                    <span>{client.company}</span>
                                </div>
                            )}
                            {client.phone && (
                                <div className="contact-item">
                                    <Phone size={14} />
                                    <a href={`tel:${client.phone}`}>{client.phone}</a>
                                </div>
                            )}
                            {client.email && (
                                <div className="contact-item">
                                    <Mail size={14} />
                                    <a href={`mailto:${client.email}`}>{client.email}</a>
                                </div>
                            )}
                            {client.address && (
                                <div className="contact-item">
                                    <MapPin size={14} />
                                    <span>{client.address}</span>
                                </div>
                            )}
                        </div>

                        {client.notes && (
                            <p className="detail-description">{client.notes}</p>
                        )}
                    </>
                )}
            </div>

            {/* Client's repairs */}
            {!isNew && client?.repairs?.length > 0 && (
                <div style={{ marginTop: '24px' }}>
                    <h2 style={{ fontSize: '18px', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <Wrench size={18} /> Reparaciones ({client.repairs.length})
                    </h2>
                    <div className="repair-list">
                        {client.repairs.map(repair => {
                            const status = STATUS_CONFIG[repair.status] || STATUS_CONFIG.active;
                            return (
                                <Link key={repair.id} to={`/repair/${repair.id}`} className="repair-card">
                                    <div className="repair-card-header">
                                        <div>
                                            {repair.order_number && <span className="order-number">{repair.order_number}</span>}
                                            <h3>{repair.title}</h3>
                                        </div>
                                        <span className="status-badge" style={{ background: `${status.color}20`, color: status.color }}>
                                            {status.label}
                                        </span>
                                    </div>
                                    <div className="repair-card-meta">
                                        {repair.device_model && <span className="meta-tag">📱 {repair.device_model}</span>}
                                    </div>
                                    <div className="repair-card-footer">
                                        <span><Clock size={12} /> {new Date(repair.created_at + 'Z').toLocaleDateString('es')}</span>
                                    </div>
                                </Link>
                            );
                        })}
                    </div>
                </div>
            )}

            {!isNew && client?.repairs?.length === 0 && (
                <div className="empty-tab" style={{ marginTop: '24px' }}>
                    Sin reparaciones asociadas a este cliente
                </div>
            )}
        </div>
    );
}
