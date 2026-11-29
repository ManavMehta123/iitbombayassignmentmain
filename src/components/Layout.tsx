import { NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../auth";
import { ROLE_LABEL } from "../format";

export default function Layout() {
  const { user, logout } = useAuth();
  if (!user) return null;
  const role = user.role;
  return (
    <>
      <header className="topbar">
        <div className="topbar-row">
          <span className="brand">Warehouse</span>
          <div className="who">
            <span data-testid="current-user">
              {user.username} <span className="role-tag">{role ? ROLE_LABEL[role] : "No role"}</span>
            </span>
            <button type="button" className="btn btn-quiet" onClick={() => void logout()}>
              Log out
            </button>
          </div>
        </div>
        <nav aria-label="Main" className="nav">
          <NavLink to="/" end>Map</NavLink>
          <NavLink to="/shuttle">Shuttle</NavLink>
          {(role === "auditor" || role === "admin") && <NavLink to="/dashboard">Dashboard</NavLink>}
          {role === "admin" && <NavLink to="/users">Users</NavLink>}
        </nav>
      </header>
      <main className="page">
        <Outlet />
      </main>
    </>
  );
}
