import { useContext, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route, Navigate, NavLink } from 'react-router-dom';
import Login from './Login';
import Dashboard from './Dashboard';
import Transactions from './Transactions';
import Accounts from './Accounts';
import Analytics from './Analytics';
import Planning from './Planning';
import './style.css';

import { Auth } from './auth';

function Private({ children }) {
  const { token, logout } = useContext(Auth);
  if (!token) return <Navigate to="/login" replace />;
  return (
    <>
      <nav>
        <NavLink to="/">Dashboard</NavLink>
        <NavLink to="/transactions">Transactions</NavLink>
        <NavLink to="/accounts">Accounts</NavLink>
        <NavLink to="/analytics">Analytics</NavLink>
        <NavLink to="/planning">Planning</NavLink>
        <button onClick={logout}>Logout</button>
      </nav>
      <main>{children}</main>
    </>
  );
}

function App() {
  const [token, setToken] = useState(localStorage.getItem('token'));
  const login = (t) => { localStorage.setItem('token', t); setToken(t); };
  const logout = () => { localStorage.clear(); setToken(null); };
  return (
    <Auth.Provider value={{ token, login, logout }}>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={token ? <Navigate to="/" replace /> : <Login />} />
          <Route path="/" element={<Private><Dashboard /></Private>} />
          <Route path="/transactions" element={<Private><Transactions /></Private>} />
          <Route path="/accounts" element={<Private><Accounts /></Private>} />
          <Route path="/analytics" element={<Private><Analytics /></Private>} />
          <Route path="/planning" element={<Private><Planning /></Private>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </Auth.Provider>
  );
}
createRoot(document.getElementById('root')).render(<App />);
