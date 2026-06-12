import { createServer } from "http";
import { fileURLToPath } from "url";
import { dirname, join } from "path";
import { parseNginxServices } from "./src/nginxParser.js";
import { serveStatic } from "./src/staticServer.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = join(__dirname, "public");

// Абсолютний шлях, бо pm2 не гарантує CWD = папка проєкту.
// Якщо .env відсутній — просто йдемо далі зі значеннями за замовчуванням.
try {
  process.loadEnvFile(join(__dirname, ".env"));
} catch (err) {
  if ((err as NodeJS.ErrnoException).code !== "ENOENT") throw err;
}

const PORT = Number(process.env.PORT ?? 4000);
const EXTERNAL_IP = process.env.EXTERNAL_IP ?? "";
const NGINX_SITES_DIR = process.env.NGINX_SITES_DIR ?? "/etc/nginx/sites-enabled";
const DASHBOARD_SERVER_NAME = process.env.DASHBOARD_SERVER_NAME ?? "home.pi";

const server = createServer((req, res) => {
  const urlPath = (req.url ?? "/").split("?")[0];

  if (req.method === "GET" && urlPath === "/api/services") {
    const services = parseNginxServices(NGINX_SITES_DIR, DASHBOARD_SERVER_NAME);

    const result = services.map((service) => ({
      name: service.name,
      localUrl: `http://${service.serverName}`,
      externalUrl: `http://${EXTERNAL_IP}:${service.port}`,
      port: service.port,
    }));

    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify(result));
    return;
  }

  if (req.method === "GET" && serveStatic(req, res, PUBLIC_DIR)) {
    return;
  }

  res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
  res.end("Not Found");
});

server.listen(PORT, () => {
  console.log(`pi-dashboard listening on http://localhost:${PORT}`);
});
