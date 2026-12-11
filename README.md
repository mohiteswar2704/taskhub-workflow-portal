# TaskHub Workflow Portal

TaskHub is a full-stack task workflow management application for teams. Administrators manage accounts, Managers create and assign work, and Employees track and update their assigned tasks. Tasks, comments, and activity history are stored in MongoDB.

## Features

- Account-ID sign-in with Admin, Manager, and Employee roles.
- Admin tools for creating Manager and Employee accounts.
- Role-specific dashboards; Employees only see tasks assigned to them.
- Five-stage Kanban workflow: **Backlog → Todo → In Progress → Review → Done**.
- Sequential status transitions, with Admin/Manager approval required to move a task from Review to Done.
- Task creation with a required Employee assignee.
- Workflow progress summary and periodic refresh so changes appear across dashboards.
- Task detail view with reassignment, comments, and chronological activity history.
- Natural-language task search using 384-dimensional embeddings and MongoDB Atlas Vector Search, with a text-search fallback.

## Technologies

- **Frontend:** React, Vite, Axios, Lucide React.
- **Backend:** Node.js, Express, Mongoose, bcryptjs, JSON Web Tokens, and Transformers.js.
- **Embedding model:** `Xenova/all-MiniLM-L6-v2` (384 dimensions).
- **Database:** MongoDB, including Atlas Vector Search for ranked semantic search.
- **Validation:** Node's built-in test runner and Oxlint.

## Architecture

```mermaid
flowchart LR
  User[User] --> UI[React and Vite frontend]
  UI -->|JSON requests with bearer token| API[Express API]
  API --> Auth[JWT authentication and role guards]
  Auth --> Controllers[Auth, user, and task controllers]
  Controllers --> Models[Mongoose models]
  Models --> DB[(MongoDB)]
  Controllers --> Embed[Transformers.js embedding service]
  Controllers -->|Vector search aggregation| DB
```

The frontend API client in `frontend/src/api/taskApi.js` attaches the current bearer token. Express routes apply authentication and role checks before controllers access the Mongoose models. Task creation and status changes generate embeddings; semantic queries use the Atlas Search index when configured.

Main code areas:

- `frontend/src/` — React application, login, dashboards, and API client.
- `backend/server.js` — Express setup, MongoDB connection, routes, and error handling.
- `backend/src/routes/` and `backend/src/controllers/` — API endpoints and business rules.
- `backend/src/middleware/` — JWT authentication and role authorization.
- `backend/src/models/` — User, Task, TaskLog, and Comment schemas.
- `backend/src/services/` — Authentication and embedding services.
- `backend/src/seed/seedData.js` — Development seed data and demo accounts.

## Setup and installation

### Prerequisites

- Node.js and npm.
- A MongoDB Atlas cluster or a local MongoDB instance.
- For ranked semantic search, an Atlas Vector Search index (configuration below).

### Configure and start the backend

From the repository root, open a terminal:

```powershell
cd backend
npm install
Copy-Item .env.example .env
```

If `backend/.env` already exists, edit it instead of overwriting it. Set `MONGODB_URI` to the intended database and set a long, unique `JWT_SECRET`. For Atlas, include a database name in the URI, such as `/taskhub`; the database selected in Atlas Data Explorer must match the name in this URI.

Example format (replace the placeholders; do not commit credentials):

```text
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>/<database>?retryWrites=true&w=majority
JWT_SECRET=<long-random-secret>
PORT=5000
```

For a fresh development database, seed the demo users and tasks, then start the API:

```powershell
node src/seed/seedData.js
npm start
```

The seed command prints the generated account IDs. In development, the Admin password is `admin`; Manager and Employee passwords default to their uppercase account IDs. These are demo-only credentials. Rerunning the seed refreshes the seeded `[Seed]` tasks and resets Manager/Employee passwords to their IDs, while preserving non-seed tasks and the Admin password. Do not run development seeding against a production database.

For production, configure `JWT_SECRET` and the appropriate `TASKHUB_DEFAULT_ADMIN_PASSWORD`, `TASKHUB_DEFAULT_MANAGER_PASSWORD`, and `TASKHUB_DEFAULT_EMPLOYEE_PASSWORD` values before seeding. Production account creation also requires a custom password.

### Configure and start the frontend

In a second terminal from the repository root:

```powershell
cd frontend
npm install
Copy-Item .env.example .env
npm run dev
```

The default `VITE_API_URL` is `http://localhost:5000/api`. Open the Vite URL printed in the terminal (normally `http://localhost:5173`).

### Sign in and use the app

1. Sign in with the Admin account ID printed by the seed command and its development password (`admin`).
2. Admins can create Manager and Employee accounts. Each receives a generated `MGR-####` or `EMP-####` ID. In development, the password defaults to the generated ID unless a custom password is supplied.
3. Managers create tasks and choose an active Employee assignee. Employees sign in with their own account ID to view and advance assigned work.
4. Open a task to reassign it (Admin/Manager), add comments, and review its activity timeline.

## Screenshots

The screenshots below are also available in the repository's [`screenshots/`](./screenshots/) folder.

### Workflow board

![TaskHub Kanban board and progress summary](./screenshots/workflow-board.png)

### Role enforcement

![Role-based task permission example](./screenshots/role-enforcement.png)

### Semantic search

![Natural-language task search results](./screenshots/semantic-search.png)

### Task activity and comments

![Task details, comments, and chronological activity](./screenshots/task-activity.png)

## Atlas Vector Search setup

In MongoDB Atlas, create a Vector Search index named `task_vector_index` on the `tasks` collection:

```json
{
  "fields": [
    {
      "type": "vector",
      "path": "embedding",
      "numDimensions": 384,
      "similarity": "cosine"
    }
  ]
}
```

Wait until Atlas reports the index as queryable before testing vector matches. If the index is missing or a search returns no vector results, the API falls back to case-insensitive matching on task titles and descriptions.

## Tests and checks

Run the backend tests:

```powershell
cd backend
npm test
```

Run the frontend lint and production build:

```powershell
cd frontend
npm run lint
npm run build
```

## AI Development Experience — Code0

Code0 was used as an AI coding assistant throughout development to implement and refine features, investigate errors, and prepare verification and documentation. Generated changes were reviewed and checked with tests, browser flows, and database/API verification. Specific Code0 tasks included:

1. **Backend foundation and seed data:** Set up the Express/Mongoose structure, workflow models, demo users/tasks, embeddings, logs, and comments.
2. **Workflow API and permissions:** Implemented task creation, assignment, sequential status changes, audit activity, comments, and semantic search with a fallback.
3. **React workflow interface:** Built the Kanban board, progress summary, task creation and detail dialogs, assignment controls, comments, activity timeline, and search UI.
4. **Authentication and role dashboards:** Added account-ID login, bcrypt password hashing, JWT authentication, Admin-created accounts, role-specific task access, and dashboard refresh.
5. **Verification and delivery documentation:** Used Code0 to help diagnose startup and login issues, add seed/password migration support, exercise role rules, and prepare the README and screenshots.

See [`CODE0_NOTES.md`](./CODE0_NOTES.md) for the development activity log and verification notes.

## Known limitations

- ID-matched Manager/Employee passwords and the default Admin password are weak development conveniences; configure custom passwords before deployment.
- Password reset and account deactivation are not implemented.
- Semantic ranking requires a queryable Atlas Vector Search index. The fallback is text matching rather than semantic ranking.
- The embedding model may need to download on first use.
