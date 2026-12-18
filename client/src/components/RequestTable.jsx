export default function RequestTable({ requests, onReview }) {
  if (!requests.length) return <p className="muted">No leave requests to display.</p>;

  return (
    <div className="table-scroll" tabIndex="0" role="region" aria-label="Leave requests">
      <table>
        <thead>
          <tr>
            {onReview && <th scope="col">Employee</th>}
            <th scope="col">Leave</th>
            <th scope="col">Dates</th>
            <th scope="col">Days</th>
            <th scope="col">Status</th>
            <th scope="col">{onReview ? 'Actions' : 'Decision note'}</th>
          </tr>
        </thead>
        <tbody>
          {requests.map((request) => (
            <tr key={request._id}>
              {onReview && <td>{request.employeeName}<small>{request.employeeEmail}</small></td>}
              <td>{request.type}<small className="request-reason">{request.reason}</small></td>
              <td><span className="date">{request.startDate}</span> to <span className="date">{request.endDate}</span></td>
              <td>{request.days}</td>
              <td><span className={`badge ${request.status.toLowerCase()}`}>{request.status}</span></td>
              <td className="actions">
                {onReview && request.status === 'Pending' ? (
                  <>
                    <button type="button" onClick={() => onReview(request, 'Approved')}>Approve</button>
                    <button type="button" className="secondary" onClick={() => onReview(request, 'Rejected')}>Reject</button>
                  </>
                ) : request.decisionNote || '—'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
