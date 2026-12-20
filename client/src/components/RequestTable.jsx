import { useEffect, useRef, useState } from 'react';
import { todayInIndia } from '../../../shared/leave.js';

// Leave dates are calendar days. Submission and action times use the viewer's local time.
const leaveDates = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeZone: 'UTC' });
const localTime = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' });

export function LeavePeriod({ request }) {
  return (
    <>
      {leaveDates.formatRange(new Date(request.startDate), new Date(request.endDate))}
      <small>{request.days} {request.days === 1 ? 'day' : 'days'}</small>
    </>
  );
}

function StatusBadge({ status }) {
  return <span className={`badge ${status.toLowerCase().replace(' ', '-')}`}>{status}</span>;
}

function Activity({ label, date }) {
  if (!date) return null;
  return (
    <li>
      {label}
      <time dateTime={date}>{localTime.format(new Date(date))}</time>
    </li>
  );
}

function RequestDetails({ request }) {
  const { cancellation } = request;
  const cancelled = request.status === 'Cancelled';
  return (
    <>
      <div className="panel-heading">
        <h2 id="details-title" tabIndex="-1">Request details</h2>
        <StatusBadge status={request.status} />
      </div>
      {request.employeeName && (
        <p><strong>{request.employeeName}</strong><small>{request.employeeEmail}</small></p>
      )}
      <div className="review-context">
        <strong>{request.type} leave</strong>
        <div><LeavePeriod request={request} /></div>
      </div>
      <h3>Leave reason</h3>
      <p>{request.reason}</p>
      {request.decisionNote && (
        <>
          <h3>{request.status === 'Rejected' ? 'Rejection reason' : 'Decision note'}</h3>
          <p>{request.decisionNote}</p>
        </>
      )}
      {cancellation?.requestedAt && (
        <>
          <h3>Cancellation reason</h3>
          <p>{cancellation.reason}</p>
        </>
      )}
      {cancellation?.decisionNote && (
        <>
          <h3>{cancelled ? 'Cancellation note' : 'Cancellation rejection reason'}</h3>
          <p>{cancellation.decisionNote}</p>
        </>
      )}
      <h3>Activity</h3>
      <ol className="request-activity">
        <Activity label="Submitted" date={request.submittedAt} />
        <Activity label={cancellation?.requestedAt ? 'Approved' : request.status} date={request.decidedAt} />
        <Activity label="Cancellation requested" date={cancellation?.requestedAt} />
        <Activity label={cancelled ? 'Cancellation approved' : 'Cancellation rejected'} date={cancellation?.decidedAt} />
      </ol>
      <form method="dialog">
        <button className="secondary">Close</button>
      </form>
    </>
  );
}

function RequestActions({ request, onReview, onWithdraw, onRequestCancellation, busy }) {
  const pending = request.status === 'Pending';
  const cancelling = request.status === 'Cancellation Requested';
  const today = todayInIndia();
  const upcoming = request.startDate > today;

  if (onReview && (pending || cancelling)) {
    return (
      <>
        {request.startDate < today || (cancelling && !upcoming)
          ? <small>{cancelling ? 'Leave already started' : 'Start date has passed'}</small>
          : <button type="button" onClick={() => onReview(request, 'Approved')}>Approve</button>}
        <button type="button" className="secondary" onClick={() => onReview(request, 'Rejected')}>Reject</button>
      </>
    );
  }

  if (onWithdraw && pending) {
    return (
      <button type="button" className="secondary" disabled={busy} onClick={() => onWithdraw(request)}>
        Withdraw
      </button>
    );
  }

  if (onRequestCancellation && request.status === 'Approved' && upcoming && !request.cancellation?.requestedAt) {
    return (
      <button type="button" className="secondary" disabled={busy} onClick={() => onRequestCancellation(request)}>
        Request cancellation
      </button>
    );
  }

  if (cancelling) return <small>Awaiting admin review</small>;
  const note = request.cancellation?.decisionNote ?? request.decisionNote;
  return <span className="request-preview">{note || '—'}</span>;
}

export default function RequestTable({ requests, ...actions }) {
  const [detailsId, setDetailsId] = useState(null);
  const dialog = useRef(null);
  // Read the current row so a live status update also updates the open dialog.
  const selected = requests.find((request) => request._id === detailsId);

  useEffect(() => {
    if (selected && !dialog.current.open) dialog.current.showModal();
    if (!selected && detailsId) setDetailsId(null);
  }, [selected, detailsId]);

  if (!requests.length) return <p className="empty-state">No leave requests to display.</p>;

  return (
    <div className="table-scroll" tabIndex="0" role="region" aria-label="Leave requests">
      <table className="data-table">
        <thead>
          <tr>
            {actions.onReview && <th className="employee-column" scope="col">Employee</th>}
            <th scope="col">Leave</th>
            <th className="dates-column" scope="col">Leave dates</th>
            <th className="status-column" scope="col">Status</th>
            <th className="actions-column" scope="col">Actions / note</th>
            <th className="details-column" scope="col" aria-label="Request details" />
          </tr>
        </thead>
        <tbody>
          {requests.map((request) => (
            <tr key={request._id}>
              {actions.onReview && (
                <td>
                  <strong>{request.employeeName}</strong>
                  <small className="employee-email" title={request.employeeEmail}>{request.employeeEmail}</small>
                </td>
              )}
              <td>
                <strong>{request.type}</strong>
                <small className="request-preview">
                  {request.status === 'Cancellation Requested' ? request.cancellation.reason : request.reason}
                </small>
              </td>
              <td className="leave-period">
                <LeavePeriod request={request} />
              </td>
              <td>
                <StatusBadge status={request.status} />
                {request.status === 'Approved' && request.cancellation?.decidedAt && <small>Cancellation rejected</small>}
              </td>
              <td>
                <div className="row-actions">
                  <RequestActions request={request} {...actions} />
                </div>
              </td>
              <td>
                <button type="button" className="text-button view-details" aria-haspopup="dialog"
                  onClick={() => setDetailsId(request._id)}>
                  View details
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {selected && (
        <dialog className="review-dialog request-details" ref={dialog} aria-labelledby="details-title"
          onClose={() => setDetailsId(null)}>
          <RequestDetails request={selected} />
        </dialog>
      )}
    </div>
  );
}
