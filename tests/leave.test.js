import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { after, before, test } from 'node:test';
import mongoose from 'mongoose';
import { server } from '../server/app.js';
import LeaveAccount from '../server/models/LeaveAccount.js';
import User from '../server/models/User.js';
import { todayInIndia } from '../shared/leave.js';

const dbName = 'leavedesk_test_' + randomUUID();
const requests = '/employee/requests';
let baseUrl;
let admin;

async function api(path, expected, cookie = '', body, method = body ? 'POST' : 'GET') {
  const response = await fetch(baseUrl + path, {
    method,
    headers: { cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await response.json();
  assert.equal(response.status, expected, method + ' ' + path + ' ' + JSON.stringify(data));
  if (expected >= 400) assert.ok(data.message);
  return { ...data, cookie: response.headers.get('set-cookie')?.split(';')[0] };
}

before(async () => {
  process.env.JWT_SECRET = randomUUID();
  process.env.ADMIN_EMAIL = 'admin@example.com';
  process.env.ADMIN_PASSWORD = randomUUID().repeat(3);
  await mongoose.connect('mongodb://127.0.0.1:27017', { dbName, serverSelectionTimeoutMS: 3000 });
  await User.init();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  baseUrl = 'http://127.0.0.1:' + server.address().port + '/api';
  admin = await api('/auth/login', 200, '', {
    email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD,
  });
});

after(async () => {
  server.close();
  try {
    if (mongoose.connection.readyState === 1 && mongoose.connection.name === dbName) {
      await mongoose.connection.dropDatabase();
    }
  } finally {
    await mongoose.disconnect();
  }
});

function signup(email) {
  return api('/auth/signup', 201, '', { name: 'Test Employee', email, password: 'Example123' });
}

function date(offset) {
  return new Date(Date.parse(todayInIndia()) + offset * 86400000).toISOString().slice(0, 10);
}

const leave = { type: 'Annual', startDate: date(2), endDate: date(3), reason: 'Family trip' };

function review(employee, id, body, expected = 200) {
  return api('/admin/employees/' + employee.user.id + '/requests/' + id, expected, admin.cookie, body, 'PATCH');
}

test('malformed credentials and invalid session cookies are rejected', async () => {
  const email = 'test@example.com';
  const password = 'Example123';
  for (const path of ['/auth/signup', '/auth/login']) {
    for (const body of [{}, { email: [], password }, { email, password: 123 }]) {
      await api(path, 400, '', { name: 'Test', ...body });
    }
  }
  await api('/auth/signup', 400, '', { name: {}, email, password });
  await api('/auth/me', 401, 'leavedesk_session=invalid');
});

test('signup protects reserved addresses, normalizes duplicates and ignores role overrides', async () => {
  const body = { name: ' Test User ', email: ' Mixed@Example.com ', password: 'Example123', role: 'admin' };
  await api('/auth/signup', 409, '', { ...body, email: ' ADMIN@example.com ' });
  const { user } = await api('/auth/signup', 201, '', body);
  assert.equal(user.role, 'employee');
  assert.equal(user.name, 'Test User');
  assert.equal(user.email, 'mixed@example.com');
  await api('/auth/signup', 409, '', { ...body, email: user.email });
});

test('employee passwords preserve spaces and enforce the same byte limit on both routes', async () => {
  const body = { name: 'Limit', email: 'limit@example.com', password: ' ' + 'é'.repeat(35) + ' ' };
  await api('/auth/signup', 201, '', body);
  await api('/auth/login', 200, '', body);
  await api('/auth/login', 401, '', { ...body, password: body.password.trim() });
  for (const path of ['/auth/signup', '/auth/login']) {
    const { message } = await api(path, 400, '', { ...body, password: body.password + 'x' });
    assert.match(message, /72 bytes/);
  }
});

test('signup, sign in, role checks, logout and password storage', async () => {
  const email = 'employee@example.com';
  const credentials = { name: 'Test Employee', email, password: 'Example123' };
  await api('/auth/signup', 400, '', { ...credentials, password: 'short' });
  const employee = await signup(email);
  await api('/auth/signup', 409, '', credentials);
  await api('/auth/login', 401, '', { email, password: 'wrong' });
  const login = await api('/auth/login', 200, '', credentials);
  assert.equal(login.user.id, employee.user.id);
  assert.equal(login.user.passwordHash, undefined);
  const stored = await User.findById(login.user.id).select('+passwordHash').lean();
  assert.ok(stored.passwordHash && stored.passwordHash !== credentials.password);
  assert.equal(stored.leaveRequests, undefined);
  await api('/admin/dashboard', 403, login.cookie);
  await api('/employee/dashboard', 403, admin.cookie);
  await api('/employee/dashboard', 401);
  const cleared = await api('/auth/logout', 200, login.cookie, {});
  assert.equal(cleared.cookie, 'leavedesk_session=');
  await api('/auth/me', 401, cleared.cookie);
});

test('invalid dates, insufficient balance, overlap, ownership and withdrawal', async () => {
  const { cookie } = await signup('worker@example.com');
  const peer = await signup('peer@example.com');
  for (const startDate of [date(-1), date(4), '2030-02-30']) {
    await api(requests, 400, cookie, { ...leave, startDate });
  }
  await api(requests, 409, cookie, { ...leave, endDate: date(22) });
  const { request } = await api(requests, 201, cookie, leave);
  assert.equal(request.days, 2);
  await api(requests, 409, cookie, { ...leave, startDate: leave.endDate });
  const path = requests + '/' + request._id + '/withdraw';
  await api(path, 404, peer.cookie, {}, 'PATCH');
  await api(path, 200, cookie, {}, 'PATCH');
  await api(path, 409, cookie, {}, 'PATCH');
  await api(requests, 201, cookie, leave);
  const dashboard = await api('/employee/dashboard', 200, cookie);
  assert.equal(dashboard.remainingDays, 20);
  assert.deepEqual(dashboard.requests.map(item => item.status), ['Pending', 'Withdrawn']);
});

test('rejection requires a note and preserves the balance', async () => {
  const employee = await signup('reject@example.com');
  const { request } = await api(requests, 201, employee.cookie, leave);
  await review(employee, request._id, { status: 'Rejected', decisionNote: ' ' }, 400);
  await review(employee, request._id, { status: 'Rejected', decisionNote: 'Team coverage' });
  const account = await LeaveAccount.findById(employee.user.id);
  assert.equal(account.remainingDays, 20);
  assert.equal(account.leaveRequests[0].decisionNote, 'Team coverage');
  assert.equal(account.leaveRequests[0].status, 'Rejected');
});

test('two simultaneous approvals cannot spend more than the available balance', async () => {
  const employee = await signup('race@example.com');
  const approvals = [];
  for (const offset of [10, 30]) {
    const { request } = await api(requests, 201, employee.cookie, {
      ...leave, startDate: date(offset), endDate: date(offset + 11),
    });
    approvals.push('/admin/employees/' + employee.user.id + '/requests/' + request._id);
  }
  const responses = await Promise.all(approvals.map(path => fetch(baseUrl + path, {
    method: 'PATCH',
    headers: { cookie: admin.cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: 'Approved' }),
  })));
  assert.deepEqual(responses.map(response => response.status).sort(), [200, 409]);
  const account = await LeaveAccount.findById(employee.user.id);
  assert.equal(account.remainingDays, 8);
  assert.equal(account.leaveRequests.filter(item => item.status === 'Approved').length, 1);
});

function sendRequest(path, cookie, body, method = 'PATCH') {
  return fetch(baseUrl + path, {
    method,
    headers: { cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

async function checkStoredLeave(employee, id, status, remainingDays) {
  const account = await LeaveAccount.findById(employee.user.id);
  assert.equal(account.leaveRequests.length, 1);
  const [saved] = account.leaveRequests;
  assert.equal(saved._id.toString(), id);
  assert.equal(saved.status, status);
  assert.equal(account.remainingDays, remainingDays);
  return saved;
}

async function pendingLeave(email) {
  const employee = await signup(email);
  const { request } = await api(requests, 201, employee.cookie, leave);
  const id = request._id;
  const path = '/admin/employees/' + employee.user.id + '/requests/' + id;
  return { employee, id, path };
}

async function pendingCancellation(email) {
  const { employee, id, path } = await pendingLeave(email);
  await review(employee, id, { status: 'Approved' });
  await api(requests + '/' + id + '/cancellation', 200, employee.cookie, { reason: 'Plans changed' }, 'PATCH');
  await checkStoredLeave(employee, id, 'Cancellation Requested', 18);
  return { employee, id, path };
}

test('concurrent overlapping submissions store only the winning date range', async () => {
  const employee = await signup('overlap@example.com');
  const ranges = [leave, { ...leave, startDate: leave.endDate, endDate: date(4) }];
  const responses = await Promise.all(ranges.map(body => sendRequest(requests, employee.cookie, body, 'POST')));
  assert.deepEqual(responses.map(response => response.status).sort(), [201, 409]);
  const winner = responses.findIndex(response => response.status === 201);
  const { request } = await responses[winner].json();
  const saved = await checkStoredLeave(employee, request._id, 'Pending', 20);
  assert.equal(saved.startDate, ranges[winner].startDate);
  assert.equal(saved.endDate, ranges[winner].endDate);
});

test('concurrent approvals of the same request deduct leave once', async () => {
  const { employee, id, path } = await pendingLeave('double-approval@example.com');
  const approve = () => sendRequest(path, admin.cookie, { status: 'Approved' });
  const responses = await Promise.all([approve(), approve()]);
  assert.deepEqual(responses.map(response => response.status).sort(), [200, 409]);
  await checkStoredLeave(employee, id, 'Approved', 18);
});

test('concurrent withdrawal and approval apply only the winning action', async () => {
  const { employee, id, path } = await pendingLeave('withdraw-race@example.com');
  const [withdrawal, approval] = await Promise.all([
    sendRequest(requests + '/' + id + '/withdraw', employee.cookie, {}),
    sendRequest(path, admin.cookie, { status: 'Approved' }),
  ]);
  assert.deepEqual([withdrawal.status, approval.status].sort(), [200, 409]);
  const withdrawn = withdrawal.status === 200;
  await checkStoredLeave(employee, id, withdrawn ? 'Withdrawn' : 'Approved', withdrawn ? 20 : 18);
});

test('concurrent cancellation approval and rejection refund only if approval wins', async () => {
  const { employee, id, path } = await pendingCancellation('cancel-race@example.com');
  const [approval, rejection] = await Promise.all([
    sendRequest(path, admin.cookie, { status: 'Approved', isCancellation: true }),
    sendRequest(path, admin.cookie, { status: 'Rejected', isCancellation: true, decisionNote: 'Coverage arranged' }),
  ]);
  assert.deepEqual([approval.status, rejection.status].sort(), [200, 409]);
  const cancelled = approval.status === 200;
  await checkStoredLeave(employee, id, cancelled ? 'Cancelled' : 'Approved', cancelled ? 20 : 18);
});

test('concurrent cancellation approvals refund leave once', async () => {
  const { employee, id, path } = await pendingCancellation('double-refund@example.com');
  const approve = () => sendRequest(path, admin.cookie, { status: 'Approved', isCancellation: true });
  const responses = await Promise.all([approve(), approve()]);
  assert.deepEqual(responses.map(response => response.status).sort(), [200, 409]);
  await checkStoredLeave(employee, id, 'Cancelled', 20);
});

test('leave starting today can be approved but cannot be cancelled', async () => {
  const employee = await signup('today@example.com');
  const today = todayInIndia();
  const { request } = await api(requests, 201, employee.cookie, { ...leave, startDate: today, endDate: today });
  await review(employee, request._id, { status: 'Approved' });
  await api(requests + '/' + request._id + '/cancellation', 409, employee.cookie, { reason: 'Plans changed' }, 'PATCH');
  await checkStoredLeave(employee, request._id, 'Approved', 19);
});

test('a late cancellation can only be rejected with a reason and no refund', async () => {
  const { employee, id } = await pendingCancellation('late@example.com');
  // Move the two-day fixture to the start boundary without changing the system clock.
  await LeaveAccount.updateOne({ _id: employee.user.id }, {
    $set: { 'leaveRequests.0.startDate': date(0), 'leaveRequests.0.endDate': date(1) },
  });
  await review(employee, id, { status: 'Approved', isCancellation: true }, 409);
  const reject = { status: 'Rejected', isCancellation: true, decisionNote: ' ' };
  await review(employee, id, reject, 400);
  await checkStoredLeave(employee, id, 'Cancellation Requested', 18);
  await review(employee, id, { ...reject, decisionNote: 'Leave has started' });
  const saved = await checkStoredLeave(employee, id, 'Approved', 18);
  assert.equal(saved.cancellation.reason, 'Plans changed');
  assert.equal(saved.cancellation.decisionNote, 'Leave has started');
  assert.ok(saved.decidedAt && saved.cancellation.requestedAt && saved.cancellation.decidedAt);
});

test('approved cancellation releases the dates and retains both decisions', async () => {
  const { employee, id } = await pendingLeave('reapply@example.com');
  await review(employee, id, { status: 'Approved', decisionNote: 'Granted' });
  await api(requests + '/' + id + '/cancellation', 200, employee.cookie, { reason: 'Trip moved' }, 'PATCH');
  await review(employee, id, { status: 'Approved', isCancellation: true, decisionNote: 'Restored' });
  await api(requests, 201, employee.cookie, leave);
  const dashboard = await api('/employee/dashboard', 200, employee.cookie);
  assert.equal(dashboard.remainingDays, 20);
  assert.deepEqual(dashboard.requests.map(item => item.status), ['Pending', 'Cancelled']);
  const original = dashboard.requests[1];
  assert.equal(original._id, id);
  assert.equal(original.decisionNote, 'Granted');
  assert.equal(original.cancellation.decisionNote, 'Restored');
});

for (const status of ['Approved', 'Rejected']) {
  test('cancellation ' + status + ' preserves history and applies balance changes once', async () => {
    const employee = await signup(status + '@example.com');
    const { request } = await api(requests, 201, employee.cookie, leave);
    const id = request._id;
    const approve = { status: 'Approved', decisionNote: 'Granted' };
    await review(employee, id, approve);
    await review(employee, id, approve, 409);
    const path = requests + '/' + id + '/cancellation';
    await api(path, 400, employee.cookie, { reason: ' ' }, 'PATCH');
    await api(path, 200, employee.cookie, { reason: 'Plans changed' }, 'PATCH');
    await api(requests, 409, employee.cookie, leave);
    const dashboard = await api('/admin/dashboard', 200, admin.cookie);
    assert.equal(dashboard.requests.find(item => item._id === id).status, 'Cancellation Requested');
    assert.equal(dashboard.employees.find(item => item._id === employee.user.id).remainingDays, 18);
    const decision = { status, isCancellation: true, decisionNote: 'Reviewed' };
    await review(employee, id, decision);
    await review(employee, id, decision, 409);
    await api(path, 409, employee.cookie, { reason: 'Again' }, 'PATCH');
    const account = await LeaveAccount.findById(employee.user.id);
    const saved = account.leaveRequests[0];
    assert.equal(account.remainingDays, status === 'Approved' ? 20 : 18);
    assert.equal(saved.status, status === 'Approved' ? 'Cancelled' : 'Approved');
    assert.equal(saved.decisionNote, 'Granted');
    assert.equal(saved.cancellation.decisionNote, 'Reviewed');
    assert.ok(saved.submittedAt && saved.decidedAt && saved.cancellation.decidedAt);
  });
}
