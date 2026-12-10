# TaskHub AI Development Notes

### Activity 1: Backend seed and Atlas verification
* **AI-assisted implementation:** Added an idempotent seed script with four role examples, eight stage-distributed tasks, generated embeddings, logs, and comments.
* **Independently verified:** Ran `node src/seed/seedData.js` in `backend/`; it reported four users and eight tasks/logs/comments and verified the `users`, `tasks`, `tasklogs`, and `comments` collections.
* **Final outcome:** Seed data was available from `GET /api/users` and `GET /api/tasks`.

### Activity 2: Workflow API and permissions
* **AI-assisted implementation:** Mounted the existing role guard on task routes and connected the controller to Mongoose models and the embedding service.
* **Independently verified:** Developer `Review -> Done` and Developer assignment returned 403; an invalid jump returned 400; Admin assignment and Manager forward transition returned success. Comments and the combined activity endpoint were also exercised.
* **Final outcome:** The task workflow is role-aware and writes actor-attributed logs.

### Activity 3: React frontend
* **AI-assisted implementation:** Scaffolded Vite React and added the Axios API client, role selector, summary bar, semantic query chips, five-stage board, create-task modal, and task details/activity UI.
* **Independently verified:** Frontend lint/build passed. Created a task in the browser, refreshed, and confirmed the task persisted.
* **Final outcome:** The frontend communicates with the API using `x-user-id` for the active demo user.

### Activity 4: Semantic search and documentation
* **AI-assisted implementation:** Created the Atlas `task_vector_index`, added screenshots, and documented setup, workflow rules, and the index definition.
* **Independently verified:** Atlas reported the index queryable; both natural-language search presets returned task results. Screenshots were captured for the board, role denial, search results, and activity timeline.
* **Final outcome:** The seeded end-to-end workflow and its setup are documented. The demo header-based identity is not production authentication.
