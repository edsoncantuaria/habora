import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "e2e",
  timeout: 120000,
  workers: 1,
  use: { baseURL: "http://127.0.0.1:4184" },
  webServer: {
    command:
      "npm run build && rm -f /tmp/habora-e2e.db /tmp/habora-e2e.db-wal /tmp/habora-e2e.db-shm && PORT=4184 APP_URL=http://127.0.0.1:4184 HABORA_DB=/tmp/habora-e2e.db PIX_KEY=condominio@exemplo.com.br node dist/main.js",
    url: "http://127.0.0.1:4184/api/health",
    reuseExistingServer: false,
    timeout: 180000,
  },
});
