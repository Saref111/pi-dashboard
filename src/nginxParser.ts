import { readdirSync, readFileSync, statSync } from "fs";
import { join } from "path";

export interface NginxService {
  name: string;
  serverName: string;
  /** Upstream host from proxy_pass, e.g. "localhost" or "192.168.1.50". */
  upstreamHost: string;
  port: number;
  /** True when the upstream is this machine (localhost / 127.0.0.1). */
  isLocal: boolean;
  /** True when nginx on this machine also listens directly on `port`. */
  exposedOnPort: boolean;
}

interface ParsedBlock {
  serverName: string | null;
  upstream: { host: string; port: number } | null;
  listenPorts: number[];
}

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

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
    serverRegex.lastIndex = i;
  }

  return blocks;
}

function stripComments(content: string): string {
  return content.replace(/#[^\n]*/g, "");
}

function extractServerName(block: string): string | null {
  const match = block.match(/server_name\s+([^;]+);/);
  if (!match) return null;

  const names = match[1].trim().split(/\s+/);
  const name = names.find((n) => n !== "_");
  return name ?? null;
}

function extractUpstream(block: string): { host: string; port: number } | null {
  const match = block.match(/proxy_pass\s+https?:\/\/(\[[^\]]+\]|[^:/;\s]+):(\d+)/);
  if (!match) return null;
  return { host: match[1], port: Number(match[2]) };
}

/** Ports nginx listens on for all interfaces (skips `listen 127.0.0.1:...`). */
function extractListenPorts(block: string): number[] {
  const ports: number[] = [];
  for (const match of block.matchAll(/listen\s+([^;\s]+)[^;]*;/g)) {
    const target = match[1];
    const portMatch = target.match(/^(?:(.+):)?(\d+)$/);
    if (!portMatch) continue;
    const addr = portMatch[1];
    if (addr && addr !== "*" && addr !== "[::]" && addr !== "0.0.0.0") continue;
    ports.push(Number(portMatch[2]));
  }
  return ports;
}

function readBlocks(sitesDir: string): ParsedBlock[] {
  const blocks: ParsedBlock[] = [];

  let entries: string[];
  try {
    entries = readdirSync(sitesDir);
  } catch {
    return blocks;
  }

  for (const entry of entries) {
    const fullPath = join(sitesDir, entry);

    let content: string;
    try {
      if (!statSync(fullPath).isFile()) continue;
      content = stripComments(readFileSync(fullPath, "utf-8"));
    } catch {
      continue;
    }

    for (const block of extractServerBlocks(content)) {
      blocks.push({
        serverName: extractServerName(block),
        upstream: extractUpstream(block),
        listenPorts: extractListenPorts(block),
      });
    }
  }

  return blocks;
}

export function parseNginxServices(sitesDir: string, excludeServerName: string): NginxService[] {
  const blocks = readBlocks(sitesDir);
  const services: NginxService[] = [];

  for (const { serverName, upstream } of blocks) {
    if (!serverName || !upstream) continue;
    if (serverName === excludeServerName) continue;

    const isLocal = LOCAL_HOSTS.has(upstream.host);

    // A remote service is reachable through this machine on its own port
    // only if some server block listens on that port and proxies to it.
    const exposedOnPort =
      isLocal ||
      blocks.some(
        (b) =>
          b.listenPorts.includes(upstream.port) &&
          b.upstream?.host === upstream.host &&
          b.upstream.port === upstream.port,
      );

    services.push({
      name: serverName.replace(/\.pi$/, ""),
      serverName,
      upstreamHost: upstream.host,
      port: upstream.port,
      isLocal,
      exposedOnPort,
    });
  }

  return services;
}
