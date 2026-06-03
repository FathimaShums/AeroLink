import React from 'react';
import { Navigate } from 'react-router-dom';

/**
 * ProtectedRoute — guards routes by auth and optionally by role.
 * Props:
 *   token       — JWT string; if absent, redirects to /login
 *   role        — current user's role string (e.g. 'passenger', 'staff', 'admin')
 *   requiredRole — a role string or array of role strings that are allowed.
 *                  If provided and role doesn't match, redirects to /flights.
 */
export default function ProtectedRoute({ token, role, requiredRole, children }) {
  if (!token) {
    return <Navigate to="/login" replace />;
  }

  if (requiredRole) {
    const allowed = Array.isArray(requiredRole) ? requiredRole : [requiredRole];
    if (!allowed.includes(role)) {
      return <Navigate to="/flights" replace />;
    }
  }

  return children;
}
