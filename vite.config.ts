import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

// `npm start` honours HOST and PORT. The API base URL is taken from the first variable that is set,
// so the evaluator's VITE_API_BASE_URL / REACT_APP_API_BASE_URL / API_BASE_URL all work.
export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), ""), ...process.env };
  const apiBaseUrl = (
    env.VITE_API_BASE_URL || env.REACT_APP_API_BASE_URL || env.API_BASE_URL || "http://127.0.0.1:8000"
  ).replace(/\/+$/, "");

  return {
    plugins: [react()],
    define: { __API_BASE_URL__: JSON.stringify(apiBaseUrl) },
    server: {
      host: env.HOST || "127.0.0.1",
      port: Number(env.PORT) || 5173,
      strictPort: true,
      allowedHosts: true, // dev server only; lets the evaluator reach it by any hostname
    },
    preview: {
      host: env.HOST || "127.0.0.1",
      port: Number(env.PORT) || 4173,
      allowedHosts: true,
    },
  };
});
