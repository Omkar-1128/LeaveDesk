import { useEffect, useState } from 'react';
import { api } from './api.js';
import AuthPage from './pages/AuthPage.jsx';
import EmployeeDashboard from './pages/EmployeeDashboard.jsx';
import AdminDashboard from './pages/AdminDashboard.jsx';

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/auth/me')
      .then((data) => setUser(data.user))
      .catch((requestError) => {
        if (requestError.status !== 401) setError(requestError.message);
      })
      .finally(() => setLoading(false));
  }, []);

  async function logout() {
    setError('');
    try {
      await api('/auth/logout', { method: 'POST', body: {} });
      setUser(null);
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  return (
    <>
      <header className="site-header">
        <div className="header-inner">
          <div className="brand"><span aria-hidden="true">L</span> LeaveDesk</div>
          {user && (
            <div className="account">
              <span>{user.name}</span>
              <button type="button" className="secondary" onClick={logout}>Sign out</button>
            </div>
          )}
        </div>
      </header>

      <main className="container">
        {error && <p className="message error" role="alert">{error}</p>}
        {loading ? <p role="status">Checking your session…</p>
          : !user ? <AuthPage onLogin={(profile) => { setUser(profile); setError(''); }} />
            : user.role === 'admin' ? <AdminDashboard /> : <EmployeeDashboard />}
      </main>
    </>
  );
}
