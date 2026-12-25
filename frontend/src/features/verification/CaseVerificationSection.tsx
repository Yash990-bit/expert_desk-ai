import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { extractApiError } from "../../services/api";
import {
  getLatestVerificationApi,
  getVerificationRunApi,
  runCaseVerificationApi,
} from "../../services/verificationApi";
import type { VerificationRuleStatus } from "../../types/verification";

const RULE_STATUS_STYLE: Record<VerificationRuleStatus, string> = {
  PASS: "bg-[#dcf5e7] text-[#0f5c54]",
  FAIL: "bg-[#f9e4e2] text-[#9b2c25]",
  NEEDS_REVIEW: "bg-[#fef0d7] text-[#92400e]",
  INSUFFICIENT_EVIDENCE: "bg-[#efe9df] text-[#5e554a]",
  NOT_APPLICABLE: "bg-[#f7f4ee] text-[#7b7266]",
};

function formatRuleStatus(status: string): string {
  switch (status) {
    case "PASS":
      return "Passed";
    case "FAIL":
      return "Mismatch";
    case "NEEDS_REVIEW":
      return "Needs Review";
    case "INSUFFICIENT_EVIDENCE":
      return "Missing Proof";
    case "NOT_APPLICABLE":
      return "Not Applicable";
    default: {
      const lower = status.replace(/_/g, " ").toLowerCase();
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    }
  }
}

function cleanTechnicalCopy(text: string): string {
  return text
    .replace(/\bclaimed_amount\b/g, "claimed amount")
    .replace(/\bpolicy_start_date\b/g, "policy start date")
    .replace(/\bpolicy_end_date\b/g, "policy end date")
    .replace(/\bincident_date\b/g, "accident date")
    .replace(/\bvehicle_registration_number\b/g, "vehicle number")
    .replace(/\bMOTOR_INSURANCE_POLICY\b/g, "Motor Policy")
    .replace(/\bREPAIR_INVOICE_OR_ESTIMATE\b/g, "Repair Bill / Estimate")
    .replace(/\bCLAIM_FORM\b/g, "Claim Form")
    .replace(/\bCOMPLETED\b/g, "processed")
    .replace(/\bFAILED\b/g, "failed")
    .replace(/\bprocessing_status=/g, "status: ")
    .replace(/\bINSUFFICIENT_EVIDENCE\b/g, "missing proof");
}

function formatSourceType(sourceType: string): string {
  switch (sourceType) {
    case "EXTRACTION":
      return "From PDF";
    case "DOCUMENT_STATUS":
      return "File Status";
    case "CASE_METADATA":
      return "Case Info";
    case "RETRIEVAL":
      return "Policy Match";
    default:
      return sourceType.replace(/_/g, " ");
  }
}

