# TaskHub Workflow Portal

TaskHub is a small task workflow app with a React Kanban board, a Node.js/Express API, MongoDB persistence, role-aware task actions, activity history, comments, and semantic task search.

## Features

- Five workflow stages: Backlog, Todo, In Progress, Review, and Done.
- Sequential status transitions; only Admins and Managers can move a task from Review to Done.
- Admin/Manager-only assignment. The Viewer role is read-only.
- Task creation with a 384-dimensional embedding and an initial audit log.
- User and task filters, assignment, comments, and a chronological activity timeline.
- Atlas Vector Search with a title/description regex fallback if the vector index is unavailable.
- A demo role switcher, workflow progress summary, semantic search presets, task modal, and activity panel.

## Technology and architecture

- **Frontend:** React, Vite, Axios, Lucide React.
- **Backend:** Node.js, Express, Mongoose, Transformers.js.
- **Database:** MongoDB Atlas (or local MongoDB for development).
- `frontend/src/api/taskApi.js` owns API calls and attaches the active user's `x-user-id`.
- `backend/server.js` loads dotenv, connects with `src/config/db.js`, applies the role guard to task routes, and mounts the API routers.
- `backend/src/controllers/taskController.js` contains task and activity operations; Mongoose schemas live in `backend/src/models/`.
- `backend/src/seed/seedData.js` idempotently seeds demo users and tasks.

## Setup and run

Use separate terminals from the repository root.

### Backend

```powershell
cd backend
npm install
```

Create `backend/.env` from `.env.example` only if you do not already have one. For Atlas, set `MONGODB_URI` to the connection string for your cluster. The server and seed script accept `MONGODB_URI` and pass it to the existing `config/db.js` connection helper.

```powershell
node src/seed/seedData.js
$env:PORT = "5000"
node server.js
```

The seed creates or updates four demo users (Admin, Manager, Developer, Viewer), eight tasks across all five stages, 384-value embeddings, initial task logs, and comments. Re-running it replaces only its eight `[Seed]` tasks and their activity. It verifies the `users`, `tasks`, `tasklogs`, and `comments` collections.

### Frontend

```powershell
cd frontend
npm install
npm run dev
```

`frontend/.env.example` sets `VITE_API_URL=http://localhost:5000/api`. The ignored `frontend/.env` is configured with the same local URL.

## API overview

Task reads and writes require a valid `x-user-id` header. The API resolves it to a user and exposes that document as `req.user`.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/users` | List users sorted by name |
| GET | `/api/tasks?status=&priority=` | List filtered tasks with assignee and creator |
| POST | `/api/tasks` | Create a task and `CREATED` log |
| POST | `/api/tasks/search` | Semantic task search |
| PATCH | `/api/tasks/:id/status` | Move to the next workflow stage |
| PATCH | `/api/tasks/:id/assign` | Assign a task (Admin/Manager) |
| GET | `/api/tasks/:id/activity` | Read comments and task logs chronologically |
| POST | `/api/tasks/:id/comments` | Add a comment |

## Atlas Vector Search index

Create a Search index on the `tasks` collection named `task_vector_index` with a Vector Search definition:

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

Atlas indexing is asynchronous; wait until the index is queryable before testing semantic matches. The API falls back to case-insensitive title/description matching if the vector index is missing or returns no matches.

## Screenshots

![Task board and progress summary](docs/screenshots/workflow-board.png)

![Role-based assignment denial](docs/screenshots/role-enforcement.png)

![Semantic search results](docs/screenshots/semantic-search.png)

![Task comments and chronological activity](docs/screenshots/task-activity.png)

## AI Development Experience (Code0)

### Activity 1: Backend seed and Atlas verification

* **AI-assisted implementation:** Added an idempotent seed script with four role examples, eight stage-distributed tasks, generated embeddings, logs, and comments.
* **Independently verified:** Ran the seed against Atlas and confirmed all four collections were present.
* **Final outcome:** Demo users and workflow data are available for local UI and API checks.

### Activity 2: Workflow API and permissions

* **AI-assisted implementation:** Connected the role guard to task routes and exercised task transitions, assignment, comments, and semantic search.
* **Independently verified:** Developer review completion and assignment returned 403; an invalid stage jump returned 400; Admin assignment and Manager forward transition succeeded.
* **Final outcome:** Task actions and activity are backed by MongoDB and attributed to the active user.

### Activity 3: React workflow UI

* **AI-assisted implementation:** Built the Vite UI, active-user switcher, progress summary, five-column board, task form, details/activity modal, and semantic search presets.
* **Independently verified:** Created a task in the UI, refreshed the page, and confirmed it remained visible.
* **Final outcome:** The UI reads and writes through the API client with the active user's ID header.

### Activity 4: Search and end-to-end checks

* **AI-assisted implementation:** Configured the `task_vector_index` Vector Search index and added project screenshots and setup documentation.
* **Independently verified:** Natural-language preset queries returned matches; the activity endpoint returned both comments and task logs in timestamp order.
* **Final outcome:** The local app, seeded Atlas data, and documented demo workflow are ready to run.

## Known limitations

- The role switcher sends `x-user-id` as a demo identity selector; it is **not authentication** and can be spoofed. Add real authentication before exposing the API publicly.
- The seed users have demo-only password hashes and no login flow is implemented.
- Semantic search requires a queryable Atlas Vector Search index. The fallback is literal regex matching, not semantic ranking.
- The embedding model may need to download on first use.
