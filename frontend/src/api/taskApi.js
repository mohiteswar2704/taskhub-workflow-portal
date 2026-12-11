import axios from "axios";

const client = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/api",
  headers: { "Content-Type": "application/json" },
});

client.interceptors.request.use((config) => {
  const token = localStorage.getItem("taskhub.authToken");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

function getErrorMessage(error) {
  return error.response?.data?.message || error.message || "Request failed";
}

export const taskApi = {
  async getSetupStatus() {
    const { data } = await client.get("/auth/setup-status");
    return data;
  },
  async setupAdmin(credentials) {
    const { data } = await client.post("/auth/setup", credentials);
    return data;
  },
  async login(credentials) {
    const { data } = await client.post("/auth/login", credentials);
    return data;
  },
  async getCurrentUser() {
    const { data } = await client.get("/auth/me");
    return data;
  },
  async getUsers() {
    const { data } = await client.get("/users");
    return data;
  },
  async createUser(user) {
    const { data } = await client.post("/users", user);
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
  setToken(token) {
    localStorage.setItem("taskhub.authToken", token);
  },
  getToken() {
    return localStorage.getItem("taskhub.authToken");
  },
  clearToken() {
    localStorage.removeItem("taskhub.authToken");
  },
  getErrorMessage,
};
