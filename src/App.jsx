import React, { useState } from 'react';
import { api, clearAuth, getStoredUser, setAuth } from './api';
import CustomerPortal from './components/CustomerPortal';
import AdminDashboard from './components/AdminDashboard';
import { UtensilsCrossed, LogOut } from 'lucide-react';

export default function App() {
  const [user, setUser] = useState(getStoredUser);
  const [isRegister, setIsRegister] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const res = isRegister
        ? await api.register({ name, email, password })
        : await api.login({ email, password });
      setAuth(res.token, res.user);
      setUser(res.user);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleLogout = () => {
    clearAuth();
    setUser(null);
  };

  if (!user) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
        <div className="card" style={{ width: '100%', maxWidth: 400 }}>
          <div className="brand" style={{ marginBottom: '1rem', justifyContent: 'center' }}>
            <UtensilsCrossed /> CampusBite
          </div>
          <h3 style={{ textAlign: 'center', marginTop: 0 }}>
            {isRegister ? 'Create Customer Account' : 'Sign In'}
          </h3>
          {isRegister && (
            <p style={{ fontSize: '0.85rem', color: 'var(--success)', textAlign: 'center' }}>
              New customers receive ₹500.00 wallet credit!
            </p>
          )}
          {error && <div className="alert-error">{error}</div>}
          <form onSubmit={handleSubmit} className="grid" style={{ gap: '0.75rem' }}>
            {isRegister && (
              <input className="input" placeholder="Full Name" value={name} onChange={(e) => setName(e.target.value)} required />
            )}
            <input type="email" className="input" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            <input type="password" className="input" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            <button type="submit" className="btn btn-primary" style={{ justifyContent: 'center' }}>
              {isRegister ? 'Register' : 'Login'}
            </button>
          </form>
          <div style={{ textAlign: 'center', marginTop: '1rem', fontSize: '0.875rem' }}>
            <button className="btn btn-sm" onClick={() => { setIsRegister(!isRegister); setError(''); }}>
              {isRegister ? 'Already have an account? Login' : 'New here? Register'}
            </button>
          </div>
          <div style={{ marginTop: '1rem', fontSize: '0.78rem', color: 'var(--muted)', textAlign: 'center' }}>
            Demo Admin: admin@foodretail.com / admin123
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <nav className="navbar">
        <div className="brand">
          <UtensilsCrossed size={20} /> CampusBite
          <span className="badge badge-blue">{user.role}</span>
        </div>
        <div className="nav-actions">
          <span style={{ fontSize: '0.9rem' }}>Hi, <strong>{user.name}</strong></span>
          {user.role === 'CUSTOMER' && (
            <span className="badge badge-green">Wallet: ₹{Number(user.walletBalance || 0).toFixed(2)}</span>
          )}
          <button className="btn btn-sm" onClick={handleLogout}><LogOut size={14} /> Logout</button>
        </div>
      </nav>

      {user.role === 'ADMIN' ? (
        <AdminDashboard />
      ) : (
        <CustomerPortal
          user={user}
          onBalanceChange={(bal) => setUser((prev) => ({ ...prev, walletBalance: bal }))}
        />
      )}
    </div>
  );
}
