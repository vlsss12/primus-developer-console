import { createRoot } from "react-dom/client";
import { useEffect, useState, useRef } from "react";
import {
  LayoutDashboard,
  Network,
  Stethoscope,
  FlaskConical,
  Files,
  BookOpen,
  RefreshCw,
  ChevronRight,
  Clock3,
} from "lucide-react";
import { Overview, Nodes } from "./Telemetry";
import { Diagnostics, Lab, Reports, Docs } from "./Tools";
import { useData, Missing, Export, time, Range } from "./common";
import "./style.css";
const pages = [
  ["/", "Overview", LayoutDashboard, "Network overview"],
  ["/nodes", "Node Health", Network, "Node health"],
  ["/diagnostics", "Diagnostics", Stethoscope, "Verification diagnostics"],
  ["/sdk", "SDK Lab", FlaskConical, "SDK Lab"],
  ["/reports", "Reports", Files, "Evidence reports"],
  ["/docs", "Documentation", BookOpen, "Documentation"],
] as const;
const page = location.pathname.replace(/\/$/, "") || "/";
const current = pages.find((p) => p[0] === page) ?? pages[0];
function Dashboard() {
  const [width, setWidth] = useState("6000"),
    [rev, refresh] = useState(0);
  const { s, error, pending } = useData(width + ":" + rev);
  const hist = width === "incident";
  const [manual, retryHistory] = useState(0);
  const loading = useRef(pending);
  useEffect(() => {
    loading.current = pending;
  }, [pending]);
  useEffect(() => {
    if (hist) return;
    const tick = () => {
      if (!document.hidden && !loading.current) refresh((n) => n + 1);
    };
    let timer = window.setInterval(tick, 20_000);
    const resume = () => {
      clearInterval(timer);
      if (!document.hidden) {
        tick();
        timer = window.setInterval(tick, 20_000);
      }
    };
    document.addEventListener("visibilitychange", resume);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [width, hist, manual]);
  return (
    <>
      <div className="spread heading">
        <div>
          <h1>{current[3]}</h1>
          <small role="status">
            <Clock3 size={14} />
            {s
              ? (hist
                  ? "Historical · "
                  : Date.now() - s.at * 1000 > 180000
                    ? "Stale · "
                    : "Latest sampled block · ") + time(s.at)
              : error
                ? "Snapshot unavailable"
                : "Loading snapshot…"}
          </small>
          {!hist && (
            <small>
              Auto-refresh · 20s
              {s && " · Block " + s.to.toLocaleString("en-US")}
              {pending && s ? " · Updating…" : ""}
            </small>
          )}
        </div>
        <div className="actions">
          <select
            value={width}
            aria-label="Block window"
            onChange={(e) => setWidth(e.target.value)}
          >
            {[1200, 6000, 24000].map((n) => (
              <option key={n} value={n}>
                Last {n.toLocaleString("en-US")} blocks
              </option>
            ))}
            {(page === "/nodes" || page === "/reports") && (
              <option value="incident">Dec 22 · Historical</option>
            )}
          </select>
          <button
            aria-label="Refresh"
            disabled={pending}
            title="Refresh"
            onClick={() => {
              refresh((n) => n + 1);
              retryHistory((n) => n + 1);
            }}
          >
            <RefreshCw className={pending ? "spin" : ""} size={16} />
          </button>
          {page === "/" && <Export name="snapshot" data={s} />}
        </div>
      </div>
      {!s && <Missing error={error} />}
      {page === "/diagnostics" ? (
        <Diagnostics s={s} />
      ) : (
        s && (
          <>
            {page === "/nodes" ? (
              <Nodes s={s} />
            ) : page === "/reports" ? (
              <Reports s={s} />
            ) : (
              <Overview key={width} s={s} rev={manual} />
            )}
            <Range s={s} />
          </>
        )
      )}
    </>
  );
}
function App() {
  return (
    <>
      <aside>
        <div className="logo">
          <img src="/mark.svg" width="38" alt="" />
          <div>
            Primus<small>Developer Console</small>
          </div>
        </div>
        <nav>
          {pages.map(([url, title, Icon]) => (
            <a
              key={url}
              href={url}
              aria-current={page === url ? "page" : undefined}
            >
              <Icon size={18} />
              {title}
            </a>
          ))}
        </nav>
        <footer>
          Independent developer tool by <b>VLS</b>
        </footer>
      </aside>
      <main>
        <header>
          <div>
            Console <ChevronRight size={15} /> <b>{current[1]}</b>
          </div>
          <label>
            <span className="base" />
            <select aria-label="Network">
              <option>Base AlphaNet</option>
            </select>
          </label>
        </header>
        <article>
          {page === "/sdk" || page === "/docs" ? (
            <>
              <h1>{current[3]}</h1>
              {page === "/sdk" ? <Lab /> : <Docs />}
            </>
          ) : (
            <Dashboard />
          )}
        </article>
      </main>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
