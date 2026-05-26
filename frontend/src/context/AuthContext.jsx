import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { AUTH_TOKEN_KEY, AUTH_USER_KEY } from '../constants/storageKeys';

// -------------------------------------------------------------------
// AuthContext – single source of truth for authentication state
// -------------------------------------------------------------------
const AuthContext = createContext();
export const useAuth = () => useContext(AuthContext);

const safeParseJSON = (value) => {
  try {
    return value ? JSON.parse(value) : null;
  } catch {
    return null;
  }
};

const normalizeUser = (data) => data?.user || data?.data || data || null;

export const AuthProvider = ({ children }) => {
  const navigate = useNavigate();

  // Hydration from localStorage – runs only once on app start
  const [user, setUser] = useState(() => safeParseJSON(localStorage.getItem(AUTH_USER_KEY)));
  const [token, setToken] = useState(localStorage.getItem(AUTH_TOKEN_KEY));

  useEffect(() => {
    const syncAuthFromStorage = () => {
      const storedToken = localStorage.getItem(AUTH_TOKEN_KEY);
      const storedUser = safeParseJSON(localStorage.getItem(AUTH_USER_KEY));

      if (!storedToken || !storedUser) {
        setToken(null);
        setUser(null);
        return;
      }

      setToken(storedToken);
      setUser(storedUser);
    };

    window.addEventListener('pageshow', syncAuthFromStorage);
    return () => {
      window.removeEventListener('pageshow', syncAuthFromStorage);
    };
  }, []);

  const persistAuth = useCallback((authData) => {
    const nextUser = normalizeUser(authData);
    if (authData?.token) {
      localStorage.setItem(AUTH_TOKEN_KEY, authData.token);
      setToken(authData.token);
    }
    if (nextUser) {
      localStorage.setItem(AUTH_USER_KEY, JSON.stringify(nextUser));
      setUser(nextUser);
    }
    return authData;
  }, []);

  // login – obtains JWT + user from backend, stores them in LS & state
  const login = async ({ email, password }) => {
    const { data } = await api.post('/auth/login', { email, password });
    return persistAuth(data);
  };

  // register – creates a client account and persists auth state
  const register = async (userData) => {
    const { data } = await api.post('/auth/register', userData);
    return persistAuth(data);
  };

  // ---------------------------------------------------------------
  // logout – clears only authentication data, redirects to /login
  // ---------------------------------------------------------------
  const logout = useCallback(() => {
    localStorage.removeItem(AUTH_TOKEN_KEY);
    localStorage.removeItem(AUTH_USER_KEY);
    setToken(null);
    setUser(null);
    // Redirection uniquement sur l’onglet courant (safe pour multi-tabs)
    window.location.assign('/login');
  }, []);


  const updateUser = useCallback((nextUser) => {
    setUser(nextUser);
    if (nextUser) {
      localStorage.setItem(AUTH_USER_KEY, JSON.stringify(nextUser));
    } else {
      localStorage.removeItem(AUTH_USER_KEY);
    }
  }, []);

  const refreshUser = useCallback(async () => {
    const { data } = await api.get('/auth/profile', { suppressAuthRedirect: true });
    const nextUser = normalizeUser(data);
    if (nextUser) updateUser(nextUser);
    return nextUser;
  }, [updateUser]);

  const role = user?.role?.toLowerCase?.();
  const isAdmin = role === 'admin' || role === 'superadmin';

  return (
    <AuthContext.Provider value={{ user, token, login, register, logout, setUser: updateUser, setToken, updateUser, refreshUser, isAdmin }}>
      {children}
    </AuthContext.Provider>
  );
};
