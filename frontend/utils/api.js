/**
 * api.js - Axios API client for VisionForge AI frontend
 * Automatically attaches JWT token from localStorage to all requests.
 */
import axios from 'axios';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

const api = axios.create({
  baseURL: API_URL,
  timeout: 30000,
});

// ─── REQUEST INTERCEPTOR: Attach Authorization header ─────────────────────
api.interceptors.request.use(
  (config) => {
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('ba_token');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// ─── RESPONSE INTERCEPTOR: Handle 401 (redirect to login) ─────────────────
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && typeof window !== 'undefined') {
      localStorage.removeItem('ba_token');
      localStorage.removeItem('ba_user');
      window.location.href = '/';
    }
    return Promise.reject(error);
  }
);

export default api;

// ─── AUTH HELPERS ─────────────────────────────────────────────────────────
export function saveAuth(data) {
  localStorage.setItem('ba_token', data.access_token);
  localStorage.setItem('ba_user', JSON.stringify({ username: data.username, role: data.role }));
}

export function getUser() {
  if (typeof window === 'undefined') return null;
  try {
    return JSON.parse(localStorage.getItem('ba_user') || 'null');
  } catch { return null; }
}

export function logout() {
  localStorage.removeItem('ba_token');
  localStorage.removeItem('ba_user');
}

export function isLoggedIn() {
  return typeof window !== 'undefined' && !!localStorage.getItem('ba_token');
}
