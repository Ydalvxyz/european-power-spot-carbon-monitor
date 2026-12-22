import { Actor, log } from "apify";

const DEFAULT_HEADERS = {
  Accept: "application/json",
  "User-Agent": "OrbitGuardLabs-EU-Power-Carbon-Monitor/0.1 (+https://github.com/Ydalvxyz)",
};

export async function fetchJson<T>(url: string, timeoutMs = 15000): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { headers: DEFAULT_HEADERS, signal: controller.signal });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} for ${url}`);
    }
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

export function roundNum(val: unknown): number | null {
  if (typeof val !== "number" || !Number.isFinite(val)) return null;
  return Math.round(val * 100) / 100;
}

export async function safeCharge(eventName: string, count: number): Promise<void> {
  if (count <= 0) return;
  try {
    await Actor.charge({ eventName, count });
  } catch (err) {
    log.debug(`Charge skipped/local for "${eventName}" (count=${count}): ${err instanceof Error ? err.message : String(err)}`);
  }
}
