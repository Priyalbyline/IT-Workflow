# MariaDB and admin login setup

The backend uses `mysql2`, which connects to MariaDB over its MySQL-compatible
protocol. The login username is the admin's email address. Passwords are stored
in the database as bcrypt hashes, never as plain text.

1. Run `backend/sql/schema.sql` against MariaDB using an administrator account.
   This creates the `it_workflow_db` database and its tables.
2. In MariaDB, create an application account and grant it access to this
   database. Use your own strong password:

   ```sql
   CREATE USER IF NOT EXISTS 'it_workflow_app'@'localhost' IDENTIFIED BY 'your-strong-password';
   ALTER USER 'it_workflow_app'@'localhost' IDENTIFIED BY 'your-strong-password';
   GRANT ALL PRIVILEGES ON it_workflow_db.* TO 'it_workflow_app'@'localhost';
   ```

   Use the same password for both the SQL account and `DB_PASSWORD` below.
3. If `backend/.env` does not exist, copy `backend/.env.example` to
   `backend/.env`. Otherwise, edit the existing file. Set `DB_HOST`, `DB_PORT`,
   `DB_USER`, `DB_PASSWORD`, and `DB_NAME` to match MariaDB. Set `JWT_SECRET`
   to a private random value. Do not commit `backend/.env`.
4. In a terminal, create the admin account:

   ```powershell
   cd backend
   npm install
   npm run create-admin -- admin@example.com
   ```

   Enter and confirm the password when prompted. The script stores the email
   and password hash in `users` with the `ADMIN` role.
5. Start the backend with `npm run dev` from `backend`. It checks the MariaDB
   connection before starting; correct any connection error shown in the
   terminal.
6. In another terminal, run `npm install` and `npm run dev` from `frontend`.
   Select **Admin** and sign in with the email and password used above.

Existing accounts whose stored password value is not a bcrypt hash are
upgraded to bcrypt after a successful exact password match. Failed logins do
not change the account.

## Assigning projects to managers

The admin dashboard loads active managers and existing projects from MariaDB.
Choose an existing project to reassign it, or create a project in the form and
select its manager. Saving creates or updates the `projects.manager_id` and
the active `project_assignments` row in one transaction. The admin user ID is
taken from the authenticated session for `assigned_by`.

Managers see projects assigned to their account, can assign active team leads
to those projects, create teams with active team leads and employees, and view
the employee directory with team and team-lead details. Team creation updates
the existing `teams` and `users` records transactionally. The manager
dashboard reads people and choices from MariaDB; it does not create default
records. In the task workflow, managers can assign a task to an active employee
or team lead.

## Database-backed task workflow

The task board does not display sample or fallback records. It reads tasks,
projects, employees, assignments, submission history, and reviews from
MariaDB. Create, submit, and review actions are persisted to the existing
`tasks`, `task_assignments`, `task_status_history`, and `task_reviews` tables.
If there are no task rows, the board shows an empty state; managers and team
leads only see projects and employees within their assigned scope.