import { useEffect, useState } from 'react';
import { LEAVE_STATUSES, LEAVE_TYPES } from '../../../shared/leave.js';
import { api } from '../api.js';
import RequestTable from '../components/RequestTable.jsx';

const EMPTY_FILTERS = { search: '', status: '', type: '', from: '', to: '' };

export default function AdminDashboard() {
  const [dashboard, setDashboard] = useState(null);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [review, setReview] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);

  async function loadDashboard() {
    setLoading(true);
    try {
      setDashboard(await api('/admin/dashboard'));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadDashboard(); }, []);

  function updateFilter(event) {
    const { name, value } = event.target;
    setFilters((current) => ({ ...current, [name]: value }));
  }

  function selectReview(request, status) {
    if (busy) return;
    setError('');
    setSuccess('');
    setReview({ request, status });
  }

  async function saveDecision(event) {
    event.preventDefault();
    setError('');
    setSuccess('');
    setBusy(true);
    const { request, status } = review;
    const decisionNote = new FormData(event.currentTarget).get('decisionNote');
    try {
      const data = await api(`/admin/employees/${request.employeeId}/requests/${request._id}`, {
        method: 'PATCH',
        body: { status, decisionNote },
      });
      setSuccess(data.message);
      setReview(null);
      await loadDashboard();
    } catch (requestError) {
      setError(requestError.message);
      if (requestError.status === 409) await loadDashboard();
    } finally {
      setBusy(false);
    }
  }

  const search = filters.search.trim().toLowerCase();
  const requests = (dashboard?.requests ?? []).filter((request) => (
    (!search || `${request.employeeName} ${request.employeeEmail}`.toLowerCase().includes(search))
    && (!filters.status || request.status === filters.status)
    && (!filters.type || request.type === filters.type)
    && (!filters.from || request.endDate >= filters.from)
    && (!filters.to || request.startDate <= filters.to)
  ));

  return (
    <>
      <div className="page-heading">
        <div><h1>Admin dashboard</h1><p className="muted">Review leave requests and view employee balances.</p></div>
        <button type="button" className="secondary" disabled={loading || busy}
          onClick={() => { setError(''); loadDashboard(); }}>
          {loading ? 'Refreshing…' : 'Refresh'}
        </button>
      </div>
      {error && <p className="message error" role="alert">{error}</p>}
      {success && <p className="message success" role="status">{success}</p>}

      {dashboard && (
        <>
          <dl className="stats">
            <div className="card"><dt>Employees</dt><dd>{dashboard.stats.employees}</dd></div>
            {LEAVE_STATUSES.map((status) => (
              <div className="card" key={status}><dt>{status}</dt><dd>{dashboard.stats[status]}</dd></div>
            ))}
          </dl>

          <section className="card">
            <h2>Leave requests</h2>
            <div className="filters">
              <label>Search employee
                <input type="search" name="search" value={filters.search} onChange={updateFilter} placeholder="Name or email" />
              </label>
              <label>Status
                <select name="status" value={filters.status} onChange={updateFilter}>
                  <option value="">All statuses</option>
                  {LEAVE_STATUSES.map((status) => <option key={status}>{status}</option>)}
                </select>
              </label>
              <label>Leave type
                <select name="type" value={filters.type} onChange={updateFilter}>
                  <option value="">All types</option>
                  {LEAVE_TYPES.map((type) => <option key={type}>{type}</option>)}
                </select>
              </label>
              <label>From
                <input type="date" name="from" value={filters.from} onChange={updateFilter} />
              </label>
              <label>To
                <input type="date" name="to" min={filters.from || undefined} value={filters.to} onChange={updateFilter} />
              </label>
            </div>
            {filters.from && filters.to && filters.from > filters.to
              ? <p className="message error" role="alert">The end of the filter range must be on or after its start.</p>
              : <RequestTable requests={requests} onReview={selectReview} />}

            {review && (
              <form className="review-form" onSubmit={saveDecision} key={`${review.request._id}-${review.status}`}>
                <h3>{review.status === 'Approved' ? 'Approve' : 'Reject'} request for {review.request.employeeName}</h3>
                <label>Decision note (optional)
                  <textarea name="decisionNote" maxLength="500" />
                </label>
                <div className="form-actions">
                  <button disabled={busy}>{busy ? 'Saving…' : 'Confirm decision'}</button>
                  <button type="button" className="secondary" disabled={busy} onClick={() => setReview(null)}>Cancel</button>
                </div>
              </form>
            )}
          </section>

          <section className="card">
            <h2>Employees</h2>
            {dashboard.employees.length === 0 ? <p className="muted">No employee accounts yet.</p> : (
              <div className="table-scroll" tabIndex="0" role="region" aria-label="Employee balances">
                <table>
                  <thead><tr><th scope="col">Name</th><th scope="col">Email</th><th scope="col">Available days</th></tr></thead>
                  <tbody>
                    {dashboard.employees.map((employee) => (
                      <tr key={employee._id}>
                        <td>{employee.name}</td><td>{employee.email}</td>
                        <td>{employee.remainingDays} of {employee.allowance}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </>
  );
}
