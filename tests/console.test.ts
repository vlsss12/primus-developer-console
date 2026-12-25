import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { abi, decode, classify } from "../src/rpc";
import { task, aggregate, diagnosis, type Snap } from "../src/model";
import handler from "../api/network";
import { validate } from "../src/proof";
import fixture from "../src/example.json";
import demoFixture from "../public/devhub-fixture.json";

const tx = "0x" + "aa".repeat(32),
  node = "0x" + "bb".repeat(20);
function log(sub: boolean) {
  const e = abi.encodeEventLog(
    abi.getEvent(sub ? "SubmitTask" : "ReportResult")!,
    sub ? [node, tx, "demo", [node], 22] : [node, tx, node, 1, 2, 3],
  );
  return {
    ...e,
    transactionHash: tx,
    logIndex: sub ? "0x0" : "0x1",
    blockNumber: sub ? "0x1" : "0x18",
    address: task,
  };
}
const sample: Snap = {
  from: 1,
  to: 24,
  at: Math.floor(Date.now() / 1000),
  start: 1,
  observed: Date.now(),
  registry: null,
  selection: "Available",
  rpc: "https://mainnet.base.org",
  rows: [],
};
test("ABI decode, deduplication and bucket boundaries", () => {
  const rows = decode([log(true), log(true), log(false)], 1, 24);
  const a = aggregate({ ...sample, rows });
  assert.equal(a.bins[0].Submission, 1);
  assert.equal(a.bins[23].Report, 1);
  assert.equal(a.submits, 1);
  assert.equal(a.reports, 1);
  assert.deepEqual(a.counts.get(node), { assigned: 1, reported: 1 });
});
test("reject out-of-window and removed logs", () => {
  assert.throws(() => decode([log(true)], 2, 24));
  assert.throws(() => decode([{ ...log(true), removed: true }], 1, 24));
});
test("receipt ignores unrelated addresses but rejects hash mismatch", () => {
  assert.deepEqual(decode([{ ...log(true), address: node }], 1, 24, tx), []);
  assert.throws(() => decode([log(true)], 1, 24, "other"));
});
test("only explicit capacity revert is insufficient", () => {
  assert.equal(
    classify(3, "execution reverted: not enough nodes for select"),
    "Insufficient",
  );
  assert.equal(classify(-32000, "not enough nodes for select"), "RPC error");
  assert.equal(classify(3, "execution reverted"), "Unknown");
  assert.equal(classify(429, "rate limit"), "RPC error");
});
test("missing, quiet, stale and capacity states differ", () => {
  assert.match(diagnosis(null), /No usable/);
  assert.match(diagnosis(sample), /No task/);
  assert.match(diagnosis({ ...sample, at: 1 }), /Stale/);
  assert.match(diagnosis({ ...sample, selection: "Insufficient" }), /eligible/);
});
test("SDK runs on original public fixture and modified data", async () => {
  for (const a of [fixture, { ...fixture, data: "{}" }])
    assert.equal(await validate(JSON.stringify(a)), "Signature mismatch");
});
test("invalid JSON and unsupported signature cardinality fail closed", async () => {
  for (const a of ["{", "{}", JSON.stringify({ ...fixture, signatures: [] })])
    assert.match(await validate(a), /Malformed/);
  assert.match(await validate("x".repeat(150001)), /large/);
});
test("API integration rejects invalid keys and fails over without inventing zero activity", async () => {
  const srv = createServer(handler);
  await new Promise<void>((r) => srv.listen(0, "127.0.0.1", r));
  const original = globalThis.fetch;
  let calls = 0;
  try {
    const address = srv.address();
    if (!address || typeof address === "string") throw Error();
    const get = (k: string) =>
      original("http://127.0.0.1:" + address.port + "/api/network?key=" + k);
    globalThis.fetch = async () => {
      calls++;
      return Response.json({ id: 1, jsonrpc: "2.0", result: "0x1" });
    };
    assert.equal((await get("bad")).status, 400);
    assert.equal(calls, 0);
    const r = await get("1200");
    assert.equal(r.status, 503);
    assert.equal(calls, 2);
  } finally {
    globalThis.fetch = original;
    srv.close();
  }
});

test("DevHub example source has only fixed synthetic labels", () => {
  assert.deepEqual(demoFixture, {
    project: "Primus Developer Console",
    demo: "sdk-lab-v1",
    mode: "synthetic",
    version: "1",
  });
});
