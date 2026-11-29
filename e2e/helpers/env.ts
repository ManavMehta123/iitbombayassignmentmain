export type RoleName = "admin" | "auditor" | "technician";

export const API_BASE_URL = (process.env.API_BASE_URL || "http://127.0.0.1:8000").replace(/\/+$/, "");

const DEFAULT_USERNAMES: Record<RoleName, string> = {
  admin: "demo_admin",
  auditor: "demo_auditor",
  technician: "demo_technician",
};

/** Credentials come from the EVAL_* variables (never hard-coded). */
export function credentials(role: RoleName): { username: string; password: string } {
  const prefix = `EVAL_${role.toUpperCase()}`;
  const password = process.env[`${prefix}_PASSWORD`];
  if (!password) throw new Error(`Set ${prefix}_PASSWORD (and optionally ${prefix}_USERNAME) before running the tests.`);
  return { username: process.env[`${prefix}_USERNAME`] || DEFAULT_USERNAMES[role], password };
}
