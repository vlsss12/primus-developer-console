import { Interface, id, toQuantity } from "ethers";
import { z } from "zod";
import { task, hash, addr, event, receipt, snapshot } from "./model.js";
export const abi = new Interface([
  "event SubmitTask(address indexed submitter,bytes32 taskId,string templateId,address[] attestors,uint64 submittedAt)",
  "event ReportResult(address indexed attestor,bytes32 taskId,address user,uint8 tokenSymbol,uint256 primusFee,uint256 attestorFee)",
  "function nodeContract() view returns(address)",
  "function selectNodes(bytes32,uint256) view returns(address[])",
]);
const topics = ["SubmitTask", "ReportResult"].map(
  (n) => abi.getEvent(n)!.topicHash,
);
const hex = z.string().regex(/^0x([\da-fA-F]{2})*$/);
const qty = z
  .string()
  .regex(/^0x[\da-fA-F]+$/)
  .transform((s) => Number(BigInt(s)))
  .pipe(z.number().int().nonnegative());
const log = z.object({
  address: addr,
  blockNumber: qty,
  transactionHash: hash,
  logIndex: qty,
  topics: z.array(hash),
  data: hex,
  removed: z.literal(false).optional(),
});
export function decode(raw: unknown, from: number, to: number, tx?: string) {
  const seen = new Set<string>();
  return z
    .array(log)
    .max(5000)
    .parse(raw)
    .flatMap((l) => {
      if (
        l.address.toLowerCase() !== task.toLowerCase() ||
        !topics.includes(l.topics[0])
      ) {
        if (tx) return [];
        throw Error("Unexpected event");
      }
      if (
        l.blockNumber < from ||
        l.blockNumber > to ||
        (tx && l.transactionHash.toLowerCase() !== tx)
      )
        throw Error("Range mismatch");
      const key = l.transactionHash + ":" + l.logIndex;
      if (seen.has(key)) return [];
      seen.add(key);
      const p = abi.parseLog(l)!;
      const sub = p.name === "SubmitTask";
      return [
        event.parse({
          block: l.blockNumber,
          tx: l.transactionHash,
          id: p.args.taskId,
          kind: sub ? "Submission" : "Report",
          nodes: sub ? Array.from(p.args.attestors) : [p.args.attestor],
        }),
      ];
    })
    .reverse();
}
export function classify(code: number, message: string) {
  return (code === 3 || /execution reverted/i.test(message)) &&
    /not enough nodes for select/i.test(message)
    ? "Insufficient"
    : /revert/i.test(message)
      ? "Unknown"
      : "RPC error";
}
class Fault extends Error {}
async function call(url: string, method: string, params: unknown[]) {
  const r = await fetch(url, {
    method: "POST",
    signal: AbortSignal.timeout(4400),
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  if (!r.ok || Number(r.headers.get("content-length")) > 5000000)
    throw Error("RPC");
  const body = await r.text();
  if (body.length > 5000000) throw Error("Size");
  const j = z
    .object({
      jsonrpc: z.literal("2.0"),
      id: z.literal(1),
      error: z.object({ code: z.number(), message: z.string() }).optional(),
      result: z.unknown().optional(),
    })
    .parse(JSON.parse(body));
  if (j.error) throw new Fault(classify(j.error.code, j.error.message));
  return j.result;
}
const block = z.object({ number: qty, timestamp: qty, hash });
export async function query(key: string) {
  for (const rpc of [
    "https://base-rpc.publicnode.com",
    "https://mainnet.base.org",
  ]) {
    try {
      const get = (m: string, ...args: unknown[]) => call(rpc, m, args);
      if ((await get("eth_chainId")) !== "0x2105") throw Error();
      if (key.startsWith("0x")) {
        const tx = hash.parse(key);
        const raw = await get("eth_getTransactionReceipt", tx);
        if (raw === null) return null;
        const r = z
          .object({
            status: z.enum(["0x0", "0x1"]),
            blockNumber: qty,
            transactionHash: hash,
            logs: z.array(z.unknown()),
          })
          .parse(raw);
        if (r.transactionHash.toLowerCase() !== tx) throw Error();
        return receipt.parse({
          tx,
          rpc,
          success: r.status === "0x1",
          block: r.blockNumber,
          rows: decode(r.logs, r.blockNumber, r.blockNumber, tx),
        });
      }
      const width = key === "incident" ? 24000 : Number(key);
      if (![1200, 6000, 24000].includes(width)) throw Error();
      const tip = block.parse(
          await get(
            "eth_getBlockByNumber",
            key === "incident" ? toQuantity(73767163) : "latest",
            false,
          ),
        ),
        to = tip.number,
        from = to - width + 1,
        tag = toQuantity(to);
      if (key === "incident" && to !== 73767163) throw Error();
      const select = async () => {
        let registry: string | null = null;
        try {
          const read = async (
            address: string,
            method: string,
            args: unknown[],
          ) =>
            abi.decodeFunctionResult(
              method,
              hex.parse(
                await get(
                  "eth_call",
                  {
                    to: address,
                    from: task,
                    data: abi.encodeFunctionData(method, args),
                  },
                  tag,
                ),
              ),
            );
          registry = addr.parse((await read(task, "nodeContract", []))[0]);
          const nodes = (
            await read(registry, "selectNodes", [
              id("VLS console selection sample"),
              1,
            ])
          )[0];
          if (nodes.length !== 1 || /^0x0{40}$/.test(addr.parse(nodes[0])))
            return { registry, selection: "Unknown" };
          return { registry, selection: "Available" };
        } catch (e) {
          return {
            registry,
            selection: e instanceof Fault ? e.message : "RPC error",
          };
        }
      };
      const [first, logs, status] = await Promise.all([
        get("eth_getBlockByNumber", toQuantity(from), false),
        get("eth_getLogs", {
          address: task,
          fromBlock: toQuantity(from),
          toBlock: tag,
          topics: [topics],
        }),
        select(),
      ]);
      const start = block.parse(first);
      if (
        start.number !== from ||
        start.timestamp > tip.timestamp ||
        tip.timestamp > Date.now() / 1000 + 60
      )
        throw Error();
      return snapshot.parse({
        from,
        to,
        start: start.timestamp,
        at: tip.timestamp,
        observed: Date.now(),
        rows: decode(logs, from, to),
        rpc,
        ...status,
      });
    } catch {
      await new Promise((r) => setTimeout(r, 350));
    }
  }
  throw Error("RPC unavailable");
}
