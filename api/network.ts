import type { IncomingMessage, ServerResponse } from "node:http";
import { query } from "../src/rpc.js";
const cache = new Map<
  string,
  { until: number; data: ReturnType<typeof query> }
>();
export default async function handler(
  req: IncomingMessage,
  res: ServerResponse,
) {
  res.setHeader("Content-Type", "application/json");
  const send = (code: number, data: unknown) => {
    res.statusCode = code;
    res.end(JSON.stringify(data));
  };
  const key = (
    new URL(req.url || "/", "http://localhost").searchParams.get("key") || ""
  ).toLowerCase();
  if (
    req.method !== "GET" ||
    !/^(incident|1200|6000|24000|0x[0-9a-f]{64})$/.test(key)
  )
    return send(400, { error: "Invalid range or transaction hash" });
  const live = /^\d+$/.test(key);
  try {
    let item = cache.get(key);
    if (!item || item.until < Date.now()) {
      if (cache.size >= 50) cache.delete(cache.keys().next().value!);
      item = { until: Date.now() + (live ? 5000 : 25000), data: query(key) };
      cache.set(key, item);
    }
    const data = await item.data;
    if (!data)
      return send(404, {
        error:
          "No mined receipt found on Base. Check the chain or wait for inclusion.",
      });
    res.setHeader(
      "Cache-Control",
      live ? "no-store" : "public, max-age=0, s-maxage=20",
    );
    send(200, data);
  } catch {
    cache.delete(key);
    send(503, {
      error: "RPC data unavailable. Retry shortly or use a smaller range.",
    });
  }
}
