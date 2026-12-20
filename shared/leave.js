export const LEAVE_TYPES = ['Annual', 'Sick', 'Personal'];
export const LEAVE_STATUSES = [
  'Pending', 'Approved', 'Rejected', 'Withdrawn', 'Cancellation Requested', 'Cancelled',
];

// Use the same calendar day for the server and both dashboards.
const indiaDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' });

export function todayInIndia() {
  return indiaDate.format(new Date());
}

export function isCalendarDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function countLeaveDays(startDate, endDate) {
  if (!isCalendarDate(startDate) || !isCalendarDate(endDate) || endDate < startDate) return 0;
  return (Date.parse(endDate) - Date.parse(startDate)) / 86_400_000 + 1;
}

export function balanceMessage(remainingDays) {
  if (remainingDays === 0) return 'You have no leave days available.';
  return `You have ${remainingDays} ${remainingDays === 1 ? 'day' : 'days'} available. Choose a shorter date range.`;
}
