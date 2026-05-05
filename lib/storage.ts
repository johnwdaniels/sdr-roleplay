import { createClient, type VercelKV } from "@vercel/kv";

const REPORT_PREFIX = "sdr-coach:report:";

const MEMORY_GLOBAL_KEY = "__sdr_coach_report_store_v1__" as const;

/**
 * In dev, Fast Refresh / Turbopack can reload route modules and drop a plain
 * module-level Map. Hanging the store off `globalThis` keeps reports available
 * until the dev server process exits.
 */
function getMemoryStore(): Map<string, unknown> {
  const g = globalThis as unknown as Record<string, Map<string, unknown>>;
  if (!g[MEMORY_GLOBAL_KEY]) {
    g[MEMORY_GLOBAL_KEY] = new Map();
  }
  return g[MEMORY_GLOBAL_KEY];
}

/** True when env looks like a real Upstash REST URL + token (not README placeholders). */
function hasUsableKvEnv(): boolean {
  const url = process.env.KV_REST_API_URL?.trim() ?? "";
  const token = process.env.KV_REST_API_TOKEN?.trim() ?? "";
  if (!url || !token) return false;
  const lowerUrl = url.toLowerCase();
  const lowerToken = token.toLowerCase();
  if (
    lowerUrl.includes("your-kv-url") ||
    lowerUrl.includes("example.com") ||
    lowerUrl.includes("placeholder") ||
    lowerToken === "your_kv_token" ||
    lowerToken === "your-token" ||
    token.length < 8
  ) {
    return false;
  }
  try {
    const u = new URL(url);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

let kvClient: VercelKV | null = null;

function getKv(): VercelKV | null {
  if (!hasUsableKvEnv()) return null;
  if (!kvClient) {
    kvClient = createClient({
      url: process.env.KV_REST_API_URL as string,
      token: process.env.KV_REST_API_TOKEN as string,
    });
  }
  return kvClient;
}

export async function saveReport(id: string, data: unknown): Promise<void> {
  const key = `${REPORT_PREFIX}${id}`;
  const kv = getKv();
  if (kv) {
    try {
      await kv.set(key, data);
      return;
    } catch (err) {
      console.warn(
        "[storage] KV set failed; using in-memory store for this process:",
        err,
      );
    }
  }
  getMemoryStore().set(key, data);
}

export async function getReport<T = unknown>(id: string): Promise<T | null> {
  const key = `${REPORT_PREFIX}${id}`;
  const kv = getKv();
  if (kv) {
    try {
      const value = await kv.get<T>(key);
      if (value != null) return value;
    } catch (err) {
      console.warn(
        "[storage] KV get failed; checking in-memory store:",
        err,
      );
    }
  }
  const local = getMemoryStore().get(key);
  return (local as T) ?? null;
}
