import { z } from "zod";
export const task = "0x151cb5eD5D10A42B607bB172B27BDF6F884b9707";
export const explorer = "https://basescan.org/";
export const sources = {
  contract:
    "https://github.com/primus-labs/network-contracts/blob/main/src/interfaces/ITask.sol",
  selection: "https://github.com/primus-labs/network-contracts/pull/1",
  deployment: "https://github.com/primus-labs/primus-network-startup",
  sdk: "https://github.com/primus-labs/zktls-js-sdk",
  docs: "https://docs.primuslabs.xyz/",
  hub: "https://dev.primuslabs.xyz/",
};
export const hash = z.string().regex(/^0x[0-9a-fA-F]{64}$/);
export const addr = z.string().regex(/^0x[0-9a-fA-F]{40}$/);
const nat = z.number().int().nonnegative();
export const event = z.object({
  block: nat,
  tx: hash,
  kind: z.enum(["Submission", "Report"]),
  id: hash,
  nodes: z.array(addr),
});
export type Row = z.infer<typeof event>;
export const snapshot = z.object({
  from: nat,
  to: nat,
  at: nat,
  start: nat,
  observed: nat,
  registry: addr.nullable(),
  selection: z.enum(["Available", "Insufficient", "RPC error", "Unknown"]),
  rows: z.array(event),
  rpc: z.string().url(),
});
export type Snap = z.infer<typeof snapshot>;
export const receipt = z.object({
  tx: hash,
  block: nat,
  success: z.boolean(),
  rows: z.array(event),
  rpc: z.string().url(),
});
export function aggregate(s: Snap) {
  const bins = Array.from({ length: 24 }, () => ({ Submission: 0, Report: 0 }));
  const counts = new Map<string, { assigned: number; reported: number }>();
  for (const r of s.rows) {
    if (r.block < s.from || r.block > s.to) throw Error("Outside range");
    bins[Math.floor(((r.block - s.from) * 24) / (s.to - s.from + 1))][r.kind]++;
    for (const node of new Set(r.nodes.map((n) => n.toLowerCase()))) {
      const c = counts.get(node) ?? { assigned: 0, reported: 0 };
      c[r.kind === "Report" ? "reported" : "assigned"]++;
      counts.set(node, c);
    }
  }
  return {
    bins,
    counts,
    submits: s.rows.filter((r) => r.kind === "Submission").length,
    reports: s.rows.filter((r) => r.kind === "Report").length,
  };
}
export function diagnosis(s: Snap | null) {
  if (!s)
    return "No usable RPC snapshot. Check connectivity and retry before drawing conclusions.";
  if (Date.now() - s.at * 1000 > 180000)
    return "Stale block data. Refresh before relying on this snapshot.";
  if (s.selection === "Insufficient")
    return "The registry could not select one eligible node at this block. Wait for capacity to recover. Operators should review eligibility and maintenance changes.";
  if (s.selection !== "Available")
    return "Selection is inconclusive. Check the RPC and registry configuration.";
  return s.rows.length
    ? "Selection succeeded at this block. Check the receipt and task ID separately."
    : "No task events in this range. Try a wider window. Silence alone does not indicate downtime.";
}
