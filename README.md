# Primus Developer Console

**Independent developer tool by [VLS](https://github.com/vlsss12)** · [Open console](https://primus-developer-console.vercel.app/) · [Methodology](https://primus-developer-console.vercel.app/docs)

A read-only console for investigating Primus AlphaNet verification problems on Base. Compare a user-reported timeout with public task events, a one-node selection sample and a mined receipt. Export the evidence for another engineer to review.

![Overview with a historical chart and separate sampled block](docs/desktop.png)

## Workflows

| View | What you can establish |
| --- | --- |
| Overview | Count submissions, reports and distinct reporting addresses over 1,200, 6,000 or 24,000 blocks. Inspect 24 equal block buckets and a dated registry event. |
| Node Health | Filter assignment and report counts by public address. Historical blocks remain available when a recent range is quiet. |
| Diagnostics | Separate symptoms from evidence, check a Base receipt, inspect matching task IDs and export a diagnostic JSON file. |
| SDK Lab | Run the official JS SDK in the browser against a public attestation. Review schema, signature and policy boundaries. |
| Reports | Follow BaseScan links and download the window, source URLs, registry sample and normalized events. |
| Documentation | Review data provenance, read-only call semantics and SDK references. |

<details><summary>Mobile layout</summary>
<img src="docs/mobile.png" width="360" alt="Mobile overview with stacked network metrics and historical chart">
</details>

## Architecture

```mermaid
flowchart LR
  A[React console] -->|GET fixed window or public tx hash| B[Vercel API]
  B --> C[Bounded cache]
  C --> D[PublicNode or Base RPC]
  D --> E[Chain ID and block checks]
  E --> F[ethers event decoding and Zod validation]
  F --> A
  A --> G[Local JSON export]
  A --> H[Browser only JS SDK]
```

The API uses fixed endpoints, checks chain ID 8453 and limits log responses to 5,000 entries. Requests time out individually after 4.4 seconds. On failure the reader backs off and tries the second provider. Live ranges use a 5-second in-process cache and no HTTP storage. Other queries use 25 seconds in memory and 20 seconds in shared HTTP cache. The cache holds up to 50 keys. Visible tabs refresh live ranges every 20 seconds and on return, skipping overlapping requests. Inspect the block timestamp before relying on a snapshot.

## Evidence boundaries

- [Deployment](https://github.com/primus-labs/primus-network-startup) · [Task on Base](https://basescan.org/address/0x151cb5eD5D10A42B607bB172B27BDF6F884b9707) · [ITask events](https://github.com/primus-labs/network-contracts/blob/main/src/interfaces/ITask.sol)
- [Selection diagnostic](https://github.com/primus-labs/network-contracts/pull/1) reads nodeContract and calls selectNodes for one node from Task via eth_call. Only an explicit insufficient-node revert receives that label. Success is a single sample. The registry can change between blocks.
- [Historical transaction](https://basescan.org/tx/0xd604bcdc28489273a6335f60fb8288ddbe833b782ef74b4a088bc96aacf6d536) anchors blocks 73,743,164–73,767,163. The chart defaults to live blocks even during quiet periods. Select the historical range explicitly for comparison. The headline counters always use the selected window. No causal attribution is inferred.
- A task can have several reports. Counts can cross window boundaries. Neither events nor selection establish uptime. RPCs may lag, rate-limit, omit events or reflect a reorganization. No independent consensus check is performed.
- [PublicNode](https://base-rpc.publicnode.com) and [Base](https://mainnet.base.org) receive public queries. Transaction hashes appear in request URLs and may appear in access logs. Never enter credentials. No wallet, database, signing or paid issuance is used.

## SDK compatibility

The [JS SDK](https://github.com/primus-labs/zktls-js-sdk) 0.3.16 runs verifyAttestation locally for the supported single-signature shape, with a 150,000 character limit. The [public test fixture](https://github.com/primus-labs/zktls-js-sdk/blob/main/test/index.test.ts) and a modified copy both produce a signature mismatch. They exercise rejection. No positive production proof is bundled or claimed. A matching signature still needs application-specific source, field, freshness and recipient checks. The [Core SDK](https://github.com/primus-labs/zktls-core-sdk) 0.3.9 is documented for backend integration only. See [Primus docs](https://docs.primuslabs.xyz/) and [Dev Hub](https://dev.primuslabs.xyz/).

## Optional DevHub demo

See [the manual DevHub template test](docs/DEVHUB.md) for the dedicated synthetic JSON source and how to inspect a resulting attestation in the existing SDK Lab. The source and test checklist are prepared locally; no positive proof is generated or claimed by this revision. The core console remains read-only.

## Run locally

Use Node 24 and npm. No environment variables are required.

```sh
npm ci
npm run dev
```

Vite mounts the same API as production. For a production build and browser checks with Chrome installed, run the last command in a second terminal while preview is running.

```sh
npm test
npm run build
npm audit --audit-level=moderate
npx vite preview --port 4178
node tests/browser.mjs http://localhost:4178
```

## Checks

Eight offline tests cover ABI decoding, range boundaries, duplicates, receipt filtering, error classification, SDK rejection, malformed inputs and provider failure. The browser suite checks six routes at 1440 and 390 pixels, JSON downloads, real public data, a receipt, SDK rejection and a forced RPC outage. The browser suite requires network access and updates the screenshots. CI runs the offline checks, type check, build and moderate-or-higher audit gate.

The audit reported 15 low-severity dependency entries stemming from [elliptic](https://github.com/advisories/GHSA-848j-6mx2-7j84) via the SDK dependency tree. npm reported no fix. Reassess the ws, jayson and uuid overrides when updating the SDK.

MIT for original code. Third-party packages and the attributed SDK fixture remain subject to their respective terms. This project is independent of Primus Labs.

### Release verification · 2026-12-23 UTC

- 8/8 offline tests passed. TypeScript and production build passed.
- Local preview and public Vercel deployment passed both Chrome viewport runs.
- Production API returned HTTP 200 for all three rolling ranges and the historical window, and HTTP 400 for an invalid range. The historical sample contained 311 events. At sampled blocks 74,233,255–74,233,259, rolling windows were quiet and the one-node call returned insufficient capacity. These observations are time-specific.
- npm audit reported zero critical, high or moderate entries. The low-severity finding above remains open.
