import { useEffect, useState } from "react";
import { ActionButton, joinPair } from "./ui.jsx";

export default function SpecsWindow() {
  const [specs, setSpecs] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function refresh() {
      if (!window.helix) {
        if (!cancelled) {
          setError("Electron bridge missing.");
          setLoading(false);
        }
        return;
      }

      try {
        const snapshot = await window.helix.getSpecs();
        if (!cancelled) {
          setSpecs(snapshot);
          setError("");
          setLoading(false);
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(loadError.message);
          setLoading(false);
        }
      }
    }

    refresh();
    const timer = window.setInterval(refresh, 5000);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#040507] p-6 text-slate-100">
      <div className="hero-mesh" />
      <div className="scanline" />

      <div className="relative z-10 flex min-h-screen flex-col gap-6">
        <section className="panel-shell p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs uppercase tracking-[0.35em] text-red-200/70">Live telemetry</p>
              <h1 className="mt-2 text-3xl font-semibold text-white">PC + VPS specs</h1>
              <p className="mt-2 text-sm text-slate-300">
                Local stats refresh every 5 seconds. VPS values appear when your SSH env vars are set.
              </p>
            </div>

            <div className="flex gap-3">
              <ActionButton onClick={() => window.location.reload()} disabled={loading}>
                Refresh
              </ActionButton>
              <ActionButton onClick={() => window.close()}>Close</ActionButton>
            </div>
          </div>
        </section>

        {error ? <section className="panel-shell p-5 text-red-300">{error}</section> : null}

        <div className="grid flex-1 gap-6 xl:grid-cols-2">
          <SpecPanel
            title="Local PC"
            subtitle={loading ? "Loading..." : `Updated ${specs?.at || "--:--:--"}`}
            data={specs?.local}
            entries={[
              ["Host", specs?.local?.host],
              ["Platform", specs?.local?.platform],
              ["CPU", specs?.local?.cpuModel],
              ["Cores", specs?.local?.cores],
              ["CPU usage", specs?.local?.cpuUsage],
              ["Memory", joinPair(specs?.local?.memoryUsed, specs?.local?.memoryTotal)],
              ["Uptime", specs?.local?.uptime],
              ["User", specs?.local?.user]
            ]}
          />

          <SpecPanel
            title="VPS"
            subtitle={loading ? "Polling..." : specs?.vps?.available ? "Connected" : "Unavailable"}
            data={specs?.vps}
            entries={[
              ["Host", specs?.vps?.host],
              ["Platform", specs?.vps?.platform],
              ["CPU", specs?.vps?.cpuModel],
              ["Cores", specs?.vps?.cores],
              ["Memory", joinPair(specs?.vps?.memoryUsed, specs?.vps?.memoryTotal)],
              ["Disk", joinPair(specs?.vps?.diskUsed, specs?.vps?.diskTotal)],
              ["Uptime", specs?.vps?.uptime],
              ["Status", specs?.vps?.available ? "Ready" : specs?.vps?.reason]
            ]}
          />
        </div>
      </div>
    </main>
  );
}

function SpecPanel({ title, subtitle, data, entries }) {
  return (
    <section className="panel-shell p-5">
      <div className="mb-4">
        <p className="text-xs uppercase tracking-[0.35em] text-slate-400">{title}</p>
        <h2 className="mt-1 text-2xl font-semibold text-white">{subtitle}</h2>
      </div>

      {!data ? (
        <div className="rounded-2xl border border-dashed border-white/10 bg-black/25 px-4 py-4 text-slate-400">
          Waiting for telemetry...
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {entries.map(([label, value]) => (
            <div key={`${title}-${label}`} className="rounded-2xl border border-white/8 bg-black/25 px-4 py-4">
              <p className="text-[11px] uppercase tracking-[0.3em] text-slate-500">{label}</p>
              <p className="mt-3 text-sm leading-6 text-slate-100">{value || "--"}</p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
