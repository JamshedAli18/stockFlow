import { Navigate } from "react-router-dom";
import { useAuth } from "../AuthContext";

// Blocks a page if the user is not logged in, or doesn't have the required role
export default function ProtectedRoute({ roles, children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;
  return children;
}
