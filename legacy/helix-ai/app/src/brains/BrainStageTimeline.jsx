import { Bot, CheckCheck, ClipboardList, Hammer, ShieldCheck } from "lucide-react";
import { StatusBadge } from "@/components/ide/chrome.jsx";

const stageIconByKey = {
  planning: ClipboardList,
  building: Hammer,
  reviewing: ShieldCheck,
  final: CheckCheck
};

const toneByStatus = {
  idle: "neutral",
  running: "accent",
  completed: "success"
};

const toneByRole = {
  planner: "warning",
  builder: "accent",
  critic: "neutral",
  contender: "accent",
  judge: "warning"
};

function stageOwner(stage, brains) {
  if (stage === "planning") {
    return brains.find((brain) => brain.role === "planner");
  }

  if (stage === "building") {
    return brains.find((brain) => brain.role === "builder");
  }

  if (stage === "reviewing") {
    return brains.find((brain) => brain.role === "critic");
  }

  return null;
}

export default function BrainStageTimeline({ brains = [], stages = [], modelStatus = "idle" }) {
  return (
    <div className="space-y-4">
      <div className="grid gap-3 xl:grid-cols-3">
        {brains.map((brain) => (
          <div key={brain.id || brain.label} className="rounded-[22px] border border-white/8 bg-black/20 p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-white">{brain.label}</p>
                <p className="mt-1 text-xs text-slate-400">{brain.model}</p>
              </div>
              <StatusBadge tone={toneByRole[brain.role] || "neutral"}>
                {brain.role || "brain"}
              </StatusBadge>
            </div>
            <div className="mt-4 flex items-center gap-2 text-sm text-slate-300">
              <Bot className="h-4 w-4 text-red-200" />
              <span>{brain.persona || "Focused, product-grade output only."}</span>
            </div>
          </div>
        ))}
      </div>

      {stages.length ? (
        <div className="grid gap-3">
          {stages.map((stage) => {
            const Icon = stageIconByKey[stage.stage] || ClipboardList;
            const owner = stageOwner(stage.stage, brains);
            const showPulse =
              stage.status === "running" || (stage.stage === "final" && modelStatus === "running");

            return (
              <div
                key={stage.stage}
                className="rounded-[22px] border border-white/8 bg-black/20 px-4 py-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-3">
                    <div className="mt-0.5 rounded-2xl border border-white/8 bg-white/5 p-2 text-red-100">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-medium text-white">{stage.label}</p>
                        {owner ? <p className="text-xs text-slate-500">{owner.label}</p> : null}
                      </div>
                      <p className="mt-1 text-sm text-slate-300">
                        {stage.summary || `${stage.label} is standing by.`}
                      </p>
                    </div>
                  </div>
                  <StatusBadge tone={toneByStatus[stage.status] || "neutral"} pulse={showPulse}>
                    {stage.status}
                  </StatusBadge>
                </div>

                {stage.details?.length ? (
                  <div className="mt-3 grid gap-2">
                    {stage.details.map((detail) => (
                      <div
                        key={`${stage.stage}-${detail}`}
                        className="rounded-2xl border border-white/6 bg-white/4 px-3 py-2 text-sm text-slate-300"
                      >
                        {detail}
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
