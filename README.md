# LeaveDesk

LeaveDesk is a MERN application for requesting, reviewing and cancelling employee leave. Employees and administrators see updated decisions and balances without refreshing the page.

[Screenshots](#screenshots) · [Run locally](#run-locally) · [Testing](#testing-and-debugging) · [Code0 activities](#ai-development-experience)

## Problem statement

When leave requests arrive by email or chat, employees have to ask how many days they have left and managers can miss overlapping dates. LeaveDesk keeps requests, decisions and balances together. Employees can check progress and request cancellations. Administrators can see who is away and review pending requests.

| Employee | Administrator |
| --- | --- |
| Sign up, sign in and sign out | Sign in using the admin account configured in `.env` |
| Apply for annual, sick or personal leave | Approve or reject requests and add a decision note |
| Withdraw your pending requests | See withdrawn requests in the status filter and counts |
| Request cancellation of upcoming approved leave | Approve or reject cancellations and view their history |
| Check available and used days | Search and filter requests by employee, status, type and date |
| Read past decisions | View employee balances and request counts |

## Stack and structure

React and Vite serve the frontend. Bootstrap 5.3.9 loads from jsDelivr for form validation styles. React and Express share the login and signup rules. Node.js runs the Express API and Mongoose connects to MongoDB. Employee passwords use bcrypt, and both roles use JWT sessions in HTTP-only cookies. The Vite proxy forwards API and Socket.IO traffic to Express.

```text
client/src/      React pages, request table, styling and live dashboard hook
client/src/styles/ Base theme, form controls, desktop dashboards and tables
server/index.js  Database connection and local server startup
server/app.js    Express routes, error handling and Socket.IO setup
server/models/   Employee credentials and a separate leave account schema
server/routes/   API paths, middleware and controller bindings
server/controllers/ HTTP requests, validation and responses
server/services/ Atomic leave submissions and decisions
server/middleware/ JWT verification and role checks
server/realtime/ Socket.IO authentication and leave notifications
shared/          Form validation, leave types, statuses and calendar-day calculation
tests/           Validation unit tests and HTTP integration tests using MongoDB
```

## Run locally

Install Git, Node.js 22.12 or later and MongoDB Community Server. Start MongoDB on `127.0.0.1:27017`. LeaveDesk creates its collections automatically. The commands below use Windows PowerShell. On macOS or Linux, use `npm` instead of `npm.cmd` and copy the environment template with `cp -n .env.example .env`.

```powershell
git clone https://github.com/Omkar-1128/LeaveDesk.git
cd LeaveDesk
npm.cmd ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

On first setup, copy the generated value into `JWT_SECRET` in `.env`. Set `ADMIN_EMAIL` (the login), `ADMIN_PASSWORD` and optionally `ADMIN_NAME` (the display name). Use an admin email distinct from employee email addresses. Keep `.env` private. The admin signs in directly with these settings. No seed command or replica set is required. The first leave application creates the employee's leave account.

Build and start LeaveDesk from the project directory.

```powershell
npm.cmd run build
npm.cmd start
```

Open `http://127.0.0.1:4000`. Sign in as admin using the email and password in `.env`. Restart the API after editing those settings.

For development with hot reload, run the API and frontend in separate terminals.

```powershell
npm.cmd run server
```

```powershell
npm.cmd run dev
```

Visit the local URL printed by Vite.

## Live dashboard updates

Socket.IO uses one `leave:changed` event. Employee signups, applications, withdrawals and cancellation requests notify admins. Decisions notify the employee whose request changed. The receiving dashboard fetches the latest data from the existing API, including when its socket reconnects.

Sessions last eight hours. The dashboard closes on expiry or when a protected request returns HTTP 401.

## Leave policy

- Each employee receives one shared balance of 20 calendar days. Both endpoints of a date range count.
- Leave must start today or later, using India time. Admins cannot approve a pending request after its start date.
- A request must fit the available balance at submission and at approval. Pending leave does not deduct days.
- Pending and approved requests block overlapping dates for the same employee, including while a cancellation is under review.
- Employees can withdraw pending requests directly. Withdrawn requests stay in history and release the dates without changing the balance.
- An employee can request cancellation once per approved leave, with a reason. The request and its approval must happen before the first leave day (India time).
- Approving cancellation restores the days once and releases the dates. Rejecting it requires a reason and keeps the leave approved with no balance change. Once leave starts, the admin can only reject a pending cancellation.
- View details shows the original decision, cancellation reason and timeline.
- The `users` collection stores employee credentials. The `leaveaccounts` collection stores each employee's requests and balance in a single document linked by employee ID.
- Approval uses one conditional MongoDB update to change the request and deduct from the balance together. It requires a pending request and enough remaining days.
- The admin dashboard loads all employee requests and balances. This suits a small team. A larger deployment would benefit from pagination and server-side filters.

## Testing and debugging

The suite includes 4 unit tests and 17 integration tests. Start local MongoDB, then run these commands from the project root.

```powershell
npm.cmd test
npm.cmd run build
```

The Node test runner starts the real HTTP server on a free port with generated credentials. It uses a unique `leavedesk_test_*` database on localhost port 27017 and drops that database during teardown. The tests do not load your .env file.

| Workflow | Expected result |
| --- | --- |
| Signup, login and logout | Invalid signup returns 400, duplicate email 409, wrong password 401 and wrong role 403. Logout clears the cookie. |
| Apply and withdraw | Invalid dates fail. Overlap and excess days return 409. Another employee cannot withdraw a request. Withdrawal frees the dates. |
| Reject | A blank note fails. MongoDB stores the reason and keeps the balance unchanged. |
| Concurrent approvals | Two simultaneous 12-day approvals against 20 days yield one 200 and one 409. Eight days remain. |
| Approve cancellation | The original decision remains visible and the balance returns to 20 exactly once. |
| Reject cancellation | Leave stays approved, the balance stays at 18 and a second cancellation is blocked. |
| First day of leave | An admin can approve leave starting today. The employee cannot request cancellation once that day begins. |
| Late cancellation decision | Approval returns 409. Rejection requires a reason and preserves the original deduction. |
| Reapply after cancellation | The dates become available again and the original decisions remain in history. |

For a local health check, open [API health](http://127.0.0.1:4000/api/health) and look for `{"database":"connected"}`. If port 4000 is busy, stop the earlier LeaveDesk process in its terminal with Ctrl+C. Restart the server after backend edits and rebuild after frontend edits when using `npm start`.

## Screenshots

Both views use fictional accounts. The employee has requested cancellation of two approved days. The admin can review the request while those days remain deducted.

![Employee request history and balance](docs/employee.png)

![Admin review queue and employee balances](docs/admin.png)

## Demo workflow

1. Sign up as an employee and apply for two future calendar days.
2. Sign in as admin in another browser profile, review the request and approve it.
3. Confirm that the employee dashboard shows approval and a balance of 18 days automatically.
4. Request cancellation as the employee and enter a reason. The balance stays at 18 days.
5. Filter by Cancellation Requested as admin and approve the cancellation. Check that the balance returns to 20 days and the original approval remains in View details.

## Known limitations

- The dashboard targets laptops and desktops with at least 960 pixels of width. Bootstrap icons and validation styling need CDN access. Validation rules still run offline when the local server is reachable.
- The allowance has no annual reset or holiday calendar. Weekends count as leave days.
- This local demo uses one environment-configured admin. It has no email verification or password recovery.
- The admin page loads the full team history and filters in the browser. Each employee's requests share one MongoDB document. Large deployments would need pagination and an archival policy.
- The automated suite covers HTTP and database behavior. Check browser styling and live updates manually with the demo above.

## AI development experience

Development used the [Code0 VS Code extension](https://marketplace.visualstudio.com/items?itemName=frigga.code0) with Codex as the provider. Codex also assisted outside Code0 with implementation, debugging and verification. The three activities below identify Code0's contribution and the checks performed separately.

### 1. Authentication validation and duplicate email feedback

**Problem.** Editing a name or password cleared the duplicate email warning even when the email address was unchanged.

**Code0 assistance.** Code0 reviewed the signup and login flow, centralized input normalization and validation limits in `shared/auth.js`, and separated the server's email conflict from local field errors in `AuthPage.jsx`. It added four unit tests and three integration tests covering malformed inputs, password boundaries, reserved and duplicate addresses, role assignment and invalid sessions.

**Verification outside Code0.** Codex reran `npm.cmd test` against a temporary MongoDB database. All 13 tests passed. The production build and the standalone JSX compilation passed. An automated Edge check submitted a duplicate email, changed the name and password separately, then changed the email.

**Outcome.** The warning stayed visible through both unrelated edits and cleared when the email changed. The suite grew from 6 to 13 tests.

### 2. Concurrent leave requests and balance updates

**Problem.** The original concurrency test covered two different requests competing for a limited balance. It did not cover two people acting on the same request at once.

**Code0 assistance.** Code0 added five tests in `tests/leave.test.js`. Each sends two requests with `Promise.all` and checks both HTTP responses and the saved MongoDB record.

**Verification outside Code0.** Codex reviewed the assertions and reran `npm.cmd test` on a disposable database. All 18 tests passed with none skipped. Each pair produced one success and one HTTP 409 conflict.

| Concurrent actions | Verified outcome |
| --- | --- |
| Overlapping applications | Only the accepted date range was saved. The balance stayed at 20. |
| Two approvals of the same leave | Two days were deducted once, leaving 18. |
| Withdrawal and approval | The stored status matched the successful action, with 20 days for withdrawal or 18 for approval. |
| Approval and rejection of a cancellation | Only a successful cancellation approval restored the two days. |
| Two cancellation approvals | The balance returned to 20 exactly once. |

**Outcome.** These five scenarios passed with the existing database design. No production code changed.

### 3. Cancellation deadlines and open dashboard actions

**Code0 review.** Code0 reviewed cancellation behavior without editing files. It recommended testing date boundaries and late admin decisions, then checking actions that could remain visible after their deadline.

**Follow-up outside Code0.** Codex added three integration tests covering the first day of leave, a cancellation still awaiting review on that day, and reapplication after a cancellation. The dashboard now updates its date at midnight in India and on window focus. Open dialogs check whether the action is still available when a request changes.

**Verification and outcome.** All 21 tests and the production build passed. The tests confirmed that late cancellation approval cannot refund days, rejection requires a reason, and a new application can reuse cancelled dates without losing the original decisions. A separate Edge check simulated midnight in India. The expired admin approval dialog closed, rejection stayed available and the employee form advanced its earliest start date.
