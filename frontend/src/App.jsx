import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  ArrowRight,
  CalendarDays,
  Check,
  ChevronDown,
  Circle,
  CircleCheck,
  CircleDashed,
  Clock3,
  Command,
  MessageCircle,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { taskApi } from "./api/taskApi";
import "./App.css";

const columns = [
  { name: "Backlog", icon: CircleDashed, tint: "slate" },
  { name: "Todo", icon: Circle, tint: "blue" },
  { name: "In Progress", icon: Clock3, tint: "amber" },
  { name: "Review", icon: ShieldCheck, tint: "violet" },
  { name: "Done", icon: CircleCheck, tint: "green" },
];

const priorities = ["Low", "Medium", "High", "Critical"];
const queryPresets = [
  "Pending high priority tasks",
  "Tasks related to UI development",
];

function initials(name = "") {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
}

function formatDate(value) {
  if (!value) return "No due date";
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
  }).format(new Date(value));
}

function messageFrom(error) {
  return taskApi.getErrorMessage(error);
}

function App() {
  const [users, setUsers] = useState([]);
  const [activeUser, setActiveUser] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const [searchResults, setSearchResults] = useState(null);
  const [searching, setSearching] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState(null);
  const [activity, setActivity] = useState([]);
  const [comment, setComment] = useState("");
  const [assigneeId, setAssigneeId] = useState("");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({
    title: "",
    description: "",
    priority: "Medium",
  });

  const selectedTask = tasks.find((task) => task._id === selectedTaskId);
  const taskCounts = useMemo(
    () =>
      Object.fromEntries(
        columns.map(({ name }) => [
          name,
          tasks.filter((task) => task.status === name).length,
        ]),
      ),
    [tasks],
  );
  const completion = tasks.length
    ? Math.round(((taskCounts.Done || 0) / tasks.length) * 100)
    : 0;

  async function refreshTasks() {
    const result = await taskApi.getTasks();
    setTasks(result);
  }

  useEffect(() => {
    let active = true;

    async function loadWorkspace() {
      try {
        const people = await taskApi.getUsers();
        if (!active) return;
        setUsers(people);

        const savedId = localStorage.getItem("taskhub.activeUserId");
        const current =
          people.find((person) => person._id === savedId) ||
          people.find((person) => person.role === "Admin") ||
          people[0];

        if (!current) {
          setNotice("No users found. Seed the database to get started.");
          return;
        }

        taskApi.setActiveUserId(current._id);
        setActiveUser(current);
        const existingTasks = await taskApi.getTasks();
        if (active) setTasks(existingTasks);
      } catch (error) {
        if (active) setNotice(messageFrom(error));
      } finally {
        if (active) setLoading(false);
      }
    }

    loadWorkspace();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedTaskId) {
      return;
    }

    let active = true;
    taskApi
      .getActivity(selectedTaskId)
      .then((entries) => {
        if (active) setActivity(entries);
      })
      .catch((error) => {
        if (active) setNotice(messageFrom(error));
      });

    return () => {
      active = false;
    };
  }, [selectedTaskId, tasks]);

  function showNotice(message) {
    setNotice(message);
    window.clearTimeout(showNotice.timeout);
    showNotice.timeout = window.setTimeout(() => setNotice(""), 4200);
  }

  function openTask(taskId) {
    setActivity([]);
    const task = tasks.find((item) => item._id === taskId);
    setAssigneeId(task?.assigneeId?._id || "");
    setSelectedTaskId(taskId);
  }

  async function changeActiveUser(event) {
    const user = users.find((person) => person._id === event.target.value);
    if (!user) return;

    taskApi.setActiveUserId(user._id);
    setActiveUser(user);
    setNotice("");
    try {
      await refreshTasks();
      setSelectedTaskId(null);
      setActivity([]);
    } catch (error) {
      showNotice(messageFrom(error));
    }
  }

  async function moveTask(task) {
    const index = columns.findIndex((column) => column.name === task.status);
    const nextStatus = columns[index + 1]?.name;
    if (!nextStatus) return;

    try {
      await taskApi.changeStatus(task._id, nextStatus);
      await refreshTasks();
      showNotice(`Moved to ${nextStatus}`);
    } catch (error) {
      showNotice(messageFrom(error));
    }
  }

  async function submitTask(event) {
    event.preventDefault();
    if (!form.title.trim()) return;

    setCreating(true);
    try {
      await taskApi.createTask({
        title: form.title.trim(),
        description: form.description.trim(),
        priority: form.priority,
      });
      setForm({ title: "", description: "", priority: "Medium" });
      setIsCreateOpen(false);
      await refreshTasks();
      showNotice("Task created");
    } catch (error) {
      showNotice(messageFrom(error));
    } finally {
      setCreating(false);
    }
  }

  async function runSearch(searchQuery = query) {
    if (!searchQuery.trim()) {
      setSearchResults(null);
      return;
    }

    setQuery(searchQuery);
    setSearching(true);
    try {
      const results = await taskApi.searchTasks(searchQuery.trim());
      setSearchResults(results);
    } catch (error) {
      showNotice(messageFrom(error));
    } finally {
      setSearching(false);
    }
  }

  async function submitComment(event) {
    event.preventDefault();
    if (!comment.trim() || !selectedTaskId) return;

    try {
      await taskApi.addComment(selectedTaskId, comment.trim());
      setComment("");
      setActivity(await taskApi.getActivity(selectedTaskId));
      showNotice("Comment added");
    } catch (error) {
      showNotice(messageFrom(error));
    }
  }

  async function saveAssignee(event) {
    event.preventDefault();
    if (!selectedTaskId || !assigneeId) return;

    try {
      await taskApi.assignTask(selectedTaskId, assigneeId);
      await refreshTasks();
      setActivity(await taskApi.getActivity(selectedTaskId));
      showNotice("Assignee updated");
    } catch (error) {
      showNotice(messageFrom(error));
    }
  }

  const displayedTasks = searchResults === null ? tasks : searchResults;

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="TaskHub home">
          <span className="brand-mark"><Command size={17} strokeWidth={2.6} /></span>
          <span>task<span>hub</span></span>
        </a>
        <div className="workspace-label">
          <span className="workspace-dot" />
          Product team <span className="slash">/</span> Workflow
        </div>
        <div className="topbar-actions">
          <label className="role-select-wrap">
            <span className="role-caption">Working as</span>
            <select
              aria-label="Switch active role"
              value={activeUser?._id || ""}
              onChange={changeActiveUser}
              disabled={!users.length}
            >
              {users.map((user) => (
                <option key={user._id} value={user._id}>
                  {user.name} · {user.role}
                </option>
              ))}
            </select>
            <ChevronDown className="select-chevron" size={14} />
          </label>
          <div className="user-avatar" title={activeUser?.name || "Active user"}>
            {initials(activeUser?.name)}
          </div>
        </div>
      </header>

      <main className="page-content">
        <section className="welcome-row">
          <div>
            <div className="eyebrow"><span className="eyebrow-line" /> TEAM WORKSPACE</div>
            <h1>Good work, together.</h1>
            <p className="welcome-copy">
              A clear view of what&apos;s moving, what&apos;s next, and what needs you.
            </p>
          </div>
          <button className="primary-button" onClick={() => setIsCreateOpen(true)}>
            <Plus size={17} /> Create task
          </button>
        </section>

        <section className="overview-card" aria-label="Workflow progress summary">
          <div className="overview-intro">
            <div className="overview-icon"><Activity size={18} /></div>
            <div>
              <span className="small-label">WORKFLOW OVERVIEW</span>
              <h2>{tasks.length} <span>active tasks</span></h2>
            </div>
          </div>
          <div className="progress-area">
            <div className="progress-heading">
              <span>Completion</span>
              <strong>{completion}%</strong>
            </div>
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${completion}%` }} />
            </div>
          </div>
          <div className="stage-counts">
            {columns.map(({ name, tint }) => (
              <div className="stage-count" key={name}>
                <span className={`stage-dot ${tint}`} />
                <span>{name}</span>
                <strong>{taskCounts[name] || 0}</strong>
              </div>
            ))}
          </div>
        </section>

        <section className="search-panel" aria-label="Semantic task search">
          <div className="search-head">
            <div className="search-title">
              <span className="sparkle-icon"><Sparkles size={16} /></span>
              <div>
                <h2>Find work by meaning</h2>
                <p>Search tasks with natural language, not just keywords.</p>
              </div>
            </div>
            <span className="semantic-badge">SEMANTIC SEARCH</span>
          </div>
          <form
            className="search-form"
            onSubmit={(event) => {
              event.preventDefault();
              runSearch();
            }}
          >
            <Search size={18} />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Try “what still needs design review?”"
              aria-label="Search tasks"
            />
            {query && (
              <button
                type="button"
                className="clear-search"
                aria-label="Clear search"
                onClick={() => {
                  setQuery("");
                  setSearchResults(null);
                }}
              >
                <X size={15} />
              </button>
            )}
            <button type="submit" className="search-button" disabled={searching}>
              {searching ? "Searching…" : "Search"}
            </button>
          </form>
          <div className="query-chips">
            <span>Try</span>
            {queryPresets.map((preset) => (
              <button type="button" key={preset} onClick={() => runSearch(preset)}>
                {preset}
              </button>
            ))}
          </div>
        </section>

        {searchResults !== null && (
          <section className="search-results">
            <div className="results-heading">
              <div>
                <span className="small-label">SEARCH RESULTS</span>
                <h2>{searchResults.length} matches for “{query}”</h2>
              </div>
              <button className="text-button" onClick={() => setSearchResults(null)}>
                Back to board
              </button>
            </div>
            {searchResults.length ? (
              <div className="result-list">
                {searchResults.map((task) => (
                  <TaskCard
                    key={task._id}
                    task={task}
                    onOpen={() => openTask(task._id)}
                    onMove={moveTask}
                  />
                ))}
              </div>
            ) : (
              <p className="empty-search">No matching tasks yet. Try another phrase.</p>
            )}
          </section>
        )}

        <section className="board-section">
          <div className="board-heading">
            <div>
              <div className="eyebrow"><span className="eyebrow-line" /> YOUR BOARD</div>
              <h2>Task workflow</h2>
            </div>
            <div className="board-meta">
              <span className="people-stack">
                {users.slice(0, 4).map((user, index) => (
                  <span className={`mini-avatar avatar-${index}`} key={user._id}>
                    {initials(user.name)}
                  </span>
                ))}
              </span>
              <span>{users.length} teammates</span>
              <span className="meta-divider" />
              <span className="board-total">{tasks.length} tasks</span>
            </div>
          </div>

          {loading ? (
            <div className="board-loading">Loading your workspace…</div>
          ) : notice && !tasks.length ? (
            <div className="board-loading error-state">{notice}</div>
          ) : (
            <div className="kanban-board">
              {columns.map((column) => {
                const Icon = column.icon;
                const columnTasks = displayedTasks.filter(
                  (task) => task.status === column.name,
                );
                return (
                  <section className="kanban-column" key={column.name}>
                    <div className="column-heading">
                      <div className="column-title">
                        <Icon className={`column-icon ${column.tint}`} size={17} />
                        <h3>{column.name}</h3>
                        <span className="column-count">{columnTasks.length}</span>
                      </div>
                      {column.name === "Backlog" && (
                        <button
                          className="icon-button"
                          aria-label="Create task"
                          onClick={() => setIsCreateOpen(true)}
                        >
                          <Plus size={16} />
                        </button>
                      )}
                    </div>
                    <div className="column-cards">
                      {columnTasks.map((task) => (
                        <TaskCard
                          key={task._id}
                          task={task}
                          onOpen={() => openTask(task._id)}
                          onMove={moveTask}
                        />
                      ))}
                      {!columnTasks.length && (
                        <div className="column-empty">Nothing here yet</div>
                      )}
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {notice && tasks.length > 0 && (
        <div className="toast" role="status">{notice}</div>
      )}

      {isCreateOpen && (
        <Modal title="Create a task" onClose={() => setIsCreateOpen(false)}>
          <form className="modal-form" onSubmit={submitTask}>
            <label>
              Task title
              <input
                autoFocus
                value={form.title}
                onChange={(event) => setForm({ ...form, title: event.target.value })}
                placeholder="What needs to get done?"
                required
              />
            </label>
            <label>
              Description
              <textarea
                value={form.description}
                onChange={(event) =>
                  setForm({ ...form, description: event.target.value })
                }
                placeholder="Add context for your team…"
                rows={4}
              />
            </label>
            <label>
              Priority
              <select
                value={form.priority}
                onChange={(event) => setForm({ ...form, priority: event.target.value })}
              >
                {priorities.map((priority) => (
                  <option key={priority}>{priority}</option>
                ))}
              </select>
            </label>
            <div className="modal-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={() => setIsCreateOpen(false)}
              >
                Cancel
              </button>
              <button className="primary-button" type="submit" disabled={creating}>
                <Plus size={16} /> {creating ? "Creating…" : "Create task"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {selectedTask && (
        <Modal
          title="Task details"
          onClose={() => setSelectedTaskId(null)}
          wide
        >
          <div className="task-detail">
            <div className="detail-main">
              <div className="detail-status">
                <span className={`priority-dot ${selectedTask.priority?.toLowerCase()}`} />
                {selectedTask.priority} priority
                <span className="detail-divider" />
                {selectedTask.status}
              </div>
              <h2>{selectedTask.title}</h2>
              <p className="detail-description">
                {selectedTask.description || "No description provided."}
              </p>

              <div className="detail-section">
                <h3><MessageCircle size={16} /> Comments</h3>
                <form className="comment-form" onSubmit={submitComment}>
                  <div className="comment-avatar">{initials(activeUser?.name)}</div>
                  <input
                    value={comment}
                    onChange={(event) => setComment(event.target.value)}
                    placeholder="Write a comment…"
                    aria-label="Write a comment"
                  />
                  <button type="submit" disabled={!comment.trim()} aria-label="Post comment">
                    <ArrowRight size={17} />
                  </button>
                </form>
              </div>

              <div className="detail-section activity-section">
                <h3><Activity size={16} /> Activity <span>{activity.length}</span></h3>
                <div className="activity-list">
                  {activity.length ? activity.map((entry) => (
                    <ActivityItem key={`${entry.type}-${entry._id}`} entry={entry} />
                  )) : (
                    <p className="activity-empty">No activity recorded yet.</p>
                  )}
                </div>
              </div>
            </div>
            <aside className="detail-sidebar">
              <div className="sidebar-field">
                <span className="small-label">STATUS</span>
                <div className="sidebar-value">
                  <span className="stage-dot blue" /> {selectedTask.status}
                </div>
              </div>
              <div className="sidebar-field">
                <span className="small-label">ASSIGNEE</span>
                <form className="assignee-form" onSubmit={saveAssignee}>
                  <select
                    value={assigneeId}
                    onChange={(event) => setAssigneeId(event.target.value)}
                    aria-label="Select assignee"
                  >
                    <option value="">Unassigned</option>
                    {users.map((user) => (
                      <option key={user._id} value={user._id}>
                        {user.name} · {user.role}
                      </option>
                    ))}
                  </select>
                  <button type="submit" disabled={!assigneeId} aria-label="Save assignee">
                    <Check size={15} />
                  </button>
                </form>
              </div>
              <div className="sidebar-field">
                <span className="small-label">CREATED BY</span>
                <div className="person-inline">
                  <span className="mini-avatar avatar-0">
                    {initials(selectedTask.createdBy?.name)}
                  </span>
                  {selectedTask.createdBy?.name || "Unknown"}
                </div>
              </div>
              <div className="sidebar-field">
                <span className="small-label">DUE DATE</span>
                <div className="person-inline"><CalendarDays size={15} /> {formatDate(selectedTask.dueDate)}</div>
              </div>
              <div className="sidebar-hint">
                <ShieldCheck size={16} />
                <span>
                  Admins and Managers can assign work. Only they can complete tasks in Review.
                </span>
              </div>
            </aside>
          </div>
        </Modal>
      )}
    </div>
  );
}

function TaskCard({ task, onOpen, onMove }) {
  const assignee = task.assigneeId && typeof task.assigneeId === "object"
    ? task.assigneeId
    : null;

  return (
    <article className="task-card">
      <button className="task-open" onClick={onOpen} aria-label={`Open ${task.title}`}>
        <div className="task-card-top">
          <span className={`priority-pill ${task.priority?.toLowerCase()}`}>
            <span className="priority-dot" /> {task.priority}
          </span>
          <span className="task-id">#{task._id?.slice(-5).toUpperCase()}</span>
        </div>
        <h4>{task.title}</h4>
        {task.description && <p className="task-description">{task.description}</p>}
      </button>
      <div className="task-card-bottom">
        <div className="task-assignee">
          {assignee ? (
            <>
              <span className="mini-avatar avatar-1">{initials(assignee.name)}</span>
              <span>{assignee.name.split(" ")[0]}</span>
            </>
          ) : (
            <><span className="unassigned-avatar">?</span><span>Unassigned</span></>
          )}
        </div>
        <span className="due-date"><CalendarDays size={13} /> {formatDate(task.dueDate)}</span>
      </div>
      {task.status !== "Done" && (
        <button
          className="advance-button"
          onClick={() => onMove(task)}
          aria-label={`Move ${task.title} to next status`}
        >
          Move forward <ArrowRight size={13} />
        </button>
      )}
    </article>
  );
}

function ActivityItem({ entry }) {
  const isComment = entry.type === "Comment";
  const actionText = {
    CREATED: "created this task",
    STATUS_CHANGED: `moved ${entry.fromValue || "task"} to ${entry.toValue}`,
    ASSIGNED: "changed the assignee",
  };
  const person = isComment ? entry.authorId : entry.actorId;

  return (
    <div className="activity-item">
      <span className={`activity-marker ${isComment ? "comment-marker" : ""}`}>
        {isComment ? <MessageCircle size={13} /> : <Activity size={13} />}
      </span>
      <div className="activity-content">
        <div className="activity-line">
          <strong>{person?.name || "Team member"}</strong>
          <span>{isComment ? "commented" : actionText[entry.action] || entry.action}</span>
        </div>
        {isComment && <p className="activity-comment">{entry.content}</p>}
        {!isComment && entry.action === "STATUS_CHANGED" && (
          <p className="activity-change">{entry.fromValue} <ArrowRight size={12} /> {entry.toValue}</p>
        )}
        {!isComment && entry.action === "ASSIGNED" && entry.toValue && (
          <p className="activity-change">Assignee updated</p>
        )}
        <time>{entry.createdAt ? formatDateTime(entry.createdAt) : "Just now"}</time>
      </div>
    </div>
  );
}

function formatDateTime(value) {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

function Modal({ title, onClose, wide = false, children }) {
  useEffect(() => {
    function onKeyDown(event) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div className="modal-backdrop" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section
        className={`modal-card ${wide ? "modal-wide" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="modal-header">
          <span>{title}</span>
          <button className="icon-button" onClick={onClose} aria-label="Close dialog">
            <X size={18} />
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}

export default App;
