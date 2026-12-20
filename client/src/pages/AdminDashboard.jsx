import { useEffect, useRef, useState } from 'react';
import { LEAVE_STATUSES, LEAVE_TYPES } from '../../../shared/leave.js';
import { api } from '../api.js';
import ReasonField from '../components/ReasonField.jsx';
import RequestTable, { LeavePeriod } from '../components/RequestTable.jsx';
import { useLiveDashboard } from '../useLiveDashboard.js';

const EMPTY_FILTERS = { search: '', status: '', type: '', from: '', to: '' };

export default function AdminDashboard() {
  const { dashboard, loadError, loadDashboard, today } = useLiveDashboard('/admin/dashboard');
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [review, setReview] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);
  const reviewDialog = useRef(null);
  const isRejecting = review?.status === 'Rejected';
  const isCancellation = review?.request.status === 'Cancellation Requested';

  // Open the decision above the workspace so it stays visible for any request row.
  useEffect(() => {
    if (!review || busy) return;
    const { request } = review;
    const current = dashboard.requests.find(item => item._id === request._id);
    const expired = isCancellation ? request.startDate <= today : request.startDate < today;
    if (current?.status !== request.status || (!isRejecting && expired)) {
      setReview(null);
      setError('This action is no longer available. Check the request status and dates.');
    } else if (!reviewDialog.current.open) {
      reviewDialog.current.showModal();
    }
  }, [review, busy, dashboard, today, isCancellation, isRejecting]);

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

  function closeReview() {
    reviewDialog.current?.close();
    setReview(null);
  }

  function cancelReview(event) {
    event.preventDefault();
    if (!busy) closeReview();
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
        body: { status, decisionNote, isCancellation },
      });
      setSuccess(data.message);
      closeReview();
      await loadDashboard();
    } catch (requestError) {
      setError(requestError.message);
      if (requestError.status === 409) {
        closeReview();
        await loadDashboard();
      }
    } finally {
      setBusy(false);
    }
  }

  const search = filters.search.trim().toLowerCase();
  const dashboardError = error || loadError;
  const requests = (dashboard?.requests ?? []).filter((request) => (
    (!search || `${request.employeeName} ${request.employeeEmail}`.toLowerCase().includes(search))
    && (!filters.status || request.status === filters.status)
    && (!filters.type || request.type === filters.type)
    && (!filters.from || request.endDate >= filters.from)
    && (!filters.to || request.startDate <= filters.to)
  ));

  return (
    <div className="dashboard">
      <div className="page-heading">
        <h1>Admin dashboard</h1>
        <p className="muted">Review leave requests and view employee balances.</p>
      </div>
      {dashboardError && !review && <p className="message error" role="alert">{dashboardError}</p>}
      {success && <p className="message success" role="status">{success}</p>}

      {dashboard && (
        <>
          <dl className="stats">
            <div className="card"><dt>Employees</dt><dd>{dashboard.stats.employees}</dd></div>
            {LEAVE_STATUSES.map((status) => (
              <div className="card" key={status}>
                <dt>{status === 'Cancellation Requested' ? 'Cancel requests' : status}</dt>
                <dd>{dashboard.stats[status]}</dd>
              </div>
            ))}
          </dl>

          <div className="dashboard-grid admin-grid">
            <section className="card dashboard-panel">
              <div className="panel-heading">
                <h2>Leave requests</h2>
                <span className="muted">{requests.length} {requests.length === 1 ? 'request' : 'requests'}</span>
              </div>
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
                : <RequestTable requests={requests} today={today} onReview={selectReview} />}
            </section>

            <section className="card dashboard-panel">
              <h2>Employee balances</h2>
              {dashboard.employees.length === 0 ? <p className="empty-state">No employee accounts yet.</p> : (
                <div className="panel-scroll" tabIndex="0" role="region" aria-label="Employee balances">
                  <ul className="employee-list">
                    {dashboard.employees.map((employee) => (
                      <li className="employee-summary" key={employee._id}>
                        <strong>{employee.name}</strong>
                        <small>{employee.email}</small>
                        <div className="balance-line">
                          <span>Available</span>
                          <span><strong>{employee.remainingDays}</strong> / {employee.allowance} days</span>
                        </div>
                        <meter
                          max={Math.max(employee.allowance, 1)}
                          value={employee.remainingDays}
                          aria-label={`Leave days available for ${employee.name}`}
                        />
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          </div>
        </>
      )}

      {review && (
        <dialog className="review-dialog" ref={reviewDialog} aria-labelledby="review-title" onCancel={cancelReview}>
          <form onSubmit={saveDecision}>
            <h2 id="review-title">
              {isRejecting ? 'Reject' : 'Approve'} {isCancellation ? 'cancellation' : 'request'} for {review.request.employeeName}
            </h2>
            <div className="review-context">
              <strong>{review.request.type} leave</strong>
              <div><LeavePeriod request={review.request} /></div>
              {isCancellation ? (
                <>
                  <p><strong>Cancellation reason</strong></p>
                  <p>{review.request.cancellation.reason}</p>
                  <p>{isRejecting ? 'The leave will stay approved.' : 'These days will be returned to the employee.'}</p>
                </>
              ) : <p>{review.request.reason}</p>}
            </div>
            <ReasonField name="decisionNote" required={isRejecting}
              label={isRejecting ? 'Rejection reason (required)' : 'Decision note (optional)'} />
            {error && <p className="message error" role="alert">{error}</p>}
            <div className="form-actions">
              <button disabled={busy}>{busy ? 'Saving…' : 'Confirm decision'}</button>
              <button type="button" className="secondary" disabled={busy} onClick={closeReview}>Cancel</button>
            </div>
          </form>
        </dialog>
      )}
    </div>
  );
}
