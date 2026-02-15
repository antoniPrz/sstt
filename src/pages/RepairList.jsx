import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Clock, CheckCircle, PauseCircle, AlertCircle, Search, PlusCircle } from 'lucide-react';
import { api } from '../api';

const STATUS_CONFIG = {
  active: { label: 'Activa', icon: Clock, color: '#3b82f6' },
  paused: { label: 'Pausada', icon: PauseCircle, color: '#f59e0b' },
  completed: { label: 'Completada', icon: CheckCircle, color: '#10b981' },
};

export default function RepairList() {
  const [repairs, setRepairs] = useState([]);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadRepairs();
  }, [filter]);

  async function loadRepairs() {
    setLoading(true);
    try {
      const data = await api.getRepairs(filter === 'all' ? '' : filter);
      setRepairs(data);
    } catch (err) {
      console.error('Error loading repairs:', err);
    }
    setLoading(false);
  }

  const filtered = repairs.filter(r =>
    !search ||
    r.title?.toLowerCase().includes(search.toLowerCase()) ||
    r.device_model?.toLowerCase().includes(search.toLowerCase()) ||
    r.client_name?.toLowerCase().includes(search.toLowerCase())
  );

  const counts = {
    all: repairs.length,
    active: repairs.filter(r => r.status === 'active').length,
    paused: repairs.filter(r => r.status === 'paused').length,
    completed: repairs.filter(r => r.status === 'completed').length,
  };

  return (
    <div className="page">
      <div className="page-header">
        <h1>Reparaciones</h1>
        <Link to="/new" className="btn btn-primary">
          <PlusCircle size={18} /> Nueva Reparación
        </Link>
      </div>

      {/* Stats */}
      <div className="stats-row">
        {Object.entries({ all: { label: 'Total', icon: AlertCircle, color: '#6b7280' }, ...STATUS_CONFIG }).map(([key, cfg]) => (
          <button
            key={key}
            className={`stat-card ${filter === key ? 'stat-active' : ''}`}
            onClick={() => setFilter(key)}
          >
            <span className="stat-count" style={{ color: cfg.color }}>{counts[key] || 0}</span>
            <span className="stat-label">{cfg.label}</span>
          </button>
        ))}
      </div>

      {/* Search */}
      <div className="search-bar">
        <Search size={18} />
        <input
          type="text"
          placeholder="Buscar por título, modelo o cliente..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
      </div>

      {/* List */}
      {loading ? (
        <div className="empty-state">Cargando...</div>
      ) : filtered.length === 0 ? (
        <div className="empty-state">
          <Wrench size={48} />
          <p>No hay reparaciones {filter !== 'all' ? `con estado "${STATUS_CONFIG[filter]?.label}"` : ''}</p>
          <Link to="/new" className="btn btn-primary">Crear primera reparación</Link>
        </div>
      ) : (
        <div className="repair-list">
          {filtered.map(repair => (
            <RepairCard key={repair.id} repair={repair} />
          ))}
        </div>
      )}
    </div>
  );
}

function RepairCard({ repair }) {
  const status = STATUS_CONFIG[repair.status] || STATUS_CONFIG.active;
  const StatusIcon = status.icon;
  const timeAgo = getTimeAgo(repair.updated_at);

  return (
    <Link to={`/repair/${repair.id}`} className="repair-card">
      <div className="repair-card-header">
        <div>
          {repair.order_number && <span className="order-number">{repair.order_number}</span>}
          <h3>{repair.title}</h3>
        </div>
        <span className="status-badge" style={{ background: `${status.color}20`, color: status.color }}>
          <StatusIcon size={14} />
          {status.label}
        </span>
      </div>

      <div className="repair-card-meta">
        {repair.device_model && <span className="meta-tag">📱 {repair.device_model}</span>}
        {repair.client_name && <span className="meta-tag">👤 {repair.client_name}</span>}
        {repair.serial_number && <span className="meta-tag">🔢 {repair.serial_number}</span>}
      </div>

      {repair.description && (
        <p className="repair-card-desc">{repair.description.substring(0, 120)}{repair.description.length > 120 ? '...' : ''}</p>
      )}

      <div className="repair-card-footer">
        <span>Actualizado {timeAgo}</span>
      </div>
    </Link>
  );
}

function getTimeAgo(dateStr) {
  if (!dateStr) return '';
  const date = new Date(dateStr + 'Z');
  const now = new Date();
  const diff = Math.floor((now - date) / 1000);

  if (diff < 60) return 'hace unos segundos';
  if (diff < 3600) return `hace ${Math.floor(diff / 60)} min`;
  if (diff < 86400) return `hace ${Math.floor(diff / 3600)}h`;
  if (diff < 604800) return `hace ${Math.floor(diff / 86400)} días`;
  return date.toLocaleDateString('es');
}

function Wrench({ size }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
    </svg>
  );
}
