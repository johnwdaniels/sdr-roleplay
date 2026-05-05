import { createClient, type VercelKV } from "@vercel/kv";

const REPORT_PREFIX = "sdr-coach:report:";

const memoryStore = new Map<string, unknown>();

function hasKvEnv(): boolean {
  return Boolean(
    process.env.KV_REST_API_URL?.trim() &&
      process.env.KV_REST_API_TOKEN?.trim(),
  );
}

let kvClient: VercelKV | null = null;

function getKv(): VercelKV | null {
  if (!hasKvEnv()) return null;
  if (!kvClient) {
    kvClient = createClient({
      url: process.env.KV_REST_API_URL as string,
      token: process.env.KV_REST_API_TOKEN as string,
    });
  }
  return kvClient;
}

export async function saveReport(id: string, data: unknown): Promise<void> {
  const kv = getKv();
  const key = `${REPORT_PREFIX}${id}`;
  if (kv) {
    await kv.set(key, data);
    return;
  }
  memoryStore.set(key, data);
}

export async function getReport<T = unknown>(id: string): Promise<T | null> {
  const kv = getKv();
  const key = `${REPORT_PREFIX}${id}`;
  if (kv) {
    const value = await kv.get<T>(key);
    return value ?? null;
  }
  const local = memoryStore.get(key);
  return (local as T) ?? null;
}
