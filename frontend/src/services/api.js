import axios from 'axios';
import { AUTH_TOKEN_KEY, AUTH_USER_KEY } from '../constants/storageKeys';

// Create an Axios instance with base URL from env and credentials enabled
// NOTE: Vite uses import.meta.env.VITE_* (not process.env.REACT_APP_*)
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  withCredentials: true,
});

// Guard flag to prevent infinite redirect loops
let isRedirecting = false;

// Request interceptor – attach JWT from localStorage if present
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem(AUTH_TOKEN_KEY);
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

const shouldRedirectOnAuthError = (config, status) => {
  if (!config) return false;

  if (config.suppressAuthRedirect) return false;

  const url = String(config.url || '');
  const isAuthEndpoint = url.startsWith('/auth/') || url.includes('/auth/');
  if (isAuthEndpoint) return false;

  if (status === 401) {
    const hasToken = Boolean(localStorage.getItem(AUTH_TOKEN_KEY));
    const hasAuthHeader = Boolean(config.headers?.Authorization || config.headers?.authorization);
    return hasToken || hasAuthHeader;
  }

  if (status === 403) {
    return Boolean(localStorage.getItem(AUTH_TOKEN_KEY));
  }

  return false;
};

// Response interceptor – global security handling
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;

    if (status === 401 && shouldRedirectOnAuthError(error.config, status) && !isRedirecting) {
      // Unauthorized – clear auth data and redirect to login
      isRedirecting = true;
      localStorage.removeItem(AUTH_TOKEN_KEY);
      localStorage.removeItem(AUTH_USER_KEY);
      window.location.href = '/login';
    }

    if (status === 403 && shouldRedirectOnAuthError(error.config, status) && !isRedirecting) {
      // Forbidden – redirect to forbidden page
      isRedirecting = true;
      window.location.href = '/403';
    }

    return Promise.reject(error);
  }
);

export default api;
