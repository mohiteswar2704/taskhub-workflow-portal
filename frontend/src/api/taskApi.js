import axios from "axios";

const client = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/api",
  headers: { "Content-Type": "application/json" },
});

client.interceptors.request.use((config) => {
  const activeUserId = localStorage.getItem("taskhub.activeUserId");
  if (activeUserId) {
    config.headers["x-user-id"] = activeUserId;
  }
  return config;
});

function getErrorMessage(error) {
  return error.response?.data?.message || error.message || "Request failed";
}

export const taskApi = {
  async getUsers() {
    const { data } = await client.get("/users");
    return data;
  },
  async getTasks(params = {}) {
    const { data } = await client.get("/tasks", { params });
    return data;
  },
  async createTask(task) {
    const { data } = await client.post("/tasks", task);
    return data;
  },
  async changeStatus(taskId, status) {
    const { data } = await client.patch(`/tasks/${taskId}/status`, { status });
    return data;
  },
  async assignTask(taskId, assigneeId) {
    const { data } = await client.patch(`/tasks/${taskId}/assign`, { assigneeId });
    return data;
  },
  async getActivity(taskId) {
    const { data } = await client.get(`/tasks/${taskId}/activity`);
    return data;
  },
  async addComment(taskId, content) {
    const { data } = await client.post(`/tasks/${taskId}/comments`, { content });
    return data;
  },
  async searchTasks(query) {
    const { data } = await client.post("/tasks/search", { query });
    return data;
  },
  setActiveUserId(userId) {
    if (userId) {
      localStorage.setItem("taskhub.activeUserId", userId);
    } else {
      localStorage.removeItem("taskhub.activeUserId");
    }
  },
  getErrorMessage,
};
