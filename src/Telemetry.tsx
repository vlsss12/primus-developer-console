import { useState } from "react";
import { aggregate, explorer, diagnosis, type Snap, sources } from "./model";
import { Link, fmt, short, Range, useData, Missing, Export } from "./common";
import {
  Send,
  FileCheck2,
  Network,
  ArrowUpRight,
  Radio,
  History,
} from "lucide-react";
function Chart({ s }: { s: Snap }) {
  const { bins } = aggregate(s);
  const max = Math.max(
    4,
    Math.ceil(Math.max(...bins.flatMap((b) => [b.Submission, b.Report])) / 4) *
      4,
  );
  const [i, set] = useState<number | null>(null);
  const start = (n: number) => s.from + (n * (s.to - s.from + 1)) / 24;
  const x = (n: number) => n * 30 + 15;
  const y = (n: number) => 180 - (n * 170) / max;
  return (
    <>
      <div className="legend">
        <i />
        Submissions <i />
        Reports
      </div>
      <div className="plot">
        <div>
          {[4, 3, 2, 1, 0].map((n) => (
            <small key={n}>{(max * n) / 4}</small>
          ))}
        </div>
        <svg
          viewBox="0 0 720 190"
          preserveAspectRatio="none"
          role="group"
          aria-label="Task events by block bucket"
          onMouseLeave={() => set(null)}
        >
          <defs>
            <linearGradient id="area" x2="0" y2="1">
              <stop stopColor="#ff6b35" stopOpacity=".32" />
              <stop offset="100%" stopColor="#ff6b35" stopOpacity=".02" />
            </linearGradient>
          </defs>
          {[0, 1, 2, 3, 4].map((n) => (
            <path
              key={n}
              d={"M0 " + y((n * max) / 4) + "h720"}
              stroke="#dededb"
              strokeDasharray="4 4"
            />
          ))}
          {(["Submission", "Report"] as const).map((k) => {
            const points = bins.map((b, j) => x(j) + "," + y(b[k])).join(" ");
            return (
              <g key={k}>
                {k === "Submission" && (
                  <polygon
                    points={"15,180 " + points + " 705,180"}
                    fill="url(#area)"
                  />
                )}
                <polyline
                  points={points}
                  stroke={k === "Submission" ? "#ff6b35" : "#486175"}
                  strokeDasharray={k === "Report" ? "6 4" : undefined}
                  strokeWidth="3"
                  fill="none"
                  strokeLinejoin="round"
                />
              </g>
            );
          })}
          {bins.map((b, j) => (
            <rect
              key={j}
              tabIndex={0}
              aria-label={
                fmt(start(j)) +
                " · " +
                b.Submission +
                " submissions, " +
                b.Report +
                " reports"
              }
              onFocus={() => set(j)}
              onBlur={() => set(null)}
              onPointerEnter={() => set(j)}
              x={30 * j}
              width="30"
              height="190"
              fill={i === j ? "#ff6b3520" : "transparent"}
            />
          ))}
        </svg>
      </div>
      <div className="spread">
        <small>{fmt(s.from)}</small>
        <small>{fmt(start(12))}</small>
        <small>{fmt(s.to)}</small>
      </div>
      <p className="hint">
        {i === null
          ? s.rows.length
            ? "24 equal block intervals · Hover or focus to inspect"
            : "No matching events in these blocks"
          : fmt(start(i)) +
            " – " +
            fmt(start(i + 1) - 1) +
            " · " +
            bins[i].Submission +
            " submissions · " +
            bins[i].Report +
            " reports"}
      </p>
      <Range s={s} />
    </>
  );
}
export function Overview({ s, rev }: { s: Snap; rev: number }) {
  const { submits, reports, counts } = aggregate(s);
  const [view, set] = useState(s.rows.length ? "current" : "history");
  const history = useData("incident:" + rev);
  const chart = view === "history" ? history.s : s;
  return (
    <>
      <div className="metrics">
        {(
          [
            ["Task submissions", submits, Send, "SubmitTask events"],
            ["Result reports", reports, FileCheck2, "ReportResult events"],
            [
              "Reporting attestors",
              [...counts.values()].filter((c) => c.reported).length,
              Network,
              "Unique reporting addresses",
            ],
          ] as const
        ).map(([t, n, Icon, d]) => (
          <section key={t}>
            <div className="spread">
              {t}
              <span className="tile">
                <Icon size={18} />
              </span>
            </div>
            <strong>{fmt(n)}</strong>
            <small>{d}</small>
          </section>
        ))}
      </div>
      <div className="split">
        <section>
          <div className="spread">
            <h2>Task activity</h2>
            <select
              aria-label="Chart period"
              value={view}
              onChange={(e) => set(e.target.value)}
            >
              <option value="current">Selected blocks</option>
              <option value="history">Historical · Dec 22</option>
            </select>
          </div>
          {chart ? <Chart s={chart} /> : <Missing error={history.error} />}
        </section>
        <section className="status">
          <h2>
            <Radio />
            Node selection
          </h2>
          <p
            className={
              "badge " +
              (s.selection === "Available"
                ? "ok"
                : s.selection === "RPC error"
                  ? "error"
                  : "")
            }
          >
            {s.selection === "Insufficient"
              ? "Insufficient eligible nodes"
              : s.selection}
          </p>
          <p>{diagnosis(s)}</p>
          <hr />
          <small>Selection sample</small>
          <b>1 node · Block {fmt(s.to)}</b>
          <p>
            <Link href={sources.selection}>Read-only method</Link>
          </p>
          <a href="/diagnostics">
            Run diagnostics <ArrowUpRight size={15} />
          </a>
        </section>
      </div>
      <section>
        <h2>
          <History />
          Incident timeline
        </h2>
        <div className="entry">
          <small>Dec 22, 2026</small>
          <div>
            <b>Registry change · Block 73,763,164</b>
            <p>
              Whitelist event observed. Its intent and impact are unconfirmed.
            </p>
          </div>
          <Link
            href={
              explorer +
              "tx/0xd604bcdc28489273a6335f60fb8288ddbe833b782ef74b4a088bc96aacf6d536"
            }
          >
            Transaction
          </Link>
        </div>
        {history.s && (
          <div className="entry">
            <small>Historical sample</small>
            <b>Selection at block 73,767,163 · {history.s.selection}</b>
            <Export name="history" data={history.s} />
          </div>
        )}
        <div className="entry">
          <small>Selected window</small>
          <b>
            {s.rows.length
              ? fmt(s.rows.length) + " observed events"
              : "No events observed"}{" "}
            · Selection {s.selection.toLowerCase()}
          </b>
          <a href="/nodes">Node health →</a>
        </div>
      </section>
    </>
  );
}
export function Nodes({ s }: { s: Snap }) {
  const [q, set] = useState("");
  const rows = [...aggregate(s).counts]
    .sort((a, b) => b[1].reported - a[1].reported)
    .filter(([n]) => n.includes(q.toLowerCase()));
  return (
    <section>
      <div className="spread">
        <h2>Attestor participation</h2>
        <input
          aria-label="Filter address"
          placeholder="Filter address"
          value={q}
          onChange={(e) => set(e.target.value)}
        />
      </div>
      <p>
        Selection · {s.selection}{" "}
        {s.registry && (
          <Link href={explorer + "address/" + s.registry}>
            {short(s.registry)}
          </Link>
        )}
      </p>
      <p>
        Assignments and reports can cross window boundaries. Neither measure is
        uptime. Use the historical window to explore past participation.
      </p>
      {!rows.length ? (
        <p>No matching addresses.</p>
      ) : (
        <div className="table">
          <table>
            <thead>
              <tr>
                <th>Address</th>
                <th>Assigned</th>
                <th>Reports</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(([n, c]) => (
                <tr key={n}>
                  <td>
                    <Link href={explorer + "address/" + n}>{n}</Link>
                  </td>
                  <td>{c.assigned}</td>
                  <td>{c.reported}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
