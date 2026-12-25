import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { StatusBadge } from "../../components/StatusBadge";
import { extractApiError } from "../../services/api";
import { getDashboardApi } from "../../services/casesApi";
import type { CaseStatus, ClaimCase } from "../../types/case";

type StageFilterKey = "ALL" | "INTAKE" | "PROCESSING" | "REVIEW" | "COMPLETED";

const STAGE_STATUS_MAP: Record<Exclude<StageFilterKey, "ALL">, CaseStatus[]> = {
  INTAKE: ["CREATED", "DOCUMENTS_PENDING"],
  PROCESSING: ["PROCESSING", "ANALYSIS_COMPLETED"],
  REVIEW: ["NEEDS_REVIEW", "ESCALATED"],
  COMPLETED: ["COMPLETED"],
};

function formatStatusLabel(key: string): string {
  const lower = key.replace(/_/g, " ").toLowerCase();
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

function formatSpotlightDate(dateStr: string): string {
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatDaysOld(dateStr: string): string {
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return "";
  const diffMs = Date.now() - parsed.getTime();
  const days = Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
  if (days === 0) return "Today";
  if (days === 1) return "1 day old";
  return `${days} days old`;
}

function getSpotlightStatusStyle(status: string): {
  pill: string;
  dot: string;
} {
  switch (status) {
    case "ESCALATED":
      return {
        pill: "bg-[#f9e4e2] text-[#9b2c25]",
        dot: "bg-[#c55246]",
      };
    case "NEEDS_REVIEW":
      return {
        pill: "bg-[#fef0d7] text-[#92400e]",
        dot: "bg-[#d97706]",
      };
    case "COMPLETED":
      return {
        pill: "bg-[#dcf5e7] text-[#0f5c54]",
        dot: "bg-[#15803d]",
      };
    case "ANALYSIS_COMPLETED":
      return {
        pill: "bg-[#d8ed9e] text-[#162e26]",
        dot: "bg-[#0f5c54]",
      };
    default:
      return {
        pill: "bg-[#efe9df] text-[#162e26]",
        dot: "bg-[#5e554a]",
      };
  }
}

function sortCasesByPriority(cases: ClaimCase[]): ClaimCase[] {
  const priorityOrder: Record<string, number> = {
    ESCALATED: 0,
    NEEDS_REVIEW: 1,
    ANALYSIS_COMPLETED: 2,
    PROCESSING: 3,
    DOCUMENTS_PENDING: 4,
    CREATED: 5,
    COMPLETED: 6,
  };
  return [...cases].sort(
    (a, b) => (priorityOrder[a.status] ?? 99) - (priorityOrder[b.status] ?? 99)
  );
}

function useCarDrive() {
  const [phase, setPhase] = useState<"idle" | "active" | "exiting">("idle");

  const onMouseEnter = () => {
    setPhase("active");
  };

  const onMouseLeave = () => {
    setPhase((prev) => (prev === "active" ? "exiting" : "idle"));
  };

  const onTransitionEnd = () => {
    setPhase((prev) => (prev === "exiting" ? "idle" : prev));
  };

  return { phase, onMouseEnter, onMouseLeave, onTransitionEnd };
}

function NewCasePillButton() {
  const { phase, onMouseEnter, onMouseLeave, onTransitionEnd } = useCarDrive();

  const carTransformClass =
    phase === "active"
      ? "translate-x-0 opacity-100 transition-all duration-300 ease-out"
      : phase === "exiting"
        ? "translate-x-28 opacity-0 transition-all duration-300 ease-in"
        : "-translate-x-8 opacity-0 transition-none";

  return (
    <Link
      to="/cases/new"
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      className={`relative inline-flex h-10 items-center overflow-hidden rounded-full bg-[#0f5c54] pr-5 text-sm font-medium text-white transition-all duration-300 hover:bg-[#0b4842] motion-reduce:transition-none ${
        phase === "active" ? "pl-10" : "pl-5"
      }`}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 28 14"
        fill="none"
        onTransitionEnd={onTransitionEnd}
        className={`pointer-events-none absolute left-3 h-3.5 w-6 motion-reduce:transition-none ${carTransformClass}`}
      >
        <path
          d="M3 9.5H2.2C1.5 9.5 1 9 1 8.3V6.8C1 6.1 1.5 5.5 2.2 5.4L5.5 4.8L8.8 2C9.4 1.5 10.1 1.2 10.9 1.2H17.2C18.2 1.2 19.1 1.6 19.8 2.3L22.2 4.8L25.4 5.5C26.3 5.7 27 6.5 27 7.4V8.3C27 9 26.5 9.5 25.8 9.5H24.6"
          stroke="#d8ed9e"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d="M9.5 9.5H18.5" stroke="#d8ed9e" strokeWidth="1.5" strokeLinecap="round" />
        <circle cx="6.5" cy="10" r="2.2" fill="#d8ed9e" />
        <circle cx="21.5" cy="10" r="2.2" fill="#d8ed9e" />
      </svg>
      <span>+ New case</span>
    </Link>
  );
}

function NewCaseDashedCard() {
  const { phase, onMouseEnter, onMouseLeave, onTransitionEnd } = useCarDrive();

  const carTransformClass =
    phase === "active"
      ? "translate-x-0 opacity-100 transition-all duration-300 ease-out"
      : phase === "exiting"
        ? "translate-x-64 opacity-0 transition-all duration-350 ease-in"
        : "-translate-x-10 opacity-0 transition-none";

  return (
    <Link
      to="/cases/new"
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      className="relative flex min-h-[156px] flex-col items-center justify-center overflow-hidden rounded-2xl border border-dashed border-[#1f1b16]/20 bg-[#fdfbf7] p-5 text-center transition-colors hover:border-[#0f5c54]/50 hover:bg-white"
    >
      <span className="text-sm font-semibold text-[#162e26]">
        + New case
      </span>
      <span className="mt-1 text-xs text-[#7b7266]">
        Register a motor insurance claim
      </span>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-5 bottom-3 flex items-center"
      >
        <svg
          viewBox="0 0 36 16"
          fill="none"
          onTransitionEnd={onTransitionEnd}
          className={`h-4 w-8 shrink-0 motion-reduce:transition-none ${carTransformClass}`}
        >
          <path
            d="M4 11H3C2.2 11 1.5 10.3 1.5 9.5V7.8C1.5 7 2.1 6.3 2.9 6.1L7 5.3L11.2 2C11.9 1.4 12.8 1.1 13.7 1.1H21.5C22.7 1.1 23.8 1.6 24.6 2.5L27.5 5.4L31.8 6.2C32.9 6.4 33.7 7.4 33.7 8.5V9.5C33.7 10.3 33 11 32.2 11H30.8"
            stroke="#0f5c54"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M11.8 11H23.2" stroke="#0f5c54" strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="8" cy="11.5" r="2.6" fill="#0f5c54" />
          <circle cx="27" cy="11.5" r="2.6" fill="#0f5c54" />
        </svg>
        <div
          className={`ml-2 h-px flex-1 border-b border-dashed border-[#0f5c54]/35 transition-opacity duration-300 ${
            phase === "active" ? "opacity-100" : "opacity-0"
          }`}
        />
      </div>
    </Link>
  );
}

export function DashboardPage() {
  const [stageFilter, setStageFilter] = useState<StageFilterKey>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [spotlightIndex, setSpotlightIndex] = useState(0);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["cases", "dashboard"],
    queryFn: getDashboardApi,
  });

  const orderedSpotlightCases = useMemo(
    () => sortCasesByPriority(data?.recent_cases ?? []),
    [data?.recent_cases]
  );

  const monthlyCounts = useMemo(() => {
    const now = new Date();
    const months: Array<{ key: string; label: string; count: number }> = [];
    for (let i = 5; i >= 0; i -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const label = d.toLocaleDateString("en-US", { month: "short" });
      months.push({ key, label, count: 0 });
    }
    for (const c of data?.recent_cases ?? []) {
      const created = new Date(c.created_at);
      if (Number.isNaN(created.getTime())) continue;
      const key = `${created.getFullYear()}-${String(created.getMonth() + 1).padStart(2, "0")}`;
      const bucket = months.find((m) => m.key === key);
      if (bucket) bucket.count += 1;
    }
    return months;
  }, [data?.recent_cases]);

  if (isLoading) {
    return <p className="text-sm text-[#5e554a]">Loading dashboard...</p>;
  }

  if (isError) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
        {extractApiError(error, "Failed to load dashboard data.")}
      </div>
    );
  }

  if (!data) return null;

  const byStatus = data.by_status;
  const totalCases = Math.max(data.total_cases, 0);

  const intakeCount = (byStatus.CREATED ?? 0) + (byStatus.DOCUMENTS_PENDING ?? 0);
  const processingCount =
    (byStatus.PROCESSING ?? 0) + (byStatus.ANALYSIS_COMPLETED ?? 0);
  const attentionCount = (byStatus.NEEDS_REVIEW ?? 0) + (byStatus.ESCALATED ?? 0);
  const completedCount = byStatus.COMPLETED ?? 0;

  const kpiCards: Array<{
    label: string;
    value: number;
    sub: string;
    filter: StageFilterKey;
    badgeClass: string;
    icon: string;
  }> = [
    {
      label: "Total claims",
      value: data.total_cases,
      sub: "All accessible cases",
      filter: "ALL",
      badgeClass: "bg-[#efe9df] text-[#162e26]",
      icon: "M3 7v10a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-6l-2-2H5a2 2 0 0 0-2 2z",
    },
    {
      label: "Needs attention",
      value: attentionCount,
      sub: "Needs review + escalated",
      filter: "REVIEW",
      badgeClass: "bg-[#fef0d7] text-[#92400e]",
      icon: "M12 9v4m0 4h.01M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z",
    },
    {
      label: "In progress",
      value: intakeCount + processingCount,
      sub: "Intake and processing",
      filter: "PROCESSING",
      badgeClass: "bg-[#ece9fc] text-[#4338ca]",
      icon: "M12 6v6l4 2m6-2a10 10 0 1 1-20 0 10 10 0 0 1 20 0z",
    },
    {
      label: "Completed",
      value: completedCount,
      sub: "Closed claims",
      filter: "COMPLETED",
      badgeClass: "bg-[#e6f5ec] text-[#0f5c54]",
      icon: "M9 12l2 2 4-4m6 2a9 9 0 1 1-18 0 9 9 0 0 1 18 0z",
    },
  ];

  const pipelineStages: Array<{
    key: Exclude<StageFilterKey, "ALL">;
    label: string;
    count: number;
    barClass: string;
    dotClass: string;
  }> = [
    {
      key: "INTAKE",
      label: "Intake & Documents",
      count: intakeCount,
      barClass: "bg-[#7b7266]",
      dotClass: "bg-[#7b7266]",
    },
    {
      key: "PROCESSING",
      label: "Checking & Processing",
      count: processingCount,
      barClass: "bg-[#0f5c54]",
      dotClass: "bg-[#0f5c54]",
    },
    {
      key: "REVIEW",
      label: "Needs Review",
      count: attentionCount,
      barClass: "bg-[#d97706]",
      dotClass: "bg-[#d97706]",
    },
    {
      key: "COMPLETED",
      label: "Completed",
      count: completedCount,
      barClass: "bg-[#15803d]",
      dotClass: "bg-[#15803d]",
    },
  ];

  const safeSpotlightIndex =
    orderedSpotlightCases.length > 0
      ? spotlightIndex % orderedSpotlightCases.length
      : 0;
  const spotlightCase = orderedSpotlightCases[safeSpotlightIndex] ?? null;

  const filteredRecentCases = data.recent_cases.filter((c) => {
    if (stageFilter !== "ALL") {
      const allowed = STAGE_STATUS_MAP[stageFilter];
      if (!allowed.includes(c.status)) return false;
    }
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      c.case_number.toLowerCase().includes(q) ||
      c.title.toLowerCase().includes(q) ||
      c.claimant_name.toLowerCase().includes(q) ||
      c.vehicle_registration_number.toLowerCase().includes(q)
    );
  });

  const attentionCases = data.recent_cases
    .filter((c) => c.status === "NEEDS_REVIEW" || c.status === "ESCALATED")
    .slice(0, 3);

  const maxMonthlyCount = Math.max(1, ...monthlyCounts.map((m) => m.count));

  const toggleStageFilter = (key: StageFilterKey) => {
    setStageFilter((prev) => (prev === key ? "ALL" : key));
  };

  return (
    <div className="space-y-7">
      {/* Top Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <span className="inline-flex items-center rounded-full border border-[#1f1b16]/12 bg-white px-3 py-0.5 font-mono text-[11px] font-medium text-[#5e554a]">
            Workspace Overview
          </span>
          <h1 className="font-display text-3xl font-medium tracking-[-0.02em] text-[#162e26]">
            Claims Dashboard
          </h1>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            to="/cases"
            className="inline-flex h-10 items-center rounded-full border border-[#1f1b16]/15 bg-white px-4 text-sm font-medium text-[#162e26] transition-colors hover:bg-[#efe9df]/60"
          >
            All cases ({data.total_cases})
          </Link>
          <NewCasePillButton />
        </div>
      </div>

      {/* 4 Clean KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpiCards.map((card) => {
          const isSelected = stageFilter === card.filter && card.filter !== "ALL";
          return (
            <button
              key={card.label}
              type="button"
              onClick={() => toggleStageFilter(card.filter)}
              className={`rounded-2xl border bg-white p-5 text-left shadow-[0_6px_20px_rgba(31,27,22,0.03)] transition-colors ${
                isSelected
                  ? "border-[#0f5c54] ring-1 ring-[#0f5c54]/20"
                  : "border-[#1f1b16]/10 hover:border-[#1f1b16]/20"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-[#5e554a]">{card.label}</p>
                <span
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-xl ${card.badgeClass}`}
                >
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={1.7}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-4 w-4"
                  >
                    <path d={card.icon} />
                  </svg>
                </span>
              </div>
              <p className="mt-2 font-display text-3xl font-semibold text-[#162e26]">
                {card.value}
              </p>
              <p className="mt-1 text-xs text-[#7b7266]">{card.sub}</p>
            </button>
          );
        })}
      </div>

      {/* Row 2: Case Spotlight (Left) + Claim Status Breakdown (Right) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
        <div className="lg:col-span-6">
          {spotlightCase ? (
            <SpotlightCaseCard
              claimCase={spotlightCase}
              currentIndex={safeSpotlightIndex}
              totalCount={orderedSpotlightCases.length}
              onPrev={() =>
                setSpotlightIndex((prev) =>
                  prev === 0 ? orderedSpotlightCases.length - 1 : prev - 1
                )
              }
              onNext={() =>
                setSpotlightIndex(
                  (prev) => (prev + 1) % orderedSpotlightCases.length
                )
              }
            />
          ) : (
            <div className="flex h-full flex-col items-center justify-center rounded-3xl border border-[#1f1b16]/10 bg-white p-8 text-center shadow-[0_8px_28px_rgba(31,27,22,0.04)]">
              <p className="font-display text-2xl text-[#162e26]">
                No active claim cases yet
              </p>
              <p className="mt-2 max-w-sm text-sm text-[#5e554a]">
                Create your first motor insurance claim case to start document
                verification.
              </p>
              <Link
                to="/cases/new"
                className="mt-5 inline-flex h-10 items-center rounded-full bg-[#0f5c54] px-5 text-sm font-medium text-white transition-colors hover:bg-[#0b4842]"
              >
                + Create new case
              </Link>
            </div>
          )}
        </div>

        <div className="lg:col-span-6">
          <div className="flex h-full flex-col justify-between rounded-3xl border border-[#1f1b16]/10 bg-white p-6 sm:p-7 shadow-[0_8px_28px_rgba(31,27,22,0.04)]">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-medium text-[#162e26]">
                  Claim Status Breakdown
                </h2>
                <p className="mt-0.5 text-xs text-[#7b7266]">
                  Click a stage to filter cases
                </p>
              </div>
              <div className="rounded-2xl bg-[#f7f4ee] px-4 py-2 text-right">
                <p className="text-[11px] font-medium text-[#5e554a]">Total</p>
                <p className="font-display text-2xl font-semibold leading-tight text-[#162e26]">
                  {data.total_cases}
                </p>
              </div>
            </div>

            <div className="mt-6 space-y-3.5">
              {pipelineStages.map((stage) => {
                const pct =
                  totalCases > 0
                    ? Math.round((stage.count / totalCases) * 100)
                    : 0;
                const isActive = stageFilter === stage.key;
                return (
                  <button
                    key={stage.key}
                    type="button"
                    onClick={() => toggleStageFilter(stage.key)}
                    className={`w-full rounded-xl p-2 text-left transition-colors ${
                      isActive ? "bg-[#f7f4ee]" : "hover:bg-[#f7f4ee]/60"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`h-2.5 w-2.5 shrink-0 rounded-full ${stage.dotClass}`}
                        />
                        <span className="text-sm font-medium text-[#162e26]">
                          {stage.label}
                        </span>
                      </div>
                      <span className="font-mono text-sm font-semibold text-[#162e26]">
                        {stage.count}
                      </span>
                    </div>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#efe9df]">
                      <div
                        className={`h-full rounded-full ${stage.barClass}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Row 3: Recent Cases + Quick Search + New Case Card */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <h2 className="font-display text-2xl font-medium text-[#162e26]">
              Recent Cases
            </h2>
            {stageFilter !== "ALL" && (
              <button
                type="button"
                onClick={() => setStageFilter("ALL")}
                className="inline-flex items-center gap-1 rounded-full bg-[#efe9df] px-3 py-1 text-xs font-medium text-[#162e26] hover:bg-[#e5ddd0]"
              >
                <span>Clear filter</span>
                <span aria-hidden="true">×</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <svg
                aria-hidden="true"
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#7b7266]"
              >
                <circle cx="9" cy="9" r="6" />
                <path d="M13.5 13.5L17 17" strokeLinecap="round" />
              </svg>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Case #, title, claimant or vehicle no."
                className="h-9 w-64 rounded-full border border-[#1f1b16]/12 bg-white pl-8 pr-4 text-xs text-[#1f1b16] placeholder:text-[#7b7266] focus:border-[#0f5c54] focus:outline-none"
              />
            </div>

            <Link
              to="/cases"
              className="text-sm font-medium text-[#0f5c54] hover:underline"
            >
              View all cases →
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredRecentCases.map((c) => (
            <Link
              key={c.id}
              to={`/cases/${c.id}`}
              className="flex flex-col justify-between rounded-2xl border border-[#1f1b16]/10 bg-white p-5 shadow-[0_6px_20px_rgba(31,27,22,0.03)] transition-colors hover:border-[#0f5c54]/35"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-[#0f5c54]">
                    {c.case_number}
                  </span>
                  <StatusBadge status={c.status} />
                </div>
                <div>
                  <h3 className="font-display text-xl font-medium text-[#162e26] line-clamp-1">
                    {c.title}
                  </h3>
                  <p className="mt-1 text-xs text-[#5e554a]">
                    {c.claimant_name} ·{" "}
                    <span className="font-mono">
                      {c.vehicle_registration_number}
                    </span>
                  </p>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-[#1f1b16]/8 pt-3 text-xs text-[#7b7266]">
                <span>{formatSpotlightDate(c.created_at)}</span>
                <span className="font-medium text-[#162e26]">Open →</span>
              </div>
            </Link>
          ))}

          <NewCaseDashedCard />
        </div>
      </div>

      {/* Row 4: Claims per month + Needs your attention */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-3xl border border-[#1f1b16]/10 bg-white p-6 shadow-[0_6px_20px_rgba(31,27,22,0.03)]">
          <h2 className="font-display text-xl font-medium text-[#162e26]">
            Claims per month
          </h2>
          <div className="mt-6 grid grid-cols-6 items-end gap-3 pt-4">
            {monthlyCounts.map((m) => {
              const barHeight =
                m.count > 0 ? Math.max(24, Math.round((m.count / maxMonthlyCount) * 72)) : 4;
              return (
                <div key={m.key} className="flex flex-col items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-[#162e26]">
                    {m.count}
                  </span>
                  <div className="flex h-20 w-full items-end justify-center">
                    <div
                      className={`w-8 rounded-t-lg ${
                        m.count > 0 ? "bg-[#0f5c54]" : "bg-[#efe9df]"
                      }`}
                      style={{ height: `${barHeight}px` }}
                    />
                  </div>
                  <span className="text-xs text-[#7b7266]">{m.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-3xl border border-[#1f1b16]/10 bg-white p-6 shadow-[0_6px_20px_rgba(31,27,22,0.03)]">
          <h2 className="font-display text-xl font-medium text-[#162e26]">
            Needs your attention
          </h2>

          {attentionCases.length > 0 ? (
            <div className="mt-4 divide-y divide-[#1f1b16]/8">
              {attentionCases.map((c) => (
                <Link
                  key={c.id}
                  to={`/cases/${c.id}`}
                  className="flex items-center justify-between gap-4 py-3.5 first:pt-1 last:pb-1 hover:opacity-80"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#162e26]">
                      {c.title}
                    </p>
                    <p className="mt-0.5 text-xs text-[#7b7266]">
                      {formatStatusLabel(c.status)} ·{" "}
                      {c.assignee?.full_name ?? "Unassigned"} ·{" "}
                      {formatDaysOld(c.created_at)}
                    </p>
                  </div>
                  <span className="shrink-0 text-xs font-semibold text-[#0f5c54]">
                    Review →
                  </span>
                </Link>
              ))}
            </div>
          ) : (
            <p className="mt-4 text-sm text-[#5e554a]">
              No claims are currently waiting for review.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

function SpotlightCaseCard({
  claimCase,
  currentIndex,
  totalCount,
  onPrev,
  onNext,
}: {
  claimCase: ClaimCase;
  currentIndex: number;
  totalCount: number;
  onPrev: () => void;
  onNext: () => void;
}) {
  const statusStyle = getSpotlightStatusStyle(claimCase.status);
  const descriptionText =
    claimCase.description?.trim() ||
    `Motor insurance claim filed by ${claimCase.claimant_name} for vehicle ${claimCase.vehicle_registration_number}.`;

  return (
    <Link
      to={`/cases/${claimCase.id}`}
      className="relative flex h-full w-full flex-col justify-between overflow-hidden rounded-3xl bg-[#162e26] p-6 sm:p-7 text-white shadow-[0_14px_36px_rgba(22,46,38,0.14)]"
    >
      {/* Subtle top-down car inspection blueprint in bottom-right */}
      <svg
        aria-hidden="true"
        viewBox="0 0 260 220"
        fill="none"
        className="pointer-events-none absolute -bottom-4 -right-4 h-48 w-56 opacity-40"
      >
        <g transform="translate(155 128) rotate(24)">
          <rect
            x="-58"
            y="-86"
            width="116"
            height="172"
            rx="10"
            stroke="#3f5d4d"
            strokeWidth="1"
            strokeDasharray="4 4"
          />
          <path d="M-64 -70 V-92 H-42" stroke="#537563" strokeWidth="1.4" />
          <path d="M42 -92 H64 V-70" stroke="#537563" strokeWidth="1.4" />
          <path d="M-64 70 V92 H-42" stroke="#537563" strokeWidth="1.4" />
          <path d="M42 92 H64 V70" stroke="#537563" strokeWidth="1.4" />

          <rect
            x="-34"
            y="-66"
            width="68"
            height="132"
            rx="24"
            fill="#1f3d32"
            fillOpacity="0.65"
            stroke="#658974"
            strokeWidth="1.4"
          />
          <path
            d="M-24 -42 C-10 -50 10 -50 24 -42"
            stroke="#537563"
            strokeWidth="1.1"
          />
          <path
            d="M-24 -26 C-12 -33 12 -33 24 -26 L20 -6 C8 -10 -8 -10 -20 -6 Z"
            fill="#162e26"
            fillOpacity="0.7"
            stroke="#658974"
            strokeWidth="1.2"
          />
          <path
            d="M-20 26 C-8 30 8 30 20 26 L23 43 C10 49 -10 49 -23 43 Z"
            fill="#162e26"
            fillOpacity="0.7"
            stroke="#658974"
            strokeWidth="1.2"
          />
          <rect
            x="-19"
            y="-4"
            width="38"
            height="28"
            rx="8"
            stroke="#537563"
            strokeWidth="1.1"
          />
          <path
            d="M-34 -20 L-41 -17 L-41 -11 L-34 -12"
            stroke="#658974"
            strokeWidth="1.2"
          />
          <path
            d="M34 -20 L41 -17 L41 -11 L34 -12"
            stroke="#658974"
            strokeWidth="1.2"
          />
          <path
            d="M-6 10 L-1.5 14.5 L7 5.5"
            stroke="#7fa289"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
        <path d="M188 70 H232" stroke="#4c6c5b" strokeWidth="1" />
        <circle cx="188" cy="70" r="3" fill="#7c946e" />
        <path d="M218 148 H248" stroke="#4c6c5b" strokeWidth="1" />
        <circle cx="218" cy="148" r="2.5" fill="#7c946e" />
      </svg>

      <div className="relative z-10 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2 font-mono text-[11px] font-medium tracking-[0.16em] text-[#d8ed9e]">
            <svg
              aria-hidden="true"
              viewBox="0 0 16 16"
              className="h-3.5 w-3.5 text-[#d8ed9e]"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.4"
            >
              <path d="M8 1.5L9.6 6.4L14.5 8L9.6 9.6L8 14.5L6.4 9.6L1.5 8L6.4 6.4L8 1.5Z" />
            </svg>
            <span>CASE SPOTLIGHT</span>
          </div>

          <div className="flex items-center gap-2">
            {totalCount > 0 && (
              <div
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                }}
                className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-2.5 py-1 font-mono text-[11px] text-white/80"
              >
                <button
                  type="button"
                  onClick={onPrev}
                  aria-label="Previous spotlight case"
                  className="hover:text-white"
                >
                  ←
                </button>
                <span>
                  {currentIndex + 1} / {totalCount}
                </span>
                <button
                  type="button"
                  onClick={onNext}
                  aria-label="Next spotlight case"
                  className="hover:text-white"
                >
                  →
                </button>
              </div>
            )}

            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${statusStyle.pill}`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${statusStyle.dot}`} />
              {formatStatusLabel(claimCase.status)}
            </span>
          </div>
        </div>

        <div className="space-y-2.5">
          <h2 className="font-display text-3xl sm:text-[34px] font-medium leading-[1.12] tracking-[-0.02em] text-white">
            {claimCase.title}
          </h2>
          <div>
            <span className="inline-flex items-center rounded-md bg-white px-2.5 py-0.5 font-mono text-xs font-semibold text-[#162e26]">
              {claimCase.vehicle_registration_number}
            </span>
          </div>
          <p className="max-w-md text-sm leading-relaxed text-white/80">
            {descriptionText}
          </p>
        </div>

        <div className="border-t border-white/15 pt-4">
          <div className="grid grid-cols-3 gap-3">
            <div>
              <p className="text-[11px] text-white/65">Accident date</p>
              <p className="mt-1 text-xs sm:text-[13px] font-semibold text-white">
                {formatSpotlightDate(claimCase.accident_date)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-white/65">Created by</p>
              <p className="mt-1 truncate text-xs sm:text-[13px] font-semibold text-white">
                {claimCase.creator?.full_name ?? "—"}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-white/65">Assigned to</p>
              <p className="mt-1 truncate text-xs sm:text-[13px] font-semibold text-white">
                {claimCase.assignee?.full_name ?? "Unassigned"}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="relative z-10 mt-5">
        <span className="font-mono text-xs sm:text-[13px] tracking-[0.06em] text-white/75">
          {claimCase.case_number}
        </span>
      </div>
    </Link>
  );
}
