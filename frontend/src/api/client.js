import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:4000/api',
  headers: { 'Content-Type': 'application/json' },
});

/** Read token from either storage (localStorage = remember me, sessionStorage = session only) */
function getToken() {
  return localStorage.getItem('workflow_token') || sessionStorage.getItem('workflow_token');
}

/* Attach JWT token automatically */
api.interceptors.request.use(
  (config) => {
    const token = getToken();
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
  },
  (error) => Promise.reject(error)
);

/* Handle expired / unauthorized tokens — clear both storages */
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('workflow_token');
      sessionStorage.removeItem('workflow_token');
    }
    return Promise.reject(error);
  }
);

export default api;
