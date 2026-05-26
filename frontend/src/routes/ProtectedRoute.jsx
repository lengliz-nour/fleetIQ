import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

/**
 * ProtectedRoute – checks authentication only.
 * If a user is not logged in, redirects to /login.
 * When authenticated, renders child routes via <Outlet />.
 */
const ProtectedRoute = () => {
  const { user } = useAuth();
  const location = useLocation();

  if (!user) {
    // Not logged in → send to login page
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  // Authenticated – render nested routes
  return <Outlet />;
};

export default ProtectedRoute;
