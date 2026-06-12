import { readdirSync, readFileSync, statSync } from "fs";
import { join } from "path";

export interface NginxService {
  name: string;
  serverName: string;
  port: number;
}

/**
 * Splits a config file's contents into top-level `server { ... }` blocks,
 * matching braces so nested location blocks don't confuse the split.
 */
function extractServerBlocks(content: string): string[] {
  const blocks: string[] = [];
  const serverRegex = /server\s*\{/g;
  let match: RegExpExecArray | null;

  while ((match = serverRegex.exec(content)) !== null) {
    let depth = 1;
    let i = match.index + match[0].length;
    const start = i;

    while (i < content.length && depth > 0) {
      if (content[i] === "{") depth++;
      else if (content[i] === "}") depth--;
      i++;
    }

    blocks.push(content.slice(start, i - 1));
  }

  return blocks;
}

function extractServerName(block: string): string | null {
  const match = block.match(/server_name\s+([^;]+);/);
  if (!match) return null;

  const names = match[1].trim().split(/\s+/);
  const name = names.find((n) => n !== "_");
  return name ?? null;
}

function extractProxyPort(block: string): number | null {
  const match = block.match(/proxy_pass\s+https?:\/\/(?:localhost|127\.0\.0\.1):(\d+)/);
  if (!match) return null;
  return Number(match[1]);
}

/**
 * Reads server_name -> port mappings from every config file in the nginx
 * sites-enabled directory. Files are re-read on every call (no caching),
 * since the configs are small and rarely change.
 */
export function parseNginxServices(sitesDir: string, excludeServerName: string): NginxService[] {
  const services: NginxService[] = [];

  let entries: string[];
  try {
    entries = readdirSync(sitesDir);
  } catch {
    return services;
  }

  for (const entry of entries) {
    const fullPath = join(sitesDir, entry);
    if (!statSync(fullPath).isFile()) continue;

    let content: string;
    try {
      content = readFileSync(fullPath, "utf-8");
    } catch {
      continue;
    }

    for (const block of extractServerBlocks(content)) {
      const serverName = extractServerName(block);
      const port = extractProxyPort(block);

      if (!serverName || port === null) continue;
      if (serverName === excludeServerName) continue;

      const name = serverName.replace(/\.pi$/, "");

      services.push({ name, serverName, port });
    }
  }

  return services;
}
