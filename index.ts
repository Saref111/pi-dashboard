import { createServer } from "http";
import { fileURLToPath } from "url";
import { dirname, join } from "path";
import { parseNginxServices } from "./src/nginxParser.js";
import { serveStatic } from "./src/staticServer.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = join(__dirname, "public");

try {
  process.loadEnvFile(join(__dirname, ".env"));
} catch (err) {
  if ((err as NodeJS.ErrnoException).code !== "ENOENT") throw err;
}

const PORT = Number(process.env.PORT ?? 4000);
const EXTERNAL_IP = process.env.EXTERNAL_IP ?? "";
const NGINX_SITES_DIR = process.env.NGINX_SITES_DIR ?? "/etc/nginx/sites-enabled";
const DASHBOARD_SERVER_NAME = process.env.DASHBOARD_SERVER_NAME ?? "home.pi";
const HOST_NAME = process.env.HOST_NAME ?? "raspberrypi";

/** Parses "key=value,key2=value2" into a map. */
function parseMap(raw: string | undefined): Map<string, string> {
  const map = new Map<string, string>();
  for (const pair of (raw ?? "").split(",")) {
    const [key, value] = pair.split("=").map((s) => s.trim());
    if (key && value) map.set(key, value);
  }
  return map;
}

// LAN IP of another machine -> address reachable from outside (e.g. Tailscale IP).
const REMOTE_EXTERNAL_IPS = parseMap(process.env.REMOTE_EXTERNAL_IPS);
// LAN IP of another machine -> human-readable name shown on the card.
const REMOTE_HOST_NAMES = parseMap(process.env.REMOTE_HOST_NAMES);

const server = createServer((req, res) => {
  const urlPath = (req.url ?? "/").split("?")[0];

  if (req.method === "GET" && urlPath === "/api/services") {
    const services = parseNginxServices(NGINX_SITES_DIR, DASHBOARD_SERVER_NAME);

    const result = services.map((service) => {
      // Reachable via this machine's nginx on the same port -> use our IP;
      // otherwise go straight to the machine that runs the service.
      const externalHost = service.exposedOnPort
        ? EXTERNAL_IP
        : (REMOTE_EXTERNAL_IPS.get(service.upstreamHost) ?? service.upstreamHost);

      return {
        name: service.name,
        host: service.isLocal
          ? HOST_NAME
          : (REMOTE_HOST_NAMES.get(service.upstreamHost) ?? service.upstreamHost),
        isLocal: service.isLocal,
        localUrl: `http://${service.serverName}`,
        externalUrl: `http://${externalHost}:${service.port}`,
        port: service.port,
      };
    });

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
