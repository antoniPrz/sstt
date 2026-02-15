import React from 'react';
import { Routes, Route, Link, useLocation } from 'react-router-dom';
import { Wrench, List, PlusCircle, Users, Monitor } from 'lucide-react';
import RepairList from './pages/RepairList';
import RepairDetail from './pages/RepairDetail';
import NewRepair from './pages/NewRepair';
import ClientList from './pages/ClientList';
import ClientDetail from './pages/ClientDetail';
import EquipmentList from './pages/EquipmentList';
import EquipmentDetail from './pages/EquipmentDetail';

export default function App() {
  const location = useLocation();

  return (
    <div className="app">
      <header className="app-header">
        <Link to="/" className="logo">
          <Wrench size={24} />
          <span>Repair Tracker</span>
        </Link>
        <nav>
          <Link to="/" className={location.pathname === '/' ? 'active' : ''}>
            <List size={18} />
            Reparaciones
          </Link>
          <Link to="/clients" className={location.pathname.startsWith('/client') ? 'active' : ''}>
            <Users size={18} />
            Clientes
          </Link>
          <Link to="/equipment" className={location.pathname.startsWith('/equipment') ? 'active' : ''}>
            <Monitor size={18} />
            Equipos
          </Link>
          <Link to="/new" className={location.pathname === '/new' ? 'active' : ''}>
            <PlusCircle size={18} />
            Nueva
          </Link>
        </nav>
      </header>

      <main className="app-main">
        <Routes>
          <Route path="/" element={<RepairList />} />
          <Route path="/repair/:id" element={<RepairDetail />} />
          <Route path="/new" element={<NewRepair />} />
          <Route path="/clients" element={<ClientList />} />
          <Route path="/client/:id" element={<ClientDetail />} />
          <Route path="/equipment" element={<EquipmentList />} />
          <Route path="/equipment/:id" element={<EquipmentDetail />} />
        </Routes>
      </main>
    </div>
  );
}
