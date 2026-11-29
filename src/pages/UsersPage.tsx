import { FormEvent, useCallback, useEffect, useState } from "react";
import { api, ApiError } from "../api";
import { ROLE_LABEL } from "../format";
import type { ManagedUser, Role } from "../types";

interface Notice {
  kind: "success" | "error";
  text: string;
}

const ASSIGNABLE: Role[] = ["technician", "auditor"];

export default function UsersPage() {
  const [users, setUsers] = useState<ManagedUser[] | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [form, setForm] = useState({ username: "", password: "", role: "technician" as Role });
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [resetFor, setResetFor] = useState<number | null>(null);
  const [newPassword, setNewPassword] = useState("");

  const load = useCallback(async () => {
    try {
      setUsers(await api<ManagedUser[]>("/api/users/"));
    } catch (e) {
      setNotice({ kind: "error", text: e instanceof ApiError ? e.message : "Could not load users." });
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  async function createUser(event: FormEvent) {
    event.preventDefault();
    setFormErrors({});
    setNotice(null);
    try {
      await api("/api/users/", { method: "POST", body: form });
      setNotice({ kind: "success", text: `User ${form.username} created.` });
      setForm({ username: "", password: "", role: "technician" });
      await load();
    } catch (e) {
      if (e instanceof ApiError) {
        const mapped: Record<string, string> = {};
        for (const [k, v] of Object.entries(e.errors)) mapped[k] = v.join(" ");
        if (!Object.keys(mapped).length) mapped.form = e.message;
        setFormErrors(mapped);
      } else {
        setFormErrors({ form: "Unexpected error." });
      }
    }
  }

  async function update(user: ManagedUser, body: Record<string, unknown>, success: string) {
    setNotice(null);
    try {
      await api(`/api/users/${user.id}/`, { method: "PATCH", body });
      setNotice({ kind: "success", text: success });
      await load();
      return true;
    } catch (e) {
      setNotice({ kind: "error", text: e instanceof ApiError ? (Object.values(e.errors).flat()[0] ?? e.message) : "Update failed." });
      return false;
    }
  }

  async function removeAccess(user: ManagedUser) {
    setNotice(null);
    try {
      await api(`/api/users/${user.id}/`, { method: "DELETE" });
      setNotice({ kind: "success", text: `Access removed for ${user.username}.` });
      await load();
    } catch (e) {
      setNotice({ kind: "error", text: e instanceof ApiError ? e.message : "Could not remove access." });
    }
  }

  async function resetPassword(user: ManagedUser, event: FormEvent) {
    event.preventDefault();
    if (await update(user, { password: newPassword }, `Password updated for ${user.username}.`)) {
      setResetFor(null);
      setNewPassword("");
    }
  }

  return (
    <>
      <div className="page-head"><h1>User administration</h1></div>
      {notice && (
        <p className={`notice notice-${notice.kind}`} role={notice.kind === "error" ? "alert" : "status"} data-testid="notice">
          {notice.text}
        </p>
      )}

      <section className="panel" aria-labelledby="create-title">
        <h2 id="create-title">Create user</h2>
        <form onSubmit={createUser} className="form-grid" noValidate>
          {formErrors.form && <p className="notice notice-error" role="alert">{formErrors.form}</p>}
          <label className="field">
            <span>Username</span>
            <input value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} autoComplete="off" />
            {formErrors.username && <span className="field-error">{formErrors.username}</span>}
          </label>
          <label className="field">
            <span>Password (12-128 characters, no spaces)</span>
            <input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} autoComplete="new-password" />
            {formErrors.password && <span className="field-error">{formErrors.password}</span>}
          </label>
          <label className="field">
            <span>Role</span>
            <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })}>
              {ASSIGNABLE.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
            </select>
            {formErrors.role && <span className="field-error">{formErrors.role}</span>}
          </label>
          <button type="submit" className="btn btn-primary">Create user</button>
        </form>
      </section>

      <section className="panel" aria-labelledby="users-title">
        <h2 id="users-title">Users</h2>
        {!users && <p className="center-note">Loading…</p>}
        {users && (
          <div className="table-scroll">
            <table className="table" data-testid="users-table">
              <thead><tr><th>Username</th><th>Role</th><th>Access</th><th>Actions</th></tr></thead>
              <tbody>
                {users.map((u) => {
                  const isAdmin = u.role === "admin";
                  return (
                    <tr key={u.id} data-testid={`user-row-${u.username}`}>
                      <td>{u.username}</td>
                      <td>
                        {isAdmin ? (
                          "Admin"
                        ) : (
                          <select
                            aria-label={`Role for ${u.username}`}
                            value={u.role ?? ""}
                            onChange={(e) => void update(u, { role: e.target.value }, `Role for ${u.username} changed to ${ROLE_LABEL[e.target.value]}.`)}
                          >
                            {ASSIGNABLE.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
                          </select>
                        )}
                      </td>
                      <td>{u.is_active ? "Active" : "Access removed"}</td>
                      <td>
                        {resetFor === u.id ? (
                          <form className="inline-form" onSubmit={(e) => void resetPassword(u, e)}>
                            <input
                              type="password"
                              aria-label={`New password for ${u.username}`}
                              value={newPassword}
                              onChange={(e) => setNewPassword(e.target.value)}
                              autoComplete="new-password"
                              autoFocus
                            />
                            <button type="submit" className="btn btn-primary">Save</button>
                            <button type="button" className="btn" onClick={() => { setResetFor(null); setNewPassword(""); }}>Cancel</button>
                          </form>
                        ) : (
                          <div className="btn-row">
                            <button type="button" className="btn" onClick={() => { setResetFor(u.id); setNewPassword(""); }}>Set password</button>
                            {!isAdmin && u.is_active && (
                              <button type="button" className="btn btn-danger" onClick={() => void removeAccess(u)}>Remove access</button>
                            )}
                            {!isAdmin && !u.is_active && (
                              <button type="button" className="btn" onClick={() => void update(u, { is_active: true }, `Access restored for ${u.username}.`)}>Restore access</button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
