function resolveApiBase(rawUrl) {
  const trimmed = (rawUrl || "").trim().replace(/\/+$/, "");
  if (!trimmed) return "/api";
  return trimmed.endsWith("/api") ? trimmed : `${trimmed}/api`;
}

const API_BASE = resolveApiBase(import.meta.env.VITE_API_URL);
const TOKEN_KEY = "docchat_token";

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}

async function request(path, options = {}) {
  const headers = { ...options.headers };
  const token = getToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (options.body && !(options.body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
  }

  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  } catch {
    throw new Error(
      "Unable to connect to the backend server. Please ensure the backend API is running and try again."
    );
  }

  const text = await res.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    if (!res.ok) {
      throw new Error(text || `Request failed (${res.status})`);
    }
  }
  if (!res.ok) {
    let fallback = `Request failed (${res.status})`;
    if (res.status === 405 && !text) {
      fallback =
        "API returned 405 Method Not Allowed. If running on Vercel, set VITE_API_URL in your Vercel Environment Variables to your deployed backend URL (ending with /api) and redeploy.";
    } else if (res.status >= 500 && !text) {
      fallback =
        "Unable to connect to the backend server. Please ensure the backend API is running and try again.";
    }
    throw new Error(data.error || text || fallback);
  }
  return data;
}

export async function register(name, email, password) {
  return request("/auth/register", {
    method: "POST",
    body: JSON.stringify({ name, email, password }),
  });
}

export async function login(email, password) {
  return request("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

export async function fetchMe() {
  return request("/auth/me");
}

export async function fetchChatHistory(documentId) {
  return request(`/auth/chat-history?documentId=${encodeURIComponent(documentId)}`);
}

export async function fetchDocuments() {
  return request("/documents");
}

export async function uploadDocument(file) {
  const formData = new FormData();
  formData.append("file", file);
  return request("/documents/upload", { method: "POST", body: formData });
}

export async function deleteDocument(id) {
  return request(`/documents/${id}`, { method: "DELETE" });
}

export async function askQuestion(question, documentId, history) {
  return request("/chat", {
    method: "POST",
    body: JSON.stringify({ question, documentId, history }),
  });
}
