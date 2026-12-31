import { getServer } from "./server.js";

let token = "";
export const setToken = (t) => (token = t);

export async function api(path, options = {}) {
  const headers = { ...options.headers };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (options.json) {
    headers["Content-Type"] = "application/json";
    options = { ...options, method: options.method || "POST", body: JSON.stringify(options.json) };
  }
  const controller = new AbortController();
  const timer = options.body instanceof FormData ? null : window.setTimeout(() => controller.abort(), 20000);
  let res;
  try {
    res = await fetch(getServer() + path, { ...options, headers, signal: controller.signal });
  } catch {
    throw new Error("No connection to the server. Check the network and try again.");
  } finally {
    if (timer !== null) window.clearTimeout(timer);
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const detail = body.detail;
    throw new Error(Array.isArray(detail) ? detail.map((d) => d.msg || d).join("\n") : detail || "Server error");
  }
  const type = res.headers.get("content-type") || "";
  return type.includes("json") && !path.includes("/files/") ? res.json() : res.blob();
}
