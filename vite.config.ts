import {defineConfig, loadEnv} from "vite";
import type {Plugin} from "vite";
import react from "@vitejs/plugin-react";
import path from "path";
import { fileURLToPath, URL } from "url";
import vitePluginInjectDataLocator from "./plugins/vite-plugin-inject-data-locator";
import { getGitHubContributions } from "./api/github.js";

// Middleware de desarrollo: sirve /api/github en `npm run dev` sin exponer el token al navegador
const githubDevApi = (token?: string): Plugin => ({
  name: "github-dev-api",
  apply: "serve",
  configureServer(server) {
    server.middlewares.use("/api/github", async (req, res) => {
      const sendJson = (statusCode: number, payload: unknown) => {
        res.statusCode = statusCode;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify(payload));
      };

      if (req.method !== "POST") {
        sendJson(405, { error: "Método no permitido" });
        return;
      }

      if (!token) {
        sendJson(500, { error: "Token de GitHub no configurado en el servidor" });
        return;
      }

      try {
        let rawBody = "";
        for await (const chunk of req) {
          rawBody += chunk;
        }

        const { fromDate, toDate } = JSON.parse(rawBody || "{}");
        if (!fromDate || !toDate) {
          sendJson(400, { error: "Se requieren fromDate y toDate" });
          return;
        }

        const data = await getGitHubContributions(fromDate, toDate, token);
        sendJson(200, data);
      } catch (error) {
        sendJson(500, { error: "Error interno al consultar GitHub" });
      }
    });
  },
});

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");

  return {
    plugins: [react(), vitePluginInjectDataLocator(), githubDevApi(env.GITHUB_ACCESS_TOKEN)],
    resolve: {
      alias: {
        "@": fileURLToPath(new URL("./src", import.meta.url)),
      },
    },
  };
});
