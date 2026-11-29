import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./auth";
import Layout from "./components/Layout";
import DashboardPage from "./pages/DashboardPage";
import LoginPage from "./pages/LoginPage";
import MapPage from "./pages/MapPage";
import ShuttlePage from "./pages/ShuttlePage";
import UsersPage from "./pages/UsersPage";
import type { Role } from "./types";

function Protected({ roles, children }: { roles?: Role[]; children: JSX.Element }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (roles && (!user.role || !roles.includes(user.role))) {
    return (
      <section className="panel" role="alert">
        <h1>No access</h1>
        <p>Your role does not permit viewing this page.</p>
      </section>
    );
  }
  return children;
}

export default function App() {
  const { user, loading } = useAuth();
  if (loading) return <p className="center-note">Loading…</p>;

  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/" replace /> : <LoginPage />} />
      <Route element={user ? <Layout /> : <Navigate to="/login" replace />}>
        <Route path="/" element={<Protected><MapPage /></Protected>} />
        <Route path="/shuttle" element={<Protected><ShuttlePage /></Protected>} />
        <Route path="/dashboard" element={<Protected roles={["auditor", "admin"]}><DashboardPage /></Protected>} />
        <Route path="/users" element={<Protected roles={["admin"]}><UsersPage /></Protected>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