function formatFieldName(fieldName: string): string {
  const lower = fieldName.replace(/_/g, " ").toLowerCase();
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

function truncateText(text: string, maxLen = 120): string {
  const cleaned = cleanTechnicalCopy(text).trim();
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, maxLen).trimEnd()}…`;
}

/** Top-down car facing downward for the vertical verification rail. */
function DownwardCarIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 28 44"
      fill="none"
      className="h-11 w-7 drop-shadow-[0_6px_12px_rgba(22,46,38,0.28)]"
    >
      {/* Wheels */}
      <rect x="1" y="7" width="3.5" height="7" rx="1.5" fill="#162e26" />
      <rect x="23.5" y="7" width="3.5" height="7" rx="1.5" fill="#162e26" />
      <rect x="1" y="30" width="3.5" height="7" rx="1.5" fill="#162e26" />
      <rect x="23.5" y="30" width="3.5" height="7" rx="1.5" fill="#162e26" />
      {/* Body */}
      <rect
        x="4"
        y="2"
        width="20"
        height="40"
        rx="7.5"
        fill="#0f5c54"
        stroke="#162e26"
        strokeWidth="1.6"
      />
      {/* Cabin */}
      <rect x="7" y="12" width="14" height="17" rx="4" fill="#162e26" />
      {/* Front & Rear Windshields */}
      <path d="M8 24 L20 24 L18 30 L10 30 Z" fill="#d8ed9e" opacity="0.95" />
      <path d="M8.5 13 L19.5 13 L18 9.5 L10 9.5 Z" fill="#d8ed9e" opacity="0.55" />
      {/* Bright Headlights (bottom = front) */}
      <rect x="6" y="38.5" width="4.5" height="2.5" rx="1" fill="#d8ed9e" />
      <rect x="17.5" y="38.5" width="4.5" height="2.5" rx="1" fill="#d8ed9e" />
    </svg>
  );
}

export function CaseVerificationSection({ caseId }: { caseId: string }) {
  const queryClient = useQueryClient();
  const [selectedRunId, setSelectedRunId] = useState<string | null>(null);
  const [resultsExpanded, setResultsExpanded] = useState(false);
  const [runError, setRunError] = useState<string | null>(null);
  const [animatingRunId, setAnimatingRunId] = useState<string | null>(null);
  const [revealedCount, setRevealedCount] = useState<number>(0);
  const roadContainerRef = useRef<HTMLDivElement | null>(null);
  const roadFillRef = useRef<HTMLDivElement | null>(null);
  const carRef = useRef<HTMLDivElement | null>(null);

  const latestQuery = useQuery({
    queryKey: ["case-verification", caseId],
    queryFn: () => getLatestVerificationApi(caseId),
  });

  const historicalQuery = useQuery({
    queryKey: ["case-verification-run", caseId, selectedRunId],
    queryFn: () => getVerificationRunApi(caseId, selectedRunId!),
    enabled: Boolean(selectedRunId),
  });

  const runMutation = useMutation({
    mutationFn: () => runCaseVerificationApi(caseId),
    onSuccess: async (createdRun) => {
      setRunError(null);
      setSelectedRunId(createdRun.id);
      setResultsExpanded(true);

      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduced) {
        setAnimatingRunId(null);
        setRevealedCount(createdRun.results.length);
      } else {
        setAnimatingRunId(createdRun.id);
        setRevealedCount(1);
      }

      await queryClient.invalidateQueries({ queryKey: ["case-verification", caseId] });
      await queryClient.invalidateQueries({
        queryKey: ["case-verification-run", caseId, createdRun.id],
      });
    },
    onError: (err) => {
      setAnimatingRunId(null);
      setRunError(extractApiError(err, "Failed to run verification."));
    },
  });

  const activeRun = selectedRunId
    ? historicalQuery.data ?? latestQuery.data?.latest_run
    : latestQuery.data?.latest_run;

  const history = latestQuery.data?.history ?? [];

  // Butter-smooth 60fps downward car drive using direct DOM refs (zero React re-render jitter)
  useEffect(() => {
    if (!animatingRunId || !activeRun || activeRun.id !== animatingRunId) return;
    const total = activeRun.results.length;
    if (total === 0) return;

    const durationMs = 2400;
    const startTime = performance.now();
    let rafId = 0;
    let lastRevealed = 1;

    const tick = (now: number) => {
      const raw = Math.min(1, (now - startTime) / durationMs);
      const eased =
        raw < 0.5 ? 2 * raw * raw : 1 - Math.pow(-2 * raw + 2, 2) / 2;
      const pct = Math.max(2, Math.min(98, eased * 100));

      if (roadFillRef.current) {
        roadFillRef.current.style.height = `${pct}%`;
      }
      if (carRef.current) {
        carRef.current.style.top = `calc(${pct}% - 22px)`;
      }

      const nextRevealed = Math.max(1, Math.ceil(eased * total));
      if (nextRevealed !== lastRevealed) {
        lastRevealed = nextRevealed;
        setRevealedCount(nextRevealed);
      }

      const container = roadContainerRef.current;
      if (container) {
        const rect = container.getBoundingClientRect();
        const carDocY = window.scrollY + rect.top + eased * rect.height;
        const targetY = carDocY - window.innerHeight * 0.52;
        if (targetY > window.scrollY) {
          const smoothedY =
            window.scrollY + (targetY - window.scrollY) * 0.16;
          window.scrollTo(0, smoothedY);
        }
      }

      if (raw < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        setRevealedCount(total);
        setAnimatingRunId(null);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [animatingRunId, activeRun]);

  const isAnimatingDown = Boolean(
    animatingRunId && activeRun && activeRun.id === animatingRunId
  );

  const totalResults = activeRun?.results.length ?? 0;
  const visibleRulesCount = isAnimatingDown ? revealedCount : totalResults;

  return (
    <section className="space-y-6 rounded-3xl border border-[#1f1b16]/10 bg-white p-6 sm:p-7 shadow-[0_8px_28px_rgba(31,27,22,0.04)]">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-medium text-[#162e26]">
            8-Rule Verification
          </h2>
          <p className="mt-1 text-xs text-[#7b7266]">
            Checks your uploaded documents across eight rules to support human review.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {history.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {history.slice(0, 3).map((h) => {
                const isSelected =
                  resultsExpanded && (selectedRunId ?? activeRun?.id) === h.id;
                return (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => {
                      setAnimatingRunId(null);
                      setSelectedRunId(h.id);
                      setResultsExpanded((prev) =>
                        (selectedRunId ?? activeRun?.id) === h.id ? !prev : true
                      );
                    }}
                    className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                      isSelected
                        ? "bg-[#162e26] text-white"
                        : "bg-[#f7f4ee] text-[#5e554a] hover:bg-[#efe9df]"
                    }`}
                  >
                    Run #{h.run_number}
                  </button>
                );
              })}
            </div>
          )}

          <button
            type="button"
            disabled={runMutation.isPending}
            onClick={() => runMutation.mutate()}
            className="inline-flex h-10 items-center gap-2 rounded-full bg-[#0f5c54] px-5 text-sm font-medium text-white transition-colors hover:bg-[#0b4842] disabled:opacity-60"
          >
            {runMutation.isPending ? "Checking Rules..." : "Run Verification"}
          </button>
        </div>
      </div>

      {runError && (
        <div className="rounded-2xl border border-[#b94a48]/25 bg-[#fdf2f2] px-4 py-3 text-xs font-medium text-[#9b2c25]">
          {runError}
        </div>
      )}

      {latestQuery.isLoading && (
        <p className="text-sm text-[#5e554a]">Loading verification results...</p>
      )}

      {!latestQuery.isLoading && !activeRun && !runMutation.isPending && (
        <div className="rounded-2xl border border-dashed border-[#1f1b16]/20 bg-[#fdfbf7] p-6 text-center text-sm text-[#5e554a]">
          No verification runs yet. Click{" "}
          <span className="font-semibold text-[#162e26]">Run Verification</span> to check all 8 rules.
        </div>
      )}

      {!latestQuery.isLoading && activeRun && !resultsExpanded && !runMutation.isPending && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed border-[#1f1b16]/15 bg-[#fdfbf7] px-5 py-4 text-xs text-[#5e554a]">
          <span>
            Saved run available: <strong className="text-[#162e26]">Run #{activeRun.run_number}</strong>{" "}
            ({new Date(activeRun.started_at).toLocaleString()}). Click{" "}
            <strong className="text-[#162e26]">Run Verification</strong> for a fresh check.
          </span>
          <button
            type="button"
            onClick={() => setResultsExpanded(true)}
            className="rounded-full border border-[#1f1b16]/15 bg-white px-3.5 py-1.5 font-medium text-[#162e26] transition-colors hover:bg-[#efe9df]"
          >
            View Saved Run #{activeRun.run_number}
          </button>
        </div>
      )}

      {/* Pending Banner while API runs */}
      {runMutation.isPending && (
        <div className="flex items-center gap-3 rounded-2xl border border-[#0f5c54]/20 bg-[#e6f5ec]/50 px-4 py-3 text-xs font-medium text-[#162e26]">
          <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-[#0f5c54]" />
          <span>Starting 8-rule verification drive...</span>
        </div>
      )}

      {activeRun && resultsExpanded && (
        <div className="space-y-5">
          {activeRun.summary && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-6">
              <div className="rounded-2xl bg-[#f7f4ee] p-3.5">
                <p className="text-[11px] font-medium text-[#7b7266]">Overall</p>
                <p className="mt-1 text-xs font-semibold text-[#162e26]">
                  {formatRuleStatus(activeRun.summary.overall_status)}
                </p>
              </div>
              <div className="rounded-2xl bg-[#f7f4ee] p-3.5">
                <p className="text-[11px] font-medium text-[#7b7266]">Total Rules</p>
                <p className="mt-1 font-display text-2xl font-semibold text-[#162e26]">
                  {activeRun.summary.total_rules}
                </p>
              </div>
              <div className="rounded-2xl bg-[#dcf5e7]/70 p-3.5">
                <p className="text-[11px] font-medium text-[#0f5c54]">Passed</p>
                <p className="mt-1 font-display text-2xl font-semibold text-[#0f5c54]">
                  {activeRun.summary.passed}
                </p>
              </div>
              <div className="rounded-2xl bg-[#f9e4e2]/70 p-3.5">
                <p className="text-[11px] font-medium text-[#9b2c25]">Failed</p>
                <p className="mt-1 font-display text-2xl font-semibold text-[#9b2c25]">
                  {activeRun.summary.failed}
                </p>
              </div>
              <div className="rounded-2xl bg-[#fef0d7]/80 p-3.5">
                <p className="text-[11px] font-medium text-[#92400e]">Needs Review</p>
                <p className="mt-1 font-display text-2xl font-semibold text-[#92400e]">
                  {activeRun.summary.needs_review}
                </p>
              </div>
              <div className="rounded-2xl bg-[#efe9df] p-3.5">
                <p className="text-[11px] font-medium text-[#5e554a]">Missing Proof</p>
                <p className="mt-1 font-display text-2xl font-semibold text-[#162e26]">
                  {activeRun.summary.insufficient_evidence}
                </p>
              </div>
            </div>
          )}

          {/* Vertical Car Road + Progressive Rules List */}
          <div ref={roadContainerRef} className="relative pl-14">
            {/* Vertical Road Track */}
            <div
              aria-hidden="true"
              className="absolute bottom-5 left-4 top-5 w-4 overflow-hidden rounded-full border border-[#1f1b16]/10 bg-[#efe9df]"
            >
              <div
                ref={roadFillRef}
                className="w-full rounded-full bg-[#0f5c54]"
                style={{ height: isAnimatingDown ? "2%" : "100%" }}
              />
            </div>

            {/* Downward Driving Car — only shown while actively running */}
            {isAnimatingDown && (
              <div
                ref={carRef}
                aria-hidden="true"
                className="pointer-events-none absolute left-[10px] z-20 will-change-[top]"
                style={{ top: "calc(2% - 22px)" }}
              >
                <DownwardCarIcon />
              </div>
            )}

            <div className="space-y-3">
              {activeRun.results.map((res, idx) => {
                const isRevealed = !isAnimatingDown || idx < visibleRulesCount;
                const isCarHere = isAnimatingDown && idx === visibleRulesCount - 1;

                return (
                  <div
                    key={res.id}
                    className={`relative space-y-2 overflow-hidden break-words rounded-2xl border p-4 transition-colors duration-300 ${
                      !isRevealed
                        ? "border-transparent bg-[#f7f4ee]/40 opacity-20"
                        : isCarHere
                          ? "border-[#0f5c54]/45 bg-[#fdfbf7] shadow-[0_8px_24px_rgba(15,92,84,0.08)] opacity-100"
                          : "border-[#1f1b16]/10 bg-[#fdfbf7] opacity-100"
                    }`}
                  >
                    {/* Checkpoint Dot on the Road */}
                    <span
                      aria-hidden="true"
                      className={`absolute -left-[39px] top-5 h-3 w-3 rounded-full border-2 border-white transition-colors duration-200 ${
                        isRevealed ? "bg-[#0f5c54]" : "bg-[#d6cec2]"
                      }`}
                    />

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold text-[#162e26]">
                        {res.rule_name}
                      </h3>
                      <span
                        className={`inline-flex items-center rounded-full px-3 py-0.5 text-xs font-semibold ${
                          RULE_STATUS_STYLE[res.status]
                        }`}
                      >
                        {formatRuleStatus(res.status)}
                      </span>
                    </div>

                    <p className="text-sm text-[#1f1b16]">
                      {cleanTechnicalCopy(res.explanation)}
                    </p>
                    <p className="text-xs text-[#5e554a]">
                      <span className="font-semibold text-[#162e26]">What we check:</span>{" "}
                      {cleanTechnicalCopy(res.expected_condition)}
                    </p>

                    {res.evidence_items.length > 0 && (
                      <div className="mt-2 space-y-1.5 overflow-hidden rounded-xl border border-[#1f1b16]/8 bg-white p-3">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-[#5e554a]">
                          Supporting Proof ({res.evidence_items.length})
                        </p>
                        <ul className="space-y-1.5 text-xs text-[#1f1b16]">
                          {res.evidence_items.map((ev) => (
                            <li
                              key={ev.id}
                              className="break-words leading-relaxed"
                            >
                              <span className="inline-block rounded-md bg-[#efe9df] px-1.5 py-0.5 text-[10px] font-semibold text-[#162e26]">
                                {formatSourceType(ev.source_type)}
                              </span>{" "}
                              {ev.original_filename && (
                                <span className="font-medium text-[#162e26]">
                                  {ev.original_filename}
                                </span>
                              )}
                              {ev.page_number !== null && ` (Page ${ev.page_number})`}
                              {ev.field_name && ` · ${formatFieldName(ev.field_name)}`}
                              {ev.observed_value && `: "${truncateText(ev.observed_value, 90)}"`}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
