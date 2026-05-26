import { useAuth } from '../context/AuthContext';
import { Navigate, Outlet, useLocation } from 'react-router-dom';

/**
 * RoleGuard – protects routes based on authentication and role.
 *
 * Props:
 *   requiredRole (string) – the role needed to access the wrapped routes.
 *   If omitted, only authentication is enforced.
 */
export default function RoleGuard({ requiredRole }) {
  const { user } = useAuth();
  const location = useLocation();
  const userRole = user?.role?.toLowerCase?.();

  // Not logged in → force to login page
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  // Role check (if a required role is supplied)
  if (requiredRole) {
    const allowedRoles = Array.isArray(requiredRole) ? requiredRole : [requiredRole];
    const normalizedAllowedRoles = allowedRoles.map((role) => role.toLowerCase());

    if (!normalizedAllowedRoles.includes(userRole)) {
      return <Navigate to="/403" replace />;
    }
  }

  // All good – render nested routes
  return <Outlet />;
}
