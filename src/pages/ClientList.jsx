import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search, Plus, Phone, Mail, Building2, User, ChevronRight } from 'lucide-react';
import api from '../api';

export default function ClientList() {
    const [clients, setClients] = useState([]);
    const [search, setSearch] = useState('');
    const [loading, setLoading] = useState(true);
    const navigate = useNavigate();

    useEffect(() => {
        loadClients();
    }, []);

    useEffect(() => {
        const timer = setTimeout(() => loadClients(), 300);
        return () => clearTimeout(timer);
    }, [search]);

    async function loadClients() {
        try {
            const data = await api.getClients(search || undefined);
            setClients(data);
        } catch (err) {
            console.error(err);
        }
        setLoading(false);
    }

    return (
        <div className="page">
            <div className="page-header">
                <h1>Clientes</h1>
                <button className="btn btn-primary" onClick={() => navigate('/client/new')}>
                    <Plus size={18} /> Nuevo Cliente
                </button>
            </div>

            <div className="search-bar">
                <Search size={18} />
                <input
                    type="text"
                    placeholder="Buscar por nombre, teléfono, email o empresa..."
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                />
            </div>

            {loading ? (
                <div className="empty-state">Cargando...</div>
            ) : clients.length === 0 ? (
                <div className="empty-state">
                    <User size={48} />
                    <p>{search ? 'Sin resultados' : 'No hay clientes registrados'}</p>
                    {!search && (
                        <button className="btn btn-primary btn-lg" onClick={() => navigate('/client/new')}>
                            <Plus size={18} /> Agregar primer cliente
                        </button>
                    )}
                </div>
            ) : (
                <div className="client-list">
                    {clients.map(client => (
                        <Link key={client.id} to={`/client/${client.id}`} className="client-card">
                            <div className="client-card-main">
                                <div className="client-avatar">
                                    <User size={20} />
                                </div>
                                <div className="client-info">
                                    <h3>{client.name}</h3>
                                    <div className="client-meta">
                                        {client.company && (
                                            <span className="meta-tag"><Building2 size={12} /> {client.company}</span>
                                        )}
                                        {client.phone && (
                                            <span className="meta-tag"><Phone size={12} /> {client.phone}</span>
                                        )}
                                        {client.email && (
                                            <span className="meta-tag"><Mail size={12} /> {client.email}</span>
                                        )}
                                    </div>
                                </div>
                            </div>
                            <ChevronRight size={18} className="client-chevron" />
                        </Link>
                    ))}
                </div>
            )}
        </div>
    );
}
