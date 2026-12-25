import { useState } from "react";
import {
  type Snap,
  diagnosis,
  hash,
  receipt,
  explorer,
  sources,
  task,
} from "./model";
import { Export, Link, short, Range } from "./common";
import { validate } from "./proof";
import fixture from "./example.json";
const symptoms = {
  "Verification timed out":
    "Check for a mined transaction before retrying. A timeout does not establish a failed transaction.",
  "Not enough nodes":
    "Compare the exact block with the registry sample. Different tasks may require different eligible sets.",
  "Missing result":
    "Compare task IDs across submissions and reports. Reports may arrive in a later window.",
  "Transaction reverted":
    "Inspect the transaction trace in the explorer. A revert alone does not identify a node problem.",
};
export function Diagnostics({ s }: { s: Snap | null }) {
  const [sym, set] = useState<keyof typeof symptoms>("Verification timed out");
  const [tx, setTx] = useState("");
  const [msg, message] = useState("");
  const [r, result] = useState<ReturnType<typeof receipt.parse> | null>(null);
  const busy = msg === "Reading receipt…";
  return (
    <>
      <section>
        <h2>1 · Reported symptom</h2>
        <p>Choose what you saw. This observation is unverified.</p>
        <select
          aria-label="Symptom"
          value={sym}
          onChange={(e) => set(e.target.value as keyof typeof symptoms)}
        >
          {Object.keys(symptoms).map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <p>{symptoms[sym]}</p>
      </section>
      <section>
        <h2>2 · Network evidence</h2>
        <p>{diagnosis(s)}</p>
        {s && (
          <>
            <b>
              Selection · {s.selection} / {s.rows.length} events
            </b>
            <Range s={s} />
          </>
        )}
      </section>
      <section>
        <h2>3 · Inspect a Base receipt</h2>
        <p>
          Optional. Public transaction hash only. Sent to the console and RPC
          providers.
        </p>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            result(null);
            if (!hash.safeParse(tx).success)
              return message("Expected 0x followed by 64 hex digits.");
            message("Reading receipt…");
            try {
              const res = await fetch("/api/network?key=" + tx, {
                signal: AbortSignal.timeout(30000),
              });
              if (res.status === 404)
                return message(
                  "No mined Base receipt found. Check the chain or wait for inclusion.",
                );
              const v = receipt.parse(await res.json());
              if (v.tx.toLowerCase() !== tx.toLowerCase()) throw Error();
              result(v);
              message(
                v.success ? "Transaction succeeded" : "Transaction reverted",
              );
            } catch {
              message("RPC unavailable. Try again later.");
            }
          }}
        >
          <input
            aria-label="Public transaction hash"
            disabled={busy}
            value={tx}
            placeholder="0x…"
            maxLength={66}
            onChange={(e) => {
              setTx(e.target.value.trim());
              message("");
              result(null);
            }}
          />
          <button disabled={busy}>Inspect receipt</button>
        </form>
        <p role="status">{msg}</p>
        {r && (
          <>
            <Link href={explorer + "tx/" + r.tx}>
              Block {r.block} · {short(r.tx)}
            </Link>
            <p>
              {r.rows.length} matching Task events. Receipt status alone cannot
              verify a proof.
            </p>
            {r.rows.map((v, i) => (
              <p key={i}>
                {v.kind} · Task {v.id}
              </p>
            ))}
          </>
        )}
        <Export
          name="diagnostic"
          data={{
            unverifiedSymptom: sym,
            next: symptoms[sym],
            assessment: diagnosis(s),
            network: s,
            receipt: r,
            receiptStatus: msg,
          }}
        />
      </section>
    </>
  );
}
export function Lab() {
  const [text, set] = useState(""),
    [status, change] = useState("");
  function edit(t: string) {
    set(t);
    change("");
  }
  const busy = status === "Checking…";
  return (
    <>
      <section>
        <h2>Local signature check</h2>
        <p>
          JS SDK 0.3.16 · One EVM or Solana recipient, one signature. Use public
          examples only. Nothing in this editor is uploaded.
        </p>
        <div className="actions">
          <button
            disabled={busy}
            onClick={() => edit(JSON.stringify(fixture, null, 2))}
          >
            SDK fixture
          </button>
          <button
            disabled={busy}
            onClick={() =>
              edit(JSON.stringify({ ...fixture, data: "{}" }, null, 2))
            }
          >
            Modified fixture
          </button>
          <button disabled={busy} onClick={() => edit("")}>
            Clear
          </button>
        </div>
        <p>
          Both examples are expected to mismatch the production signer.{" "}
          <Link href={sources.sdk + "/blob/main/test/index.test.ts"}>
            Fixture source
          </Link>
        </p>
        <textarea
          aria-label="Attestation JSON"
          placeholder="Paste public attestation JSON"
          spellCheck={false}
          disabled={busy}
          value={text}
          onChange={(e) => edit(e.target.value)}
        />
        <button
          className="primary"
          disabled={busy || !text}
          onClick={async () => {
            change("Checking…");
            change(await validate(text));
          }}
        >
          Check signature
        </button>
        {status && (
          <div role="status">
            <p
              className={
                "badge " + (status === "Signature matches" ? "ok" : "")
              }
            >
              {status}
            </p>
            <small>
              Schema ·{" "}
              {status.startsWith("Signature") ? "Accepted" : "See status"} /
              Source, freshness and policy · Unchecked
            </small>
          </div>
        )}
        <p>
          A signature match alone cannot establish that a claim is true. Check
          source URL, fields, recipient, timestamp and task context separately.
        </p>
      </section>
      <section>
        <h2>DevHub demo · manual, opt-in</h2>
        <p>
          Use an intentionally synthetic fixture to create and test a template
          in the official Developer Hub, then independently inspect the resulting
          public attestation here. The console never issues proofs or signs payments.
        </p>
        <p>
          <Link href="https://dev.primuslabs.xyz/">Developer Hub</Link>
          {" · "}
          <Link href="https://youtu.be/WzHmhhM8HgM">Official tutorial</Link>
          {" · "}
          <Link href="/devhub-fixture.json">Synthetic JSON source</Link>
        </p>
        <ol>
          <li>Create a private GET template for the deployed synthetic source.</li>
          <li>Manually test the exact selected fields in the official extension.</li>
          <li>Paste only a non-sensitive attestation into the local signature checker above.</li>
        </ol>
        <p>
          The static source and this checklist are not evidence of a genuine
          attestation. Check source, fields, recipient, timestamp and template
          context separately before reporting success.
        </p>
      </section>
      <section>
        <h2>Integration reference</h2>
        <p>
          <Link href={sources.sdk}>JS SDK 0.3.16</Link> · Browser signature
          verification requires no issuance credentials. Interactive issuance
          requires a configured app and compatible browser environment.
        </p>
        <pre>
          {
            "import { PrimusZKTLS } from '@primuslabs/zktls-js-sdk'\nconst sdk = new PrimusZKTLS()\nconst matches = sdk.verifyAttestation(attestation)"
          }
        </pre>
        <p>
          <Link href="https://github.com/primus-labs/zktls-core-sdk">
            Core SDK 0.3.9
          </Link>{" "}
          · Node.js service integration. Use a dedicated backend app and
          server-only credentials. This console never initializes issuance.
        </p>
        <Link href={sources.docs}>Integration docs</Link>
      </section>
    </>
  );
}
export function Reports({ s }: { s: Snap }) {
  return (
    <section>
      <div className="spread">
        <h2>Event ledger</h2>
        <Export name="events" data={s} />
      </div>
      <p>
        JSON includes the block window, UTC observation time in milliseconds,
        RPC, registry sample, event records and source links.
      </p>
      <Range s={s} />
      {!s.rows.length ? (
        <p>
          No matching events. Select the historical window for archived blocks.
        </p>
      ) : (
        <div className="table">
          <table>
            <thead>
              <tr>
                {["Block", "Event", "Task ID", "Transaction"].map((t) => (
                  <th key={t}>{t}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {s.rows.map((r, i) => (
                <tr key={i}>
                  <td>{r.block}</td>
                  <td>{r.kind}</td>
                  <td title={r.id}>{short(r.id)}</td>
                  <td>
                    <Link href={explorer + "tx/" + r.tx}>{short(r.tx)}</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
export function Docs() {
  return (
    <>
      <section>
        <h2>Reading the console</h2>
        <p>
          Base mainnet · Chain 8453 · Primus AlphaNet. Only this deployment is
          configured. Data comes from PublicNode or Base public RPC. Snapshots
          are cached briefly. Live ranges refresh every 20 seconds in visible
          tabs. Recent blocks may reorganize.
        </p>
        <Link href={explorer + "address/" + task}>Task · {task}</Link>
        <p>
          SubmitTask records assignments. ReportResult records individual
          reports, including reports for earlier tasks. Counts are independent.
          Events cannot prove uptime, correctness or the total eligible
          population.
        </p>
      </section>
      <section>
        <h2>Selection semantics</h2>
        <p>
          At the end block, read nodeContract() and simulate selectNodes with
          eth_call from Task for one node and a fixed sample ID. Insufficient
          means the registry returned its explicit capacity revert. Other
          reverts are unknown. Transport or decoding failures do not imply
          insufficient nodes.
        </p>
        <p>
          History is a fixed window around a registry event, fetched
          independently from the selected live range. All times are UTC.
          Diagnostics compare current evidence with a symptom, without
          attributing cause.
        </p>
      </section>
      <section>
        <h2>Source directory</h2>
        {Object.entries({
          ...sources,
          console: "https://github.com/vlsss12/primus-developer-console",
        }).map(([name, url]) => (
          <p key={name}>
            <Link href={url}>
              {name.toUpperCase()} · {url}
            </Link>
          </p>
        ))}
      </section>
    </>
  );
}
