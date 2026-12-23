import { useEffect, useState } from "react";
import { snapshot, sources, task, explorer, type Snap } from "./model";
import { Download, ExternalLink } from "lucide-react";
export const fmt = (n: number) => n.toLocaleString("en-US");
export const time = (n: number) =>
  new Date(n * 1000).toISOString().slice(0, 19).replace("T", " ") + " UTC";
export const short = (s: string) => s.slice(0, 8) + "…" + s.slice(-6);
export function Link({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  return (
    <a href={href} target="_blank" rel="noreferrer">
      {children} <ExternalLink size={12} />
    </a>
  );
}
export function Export({ name, data }: { name: string; data: unknown }) {
  return (
    <button
      className="primary"
      disabled={!data}
      onClick={() => {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(
          new Blob(
            [
              JSON.stringify(
                {
                  created: new Date().toISOString(),
                  chainId: 8453,
                  task,
                  sources,
                  contract: explorer + "address/" + task,
                  evidence: data,
                },
                null,
                2,
              ),
            ],
            { type: "application/json" },
          ),
        );
        a.download = "primus-" + name + ".json";
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      }}
    >
      <Download size={16} />
      Export {name}
    </button>
  );
}
export function useData(key: string) {
  const [state, set] = useState<{
    key: string;
    s: Snap | null;
    error: boolean;
  }>({ key: "", s: null, error: false });
  useEffect(() => {
    const c = new AbortController();
    fetch("/api/network?key=" + key.split(":")[0], {
      signal: AbortSignal.any([c.signal, AbortSignal.timeout(32000)]),
    })
      .then((r) => r.json())
      .then((v) => snapshot.parse(v))
      .then((s) => {
        if (!c.signal.aborted) set({ key, s, error: false });
      })
      .catch(() => {
        if (!c.signal.aborted) set({ key, s: null, error: true });
      });
    return () => c.abort();
  }, [key]);
  return state.key.split(":")[0] === key.split(":")[0]
    ? { ...state, pending: state.key !== key }
    : { s: null, error: false, pending: true };
}
export function Range({ s }: { s: Snap }) {
  return (
    <small>
      Blocks {fmt(s.from)} – {fmt(s.to)} · {time(s.start)} → {time(s.at)} ·{" "}
      {new URL(s.rpc).host}
    </small>
  );
}
export function Missing({ error }: { error: boolean }) {
  return (
    <section role="status" className={error ? "error" : "loading"}>
      {error
        ? "RPC unavailable. Refresh or choose a smaller block window. Network status unknown."
        : "Reading Base blocks…"}
    </section>
  );
}
