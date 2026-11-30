import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import { isAdminRole } from "../utils/roles";

export function GuestGuard() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return <div>Loading...</div>;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (isAdminRole(user.role)) {
    return <Navigate to="/admin" replace />;
  }

  return <Outlet />;
}

export function AdminGuard() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return <div>Loading...</div>;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (!isAdminRole(user.role)) {
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
}
