import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search, Plus, Monitor, Smartphone, Tablet, Laptop, HardDrive, User, ChevronRight } from 'lucide-react';
import api from '../api';

const TYPE_ICONS = {
    laptop: Laptop,
    phone: Smartphone,
    tablet: Tablet,
    desktop: Monitor,
    other: HardDrive,
};

const TYPE_LABELS = {
    laptop: 'Laptop',
    phone: 'Celular',
    tablet: 'Tablet',
    desktop: 'Desktop',
    other: 'Otro',
};

export default function EquipmentList() {
    const [items, setItems] = useState([]);
    const [search, setSearch] = useState('');
    const [loading, setLoading] = useState(true);
    const navigate = useNavigate();

    useEffect(() => {
        loadItems();
    }, []);

    useEffect(() => {
        const timer = setTimeout(() => loadItems(), 300);
        return () => clearTimeout(timer);
    }, [search]);

    async function loadItems() {
        try {
            const data = await api.getEquipment({ search: search || undefined });
            setItems(data);
        } catch (err) {
            console.error(err);
        }
        setLoading(false);
    }

    return (
        <div className="page">
            <div className="page-header">
                <h1>Equipos</h1>
                <button className="btn btn-primary" onClick={() => navigate('/equipment/new')}>
                    <Plus size={18} /> Nuevo Equipo
                </button>
            </div>

            <div className="search-bar">
                <Search size={18} />
                <input
                    type="text"
                    placeholder="Buscar por marca, modelo, serial o placa..."
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                />
            </div>

            {loading ? (
                <div className="empty-state">Cargando...</div>
            ) : items.length === 0 ? (
                <div className="empty-state">
                    <Monitor size={48} />
                    <p>{search ? 'Sin resultados' : 'No hay equipos registrados'}</p>
                    {!search && (
                        <button className="btn btn-primary btn-lg" onClick={() => navigate('/equipment/new')}>
                            <Plus size={18} /> Agregar primer equipo
                        </button>
                    )}
                </div>
            ) : (
                <div className="equipment-list">
                    {items.map(item => {
                        const TypeIcon = TYPE_ICONS[item.type] || TYPE_ICONS.other;
                        return (
                            <Link key={item.id} to={`/equipment/${item.id}`} className="equipment-card">
                                <div className="equipment-card-main">
                                    <div className="equipment-icon">
                                        <TypeIcon size={22} />
                                    </div>
                                    <div className="equipment-info">
                                        <h3>
                                            {[item.brand, item.model].filter(Boolean).join(' ') || 'Equipo sin nombre'}
                                        </h3>
                                        <div className="equipment-meta">
                                            <span className="meta-tag">{TYPE_LABELS[item.type] || 'Otro'}</span>
                                            {item.serial_number && <span className="meta-tag">S/N: {item.serial_number}</span>}
                                            {item.board_number && <span className="meta-tag">Placa: {item.board_number}</span>}
                                            {item.client_name && (
                                                <span className="meta-tag"><User size={12} /> {item.client_name}</span>
                                            )}
                                        </div>
                                    </div>
                                </div>
                                <ChevronRight size={18} className="client-chevron" />
                            </Link>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
