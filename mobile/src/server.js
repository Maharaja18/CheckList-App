import { Capacitor } from "@capacitor/core";

const KEY = "server-address";
const BUILT_IN = import.meta.env.VITE_API_URL || (Capacitor.isNativePlatform() ? "" : "http://localhost:8000");

const isLocal = (host) =>
  host === "localhost" ||
  host.endsWith(".local") ||
  (/^[\d.]+$/.test(host) && /^(127|10|192\.168|172\.(1[6-9]|2\d|3[01]))\./.test(host));

export function normalizeServer(text) {
  const typed = text.trim();
  const hasScheme = /^[a-z][a-z\d+.-]*:\/\//i.test(typed);
  let url;
  try {
    url = new URL(hasScheme ? typed : `http://${typed}`);
  } catch {
    throw new Error("Enter a valid server address, for example 192.168.1.5:8000.");
  }
  if (!/^https?:$/.test(url.protocol) || !url.hostname || url.username || url.password) {
    throw new Error("Enter a valid server address, for example 192.168.1.5:8000.");
  }
  if (!hasScheme) {
    if (!isLocal(url.hostname)) url = new URL(`https://${typed}`);
    else if (!url.port) url.port = "8000";
  }
  return (url.origin + url.pathname).replace(/\/+$/, "");
}

export function isPlainPublic(server) {
  const url = new URL(server);
  return url.protocol === "http:" && !isLocal(url.hostname);
}

export const getServer = () => localStorage.getItem(KEY) || BUILT_IN;
export const saveServer = (server) => localStorage.setItem(KEY, server);

export async function checkServer(server) {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 8000);
  let body;
  try {
    const response = await fetch(`${server}/`, { signal: controller.signal });
    body = await response.json().catch(() => null);
  } catch {
    throw new Error(`Nothing answered at ${server}. Check that the server is running and reachable from this device.`);
  } finally {
    window.clearTimeout(timer);
  }
  if (!body || body.status !== "ok") {
    throw new Error(`${server} answered, but it is not the checklist server.`);
  }
}
