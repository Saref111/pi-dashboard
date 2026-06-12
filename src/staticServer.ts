import { createReadStream, statSync } from "fs";
import { extname, join, normalize, resolve } from "path";
import type { IncomingMessage, ServerResponse } from "http";

const MIME_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".ico": "image/x-icon",
  ".webp": "image/webp",
};

/**
 * Serves a static file from `rootDir` for the given request path.
 * Returns true if a file was found and served, false if the caller
 * should fall back to a 404.
 */
export function serveStatic(req: IncomingMessage, res: ServerResponse, rootDir: string): boolean {
  const urlPath = (req.url ?? "/").split("?")[0];
  const relativePath = urlPath === "/" ? "/index.html" : urlPath;

  const root = resolve(rootDir);
  const filePath = resolve(join(root, normalize(relativePath)));

  // Prevent path traversal outside the public directory.
  if (!filePath.startsWith(root)) {
    return false;
  }

  let stats;
  try {
    stats = statSync(filePath);
  } catch {
    return false;
  }

  if (!stats.isFile()) {
    return false;
  }

  const contentType = MIME_TYPES[extname(filePath)] ?? "application/octet-stream";

  res.writeHead(200, {
    "Content-Type": contentType,
    "Content-Length": stats.size,
  });
  createReadStream(filePath).pipe(res);

  return true;
}
