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

  // Unmount the dashboard on expiry, even if the tab has been idle.
  useEffect(() => {
    if (!user) return;

    function expireSession() {
      setUser(null);
      setError('Your session has expired. Please sign in again.');
    }

    const timer = setTimeout(expireSession, user.expiresAt - Date.now());
    window.addEventListener('session-expired', expireSession);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('session-expired', expireSession);
    };
  }, [user]);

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
    <div className={user ? 'app-shell dashboard-shell' : 'app-shell'}>
      <header className="site-header">
        <div className="header-inner">
          <div className="brand">
            <span className="brand-mark" aria-hidden="true">L</span>
            LeaveDesk
          </div>
          {user && (
            <div className="account">
              <span className="account-name">{user.name}</span>
              <button type="button" className="signout-button" onClick={logout}>Sign out</button>
            </div>
          )}
        </div>
      </header>

      <main className={user ? 'container dashboard-content' : 'container'}>
        {error && <p className="message error" role="alert">{error}</p>}
        {loading ? <p role="status">Checking your session…</p>
          : !user ? <AuthPage onLogin={(profile) => { setUser(profile); setError(''); }} />
            : user.role === 'admin' ? <AdminDashboard /> : <EmployeeDashboard />}
      </main>
    </div>
  );
}
