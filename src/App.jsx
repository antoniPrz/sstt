import React from 'react';
import { Routes, Route, Link, useLocation } from 'react-router-dom';
import { Wrench, List, PlusCircle } from 'lucide-react';
import RepairList from './pages/RepairList';
import RepairDetail from './pages/RepairDetail';
import NewRepair from './pages/NewRepair';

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
        </Routes>
      </main>
    </div>
  );
}
