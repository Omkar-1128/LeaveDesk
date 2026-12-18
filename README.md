# LeaveDesk

LeaveDesk is a MERN leave management system. Employees apply for leave and check their balances and request history. Administrators review requests, browse the employee directory and see request counts by status.

| Employee | Administrator |
| --- | --- |
| Sign up, sign in and sign out | Sign in using a seeded admin account |
| Apply for annual, sick or personal leave | Approve or reject requests and add a decision note |
| Check available and used days | Search and filter requests by employee, status, type and date |
| Read past decisions | View employee balances and request counts |

## Stack and structure

React and Vite serve the frontend. Express runs the API, Mongoose connects to MongoDB, and bcrypt and JWT handle login. The development proxy forwards browser calls from `/api` to Express. The server can also serve the built frontend.

```text
client/src/      React pages, request table, styling and a fetch helper
server/models/   Mongoose user and leave request schema
server/routes/   Authentication, employee and admin APIs
server/middleware/ JWT verification and role checks
shared/          Leave types, statuses and calendar-day calculation
```

## Run locally

Use Node.js 22.12 or later and a local MongoDB server listening on `127.0.0.1:27017`.

```powershell
npm.cmd ci
Copy-Item .env.example .env
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Copy the generated value into `JWT_SECRET` in `.env`. Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` for your local admin. The default database is `leavedesk`.

If MongoDB is configured as a Windows service, start that service. To run MongoDB yourself, create a data directory and start it in a separate terminal. Use the installed executable path if `mongod` is outside your PATH.

```powershell
New-Item -ItemType Directory -Force -Path .mongo
mongod --dbpath .mongo --bind_ip 127.0.0.1 --port 27017
```

Create the admin account after MongoDB starts.

```powershell
npm.cmd run seed:admin
```

Run the API and the frontend in separate terminals.

```powershell
npm.cmd run server
```

```powershell
npm.cmd run dev
```

Visit the local URL printed by Vite. To run the compiled frontend from Express, run `npm.cmd run build`, then `npm.cmd start` and open `http://127.0.0.1:4000`.

## Leave policy

- Each employee receives one shared balance of 20 calendar days. Both endpoints of a date range count.
- Pending and approved requests block overlapping dates for the same employee.
- Approval deducts the requested days. The database update requires a pending request and enough balance to approve it.
- A request and its balance live on one employee document. This lets MongoDB update both together and works with local standalone MongoDB. This structure suits a small internal team. The request arrays and admin dashboard would need pagination or a separate request collection as history grows.

## Demo workflow

1. Sign up as an employee and apply for two calendar days.
2. Sign in as admin in another browser profile, review the request and approve it.
3. Refresh the employee dashboard and confirm the request is approved and the balance is 18 days.
4. Review the dashboard counters and use the search and status filters.

## Code0 development log

Add actual Code0 activities during development. For each activity, record the task, Code0's suggestion, the verification you performed, and the outcome.
