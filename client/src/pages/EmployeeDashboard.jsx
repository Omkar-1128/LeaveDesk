import { useEffect, useState } from 'react';
import { countLeaveDays, LEAVE_TYPES } from '../../../shared/leave.js';
import { api } from '../api.js';
import RequestTable from '../components/RequestTable.jsx';

const EMPTY_FORM = { type: 'Annual', startDate: '', endDate: '', reason: '' };

export default function EmployeeDashboard() {
  const [dashboard, setDashboard] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);

  async function loadDashboard() {
    setLoading(true);
    try {
      setDashboard(await api('/employee/dashboard'));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadDashboard(); }, []);

  function updateForm(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  }

  async function apply(event) {
    event.preventDefault();
    setSuccess('');
    setError('');
    setBusy(true);
    try {
      await api('/employee/requests', { method: 'POST', body: form });
      setForm(EMPTY_FORM);
      setSuccess('Leave request submitted.');
      await loadDashboard();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  const days = countLeaveDays(form.startDate, form.endDate);

  return (
    <>
      <div className="page-heading">
        <div><h1>My leave</h1><p className="muted">Apply for leave and check your balance and request history.</p></div>
        <button type="button" className="secondary" disabled={loading} onClick={() => { setError(''); loadDashboard(); }}>
          {loading ? 'Refreshing…' : 'Refresh'}
        </button>
      </div>
      {error && <p className="message error" role="alert">{error}</p>}
      {success && <p className="message success" role="status">{success}</p>}

      {dashboard && (
        <dl className="stats">
          <div className="card"><dt>Available days</dt><dd>{dashboard.remainingDays}</dd></div>
          <div className="card"><dt>Used days</dt><dd>{dashboard.allowance - dashboard.remainingDays}</dd></div>
          <div className="card"><dt>Total allowance</dt><dd>{dashboard.allowance}</dd></div>
        </dl>
      )}

      <section className="card">
        <h2>Apply for leave</h2>
        <form onSubmit={apply}>
          <div className="form-row">
            <label>Leave type
              <select name="type" value={form.type} onChange={updateForm}>
                {LEAVE_TYPES.map((type) => <option key={type}>{type}</option>)}
              </select>
            </label>
            <label>Start date
              <input name="startDate" type="date" value={form.startDate} onChange={updateForm} required />
            </label>
            <label>End date
              <input name="endDate" type="date" min={form.startDate || undefined}
                value={form.endDate} onChange={updateForm} required />
            </label>
          </div>
          <label>Reason
            <textarea name="reason" value={form.reason} onChange={updateForm} minLength="3" maxLength="500" required />
          </label>
          <div className="form-actions">
            <button disabled={busy || !days}>{busy ? 'Submitting…' : 'Submit request'}</button>
            {days > 0 && <span className="muted">{days} calendar {days === 1 ? 'day' : 'days'}</span>}
          </div>
        </form>
      </section>

      <section className="card">
        <h2>Request history</h2>
        {dashboard ? <RequestTable requests={dashboard.requests} /> : <p className="muted">History is currently unavailable.</p>}
      </section>
    </>
  );
}
