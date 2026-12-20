import { useEffect, useRef, useState } from 'react';
import { balanceMessage, countLeaveDays, LEAVE_TYPES } from '../../../shared/leave.js';
import { api } from '../api.js';
import ReasonField from '../components/ReasonField.jsx';
import RequestTable, { LeavePeriod } from '../components/RequestTable.jsx';
import { useLiveDashboard } from '../useLiveDashboard.js';

const EMPTY_FORM = { type: 'Annual', startDate: '', endDate: '', reason: '' };

export default function EmployeeDashboard() {
  const { dashboard, loadError, loadDashboard, today } = useLiveDashboard('/employee/dashboard');
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [action, setAction] = useState('');
  const [cancellation, setCancellation] = useState(null);
  const cancellationDialog = useRef(null);

  useEffect(() => {
    if (!cancellation || action) return;
    const current = dashboard.requests.find(item => item._id === cancellation._id);
    if (current?.status !== 'Approved' || current.cancellation?.requestedAt || current.startDate <= today) {
      setCancellation(null);
      setError('This leave is no longer eligible for cancellation.');
    } else if (!cancellationDialog.current.open) {
      cancellationDialog.current.showModal();
    }
  }, [cancellation, action, dashboard, today]);

  function updateForm(event) {
    const { name, value } = event.target;
    setError('');
    setSuccess('');
    setForm((current) => ({ ...current, [name]: value }));
  }

  async function apply(event) {
    event.preventDefault();
    if (!dashboard || !days || dateError || action) return;
    setSuccess('');
    setError('');
    setAction('apply');
    try {
      await api('/employee/requests', { method: 'POST', body: form });
      setForm(EMPTY_FORM);
      setSuccess('Leave request submitted.');
      await loadDashboard();
    } catch (requestError) {
      setError(requestError.message);
      if (requestError.status === 409) await loadDashboard();
    } finally {
      setAction('');
    }
  }

  function openCancellation(request) {
    setSuccess('');
    setError('');
    setCancellation(request);
  }

  async function updateRequest(request, operation, body = {}) {
    setError('');
    setSuccess('');
    setAction(operation);
    try {
      const result = await api(`/employee/requests/${request._id}/${operation}`, { method: 'PATCH', body });
      setCancellation(null);
      setSuccess(result.message);
      await loadDashboard();
    } catch (requestError) {
      setError(requestError.message);
      if (requestError.status === 409) {
        setCancellation(null);
        await loadDashboard();
      }
    } finally {
      setAction('');
    }
  }

  function withdraw(request) {
    if (window.confirm('Withdraw this request? You can apply again for the same dates.')) {
      updateRequest(request, 'withdraw');
    }
  }

  function submitCancellation(event) {
    event.preventDefault();
    const reason = new FormData(event.currentTarget).get('reason').trim();
    if (!reason) return setError('Enter a cancellation reason.');
    updateRequest(cancellation, 'cancellation', { reason });
  }

  const days = countLeaveDays(form.startDate, form.endDate);
  let dateError = '';
  if (form.startDate && form.startDate < today) {
    dateError = 'Leave must start today or later.';
  } else if (form.startDate && form.endDate && !days) {
    dateError = 'End date must be on or after the start date.';
  } else if (dashboard && days > dashboard.remainingDays) {
    dateError = balanceMessage(dashboard.remainingDays);
  }
  const dashboardError = error || loadError;

  return (
    <div className="dashboard">
      <div className="page-heading">
        <h1>My leave</h1>
        <p className="muted">Apply for leave and check your balance and request history.</p>
      </div>
      {dashboardError && !cancellation && <p className="message error" role="alert">{dashboardError}</p>}
      {success && <p className="message success" role="status">{success}</p>}

      {dashboard && (
        <dl className="stats employee-stats">
          <div className="card"><dt>Available days</dt><dd>{dashboard.remainingDays}</dd></div>
          <div className="card"><dt>Used days</dt><dd>{dashboard.allowance - dashboard.remainingDays}</dd></div>
          <div className="card"><dt>Total allowance</dt><dd>{dashboard.allowance}</dd></div>
        </dl>
      )}

      <div className="dashboard-grid employee-grid">
        <section className="card dashboard-panel">
          <h2>Apply for leave</h2>
          <div className="panel-scroll">
            <form className="leave-form" onSubmit={apply}>
              <div className="form-row">
                <label>Leave type
                  <select name="type" value={form.type} onChange={updateForm}>
                    {LEAVE_TYPES.map((type) => <option key={type}>{type}</option>)}
                  </select>
                </label>
                <label>Start date
                  <input name="startDate" type="date" min={today} value={form.startDate} onChange={updateForm}
                    className={form.startDate && form.startDate < today ? 'form-control is-invalid' : 'form-control'} required />
                </label>
                <label>End date
                  <input name="endDate" type="date" min={form.startDate > today ? form.startDate : today}
                    className={dateError && form.startDate >= today ? 'form-control is-invalid' : 'form-control'}
                    value={form.endDate} onChange={updateForm} required />
                </label>
              </div>
              {dateError && <span className="invalid-feedback d-block" role="alert">{dateError}</span>}
              <ReasonField label="Reason" name="reason" value={form.reason} onChange={updateForm}
                minLength={3} required />
              <div className="form-actions">
                <button disabled={Boolean(action || dateError) || !days || !dashboard}>
                  {action === 'apply' ? 'Submitting…' : 'Submit request'}
                </button>
                {days > 0 && <span className="muted">{days} calendar {days === 1 ? 'day' : 'days'}</span>}
              </div>
            </form>
          </div>
        </section>

        <section className="card dashboard-panel">
          <h2>Request history</h2>
          {dashboard ? (
            <RequestTable
              today={today}
              requests={dashboard.requests}
              onWithdraw={withdraw}
              onRequestCancellation={openCancellation}
              busy={Boolean(action)}
            />
          ) : <p className="empty-state">History is currently unavailable.</p>}
        </section>
      </div>

      {cancellation && (
        <dialog className="review-dialog" ref={cancellationDialog} aria-labelledby="cancellation-title"
          onCancel={(event) => { if (action) event.preventDefault(); }}
          onClose={() => { setCancellation(null); setError(''); }}>
          <form onSubmit={submitCancellation}>
            <h2 id="cancellation-title">Request cancellation</h2>
            <div className="review-context">
              <strong>{cancellation.type} leave</strong>
              <div><LeavePeriod request={cancellation} /></div>
              <p>You can request cancellation once. Your balance will be restored only if the admin approves.</p>
            </div>
            <ReasonField label="Cancellation reason (required)" name="reason" required />
            {error && <p className="message error" role="alert">{error}</p>}
            <div className="form-actions">
              <button disabled={Boolean(action)}>{action ? 'Sending…' : 'Send request'}</button>
              <button type="button" className="secondary" disabled={Boolean(action)}
                onClick={() => cancellationDialog.current.close()}>Back</button>
            </div>
          </form>
        </dialog>
      )}
    </div>
  );
}
