import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { MotionPathPlugin } from "gsap/MotionPathPlugin";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger, MotionPathPlugin);

interface CarJourneySectionProps {
  onExplore: () => void;
}

interface StageSpec {
  id: string;
  num: string;
  shortLabel: string;
  tag: string;
  headline: string;
  narrative: string;
  checkpointDesktop: { x: number; y: number };
  checkpointMobile: { x: number; y: number };
}

const STAGES: StageSpec[] = [
  {
    id: "arrival",
    num: "01",
    shortLabel: "Document Arrival",
    tag: "STAGE 01 · DOCLING INGESTION",
    headline: "Every Claim Begins With a Story.",
    narrative:
      "Insurance claims arrive as scattered documents. ExpertDesk AI brings them together and extracts the information needed for a structured review.",
    checkpointDesktop: { x: 95, y: 245 },
    checkpointMobile: { x: 56, y: 60 },
  },
  {
    id: "retrieval",
    num: "02",
    shortLabel: "Hybrid Retrieval",
    tag: "STAGE 02 · QDRANT + BM25 + RRF",
    headline: "Finding the Right Evidence Matters.",
    narrative:
      "ExpertDesk AI combines semantic and keyword retrieval to find relevant policy evidence instead of relying on vague matches.",
    checkpointDesktop: { x: 285, y: 105 },
    checkpointMobile: { x: 24, y: 220 },
  },
  {
    id: "verification",
    num: "03",
    shortLabel: "8 Python Rules",
    tag: "STAGE 03 · DETERMINISTIC VERIFICATION",
    headline: "Evidence Must Pass the Rules.",
    narrative:
      "Before AI generates a report, deterministic Python rules validate critical claim information and identify inconsistencies.",
    checkpointDesktop: { x: 475, y: 245 },
    checkpointMobile: { x: 56, y: 380 },
  },
  {
    id: "analysis",
    num: "04",
    shortLabel: "Grounded AI",
    tag: "STAGE 04 · REVERSE GROUNDING CHECK",
    headline: "AI That Must Prove Its Answers.",
    narrative:
      "ExpertDesk AI uses grounded language models to prepare explanations backed by retrieved policy clauses and validated claim information.",
    checkpointDesktop: { x: 665, y: 105 },
    checkpointMobile: { x: 24, y: 540 },
  },
  {
    id: "review",
    num: "05",
    shortLabel: "Human Decision",
    tag: "STAGE 05 · HUMAN-IN-THE-LOOP SIGN-OFF",
    headline: "Technology Assists. Humans Decide.",
    narrative:
      "Senior reviewers inspect the grounded report, evidence references, and rule outcomes before making the final claim decision.",
    checkpointDesktop: { x: 835, y: 215 },
    checkpointMobile: { x: 56, y: 700 },
  },
];

const DESKTOP_ROAD_PATH =
  "M 55 248 C 155 248, 200 105, 285 105 C 370 105, 390 245, 475 245 C 560 245, 580 105, 665 105 C 745 105, 775 215, 865 215";

const MOBILE_ROAD_PATH =
  "M 56 32 C 56 110, 24 140, 24 220 C 24 300, 56 310, 56 380 C 56 460, 24 470, 24 540 C 24 620, 56 640, 56 728";

const EIGHT_RULES = [
  { name: "Policy Number Consistency", status: "PASS" as const },
  { name: "Vehicle Registration Match", status: "NEEDS_REVIEW" as const },
  { name: "Date Window Validity", status: "PASS" as const },
  { name: "Invoice Amount Check", status: "NEEDS_REVIEW" as const },
  { name: "Required Docs Present", status: "PASS" as const },
  { name: "Claimant Identity Match", status: "PASS" as const },
  { name: "Duplicate Claim Guard", status: "PASS" as const },
  { name: "Coverage Limit Check", status: "FAIL" as const },
];

function statusStyle(status: "PASS" | "NEEDS_REVIEW" | "FAIL") {
  if (status === "PASS") {
    return "border-[#0f5c54]/25 bg-[#0f5c54]/10 text-[#0f5c54]";
  }
  if (status === "NEEDS_REVIEW") {
    return "border-[#b45309]/25 bg-[#b45309]/10 text-[#b45309]";
  }
  return "border-[#b91c1c]/25 bg-[#b91c1c]/10 text-[#b91c1c]";
}

/** Illustrated top-down modern car aligned to SVG road tangents. */
function IllustratedCar() {
  return (
    <g>
      {/* Ground shadow */}
      <ellipse cx="0" cy="4" rx="22" ry="11" fill="#1f1b16" opacity="0.16" />
      {/* Wheels */}
      <g className="car-wheel" transform="translate(-11, -10)">
        <rect x="-4" y="-2" width="8" height="4" rx="1.5" fill="#1f1b16" />
      </g>
      <g className="car-wheel" transform="translate(11, -10)">
        <rect x="-4" y="-2" width="8" height="4" rx="1.5" fill="#1f1b16" />
      </g>
      <g className="car-wheel" transform="translate(-11, 10)">
        <rect x="-4" y="-2" width="8" height="4" rx="1.5" fill="#1f1b16" />
      </g>
      <g className="car-wheel" transform="translate(11, 10)">
        <rect x="-4" y="-2" width="8" height="4" rx="1.5" fill="#1f1b16" />
      </g>
      {/* Main car body */}
      <rect
        x="-21"
        y="-10"
        width="42"
        height="20"
        rx="7"
        fill="#0f5c54"
        stroke="#162e26"
        strokeWidth="1.5"
      />
      {/* Roof / cabin */}
      <rect
        x="-9"
        y="-7.5"
        width="18"
        height="15"
        rx="4"
        fill="#162e26"
      />
      {/* Windshield & rear glass */}
      <path d="M 4 -6.5 L 10 -5.5 L 10 5.5 L 4 6.5 Z" fill="#d8ed9e" opacity="0.92" />
      <path d="M -6 -6 L -10 -5 L -10 5 L -6 6 Z" fill="#d8ed9e" opacity="0.55" />
      {/* Headlights */}
      <rect x="18.5" y="-7.5" width="2.5" height="3.5" rx="1" fill="#d8ed9e" />
      <rect x="18.5" y="4" width="2.5" height="3.5" rx="1" fill="#d8ed9e" />
    </g>
  );
}

/** Stage-specific visual diagram panel synchronized with active checkpoint. */
function StageVisualPanel({
  stageIndex,
  onExplore,
}: {
  stageIndex: number;
  onExplore: () => void;
}) {
  if (stageIndex === 0) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between border-b border-[#1f1b16]/10 pb-3">
          <span className="font-mono text-xs font-medium text-[#0f5c54]">
            DOCLING STRUCTURED INTAKE
          </span>
          <span className="rounded-md border border-[#1f1b16]/10 bg-[#efe9df] px-2 py-0.5 font-mono text-[11px] text-[#1f1b16]">
            4 PDFs → Case Intake
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          {[
            { name: "Policy Schedule", meta: "POL-88421 · p.1–12" },
            { name: "Claim Form", meta: "CLM-2026-041 · p.1–3" },
            { name: "Repair Invoice", meta: "₹48,500 · Garage" },
            { name: "Police Report", meta: "FIR-902 · Verified" },
          ].map((doc, idx) => (
            <div
              key={doc.name}
              className="rounded-xl border border-[#1f1b16]/10 bg-[#f7f4ee] p-3 transition-transform duration-300"
              style={{ transitionDelay: `${idx * 40}ms` }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#1f1b16]">{doc.name}</span>
                <span className="h-2 w-2 rounded-full bg-[#0f5c54]" />
              </div>
              <div className="mt-1 font-mono text-[11px] text-[#5e554a]">{doc.meta}</div>
            </div>
          ))}
        </div>
        <div className="flex items-center justify-between rounded-xl border border-[#0f5c54]/20 bg-[#d8ed9e]/35 px-3.5 py-2.5 text-xs text-[#162e26]">
          <span className="font-medium">Case Intake Hub</span>
          <span className="font-mono text-[11px]">Tables + Fields Extracted</span>
        </div>
      </div>
    );
  }

  if (stageIndex === 1) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between border-b border-[#1f1b16]/10 pb-3">
          <span className="font-mono text-xs font-medium text-[#0f5c54]">
            CONVERGING RETRIEVAL PATHS
          </span>
          <span className="rounded-md border border-[#1f1b16]/10 bg-[#efe9df] px-2 py-0.5 font-mono text-[11px] text-[#1f1b16]">
            MRR 1.000 · Hit@5 100%
          </span>
        </div>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div className="rounded-xl border border-[#1f1b16]/10 bg-[#f7f4ee] p-3">
            <div className="font-mono text-[11px] font-medium text-[#0f5c54]">
              01 · QDRANT VECTOR SEARCH
            </div>
            <div className="mt-1 text-xs font-medium text-[#1f1b16]">BAAI/bge-small-en-v1.5</div>
            <div className="mt-1 text-[11px] text-[#5e554a]">Top-20 semantic policy clauses</div>
          </div>
          <div className="rounded-xl border border-[#1f1b16]/10 bg-[#f7f4ee] p-3">
            <div className="font-mono text-[11px] font-medium text-[#0f5c54]">
              02 · BM25 + RRF RERANKER
            </div>
            <div className="mt-1 text-xs font-medium text-[#1f1b16]">ms-marco-MiniLM-L-6-v2</div>
            <div className="mt-1 text-[11px] text-[#5e554a]">Exact IDs + clause reranking</div>
          </div>
        </div>
        <div className="rounded-xl border border-[#1f1b16]/10 bg-[#fdfbf7] p-3 space-y-1.5">
          <div className="flex items-center justify-between font-mono text-[11px] text-[#0f5c54]">
            <span>Evidence Hub · Section 4.2</span>
            <span>motor_policy.pdf · p.4</span>
          </div>
          <p className="text-xs leading-relaxed text-[#5e554a]">
            “Collision repair coverage applies up to insured declared value subject to deductible verification.”
          </p>
        </div>
      </div>
    );
  }

  if (stageIndex === 2) {
    return (
      <div className="space-y-3.5">
        <div className="flex items-center justify-between border-b border-[#1f1b16]/10 pb-3">
          <span className="font-mono text-xs font-medium text-[#0f5c54]">
            8 DETERMINISTIC PYTHON RULES
          </span>
          <span className="rounded-md border border-[#1f1b16]/10 bg-[#efe9df] px-2 py-0.5 font-mono text-[11px] text-[#1f1b16]">
            Evidence Hub Validated
          </span>
        </div>
        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
          {EIGHT_RULES.map((rule) => (
            <div
              key={rule.name}
              className="flex items-center justify-between gap-2 rounded-lg border border-[#1f1b16]/10 bg-[#f7f4ee] px-2.5 py-2"
            >
              <span className="truncate text-[11px] font-medium text-[#1f1b16]">{rule.name}</span>
              <span
                className={`shrink-0 rounded border px-1.5 py-0.5 font-mono text-[10px] font-medium ${statusStyle(
                  rule.status
                )}`}
              >
                {rule.status}
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (stageIndex === 3) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between border-b border-[#1f1b16]/10 pb-3">
          <span className="font-mono text-xs font-medium text-[#0f5c54]">
            GROUNDED LLM + REVERSE CHECK
          </span>
          <span className="rounded-md border border-[#0f5c54]/25 bg-[#d8ed9e] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#162e26]">
            0 Unsupported Claims
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-xl border border-[#1f1b16]/10 bg-[#f7f4ee] p-3">
            <div className="font-mono text-[11px] text-[#5e554a]">OPEN-SOURCE MODELS</div>
            <div className="mt-1 text-xs font-medium text-[#1f1b16]">Qwen2.5 &amp; Llama-3.3</div>
          </div>
          <div className="rounded-xl border border-[#1f1b16]/10 bg-[#f7f4ee] p-3">
            <div className="font-mono text-[11px] text-[#5e554a]">CLOSED CONTEXT</div>
            <div className="mt-1 text-xs font-medium text-[#1f1b16]">
              Rules + Retrieved Snippets
            </div>
          </div>
        </div>
        <div className="rounded-xl border border-[#0f5c54]/20 bg-[#f7f4ee] p-3 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-medium text-[#162e26]">
            <span>Reverse Grounding Check</span>
            <span className="font-mono text-[11px] text-[#0f5c54]">PASSED</span>
          </div>
          <p className="text-[11px] text-[#5e554a]">
            Every number, policy ID, and decision boundary is verified against source evidence before display.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between border-b border-[#1f1b16]/10 pb-3">
        <span className="font-mono text-xs font-medium text-[#0f5c54]">
          SENIOR REVIEWER SIGN-OFF
        </span>
        <span className="rounded-md border border-[#1f1b16]/10 bg-[#efe9df] px-2 py-0.5 font-mono text-[11px] text-[#1f1b16]">
          Human-in-the-Loop
        </span>
      </div>
      <div className="rounded-xl border border-[#1f1b16]/10 bg-[#f7f4ee] p-3.5 space-y-2">
        <div className="text-xs font-semibold text-[#162e26]">
          From Documents to Decisions — With Confidence.
        </div>
        <p className="text-[11px] leading-relaxed text-[#5e554a]">
          Grounded Claim Report, exact evidence references, and all 8 rule outcomes are inspected by an authorized Senior Reviewer — AI never auto-approves or auto-rejects.
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <span className="font-mono text-[11px] text-[#5e554a]">
          Decision Control: Human Reviewer
        </span>
        <button
          type="button"
          onClick={onExplore}
          className="h-9 rounded-full bg-[#0f5c54] px-4 text-xs font-medium text-white transition-colors hover:bg-[#0b4842]"
        >
          Explore ExpertDesk AI &rarr;
        </button>
      </div>
    </div>
  );
}

/** Cinematic scroll-driven 5-stage car journey across ExpertDesk AI. */
export function CarJourneySection({ onExplore }: CarJourneySectionProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const pinStageRef = useRef<HTMLDivElement | null>(null);
  const desktopCarRef = useRef<SVGGElement | null>(null);
  const desktopRoadFillRef = useRef<SVGPathElement | null>(null);
  const mobileTrackRef = useRef<HTMLDivElement | null>(null);
  const mobileCarRef = useRef<SVGGElement | null>(null);
  const mobileRoadFillRef = useRef<SVGPathElement | null>(null);

  const [activeStage, setActiveStage] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mediaQuery.matches);
    if (mediaQuery.matches) return;

    const mm = gsap.matchMedia();

    const ctx = gsap.context(() => {
      mm.add("(min-width: 1024px)", () => {
        const roadFill = desktopRoadFillRef.current;
        const car = desktopCarRef.current;
        const pinEl = pinStageRef.current;
        if (!roadFill || !car || !pinEl) return;

        const pathLength = roadFill.getTotalLength();
        gsap.set(roadFill, {
          strokeDasharray: pathLength,
          strokeDashoffset: pathLength,
        });

        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: pinEl,
            start: "top 76px",
            end: "+=2800",
            pin: true,
            scrub: 0.65,
            anticipatePin: 1,
            invalidateOnRefresh: true,
            onUpdate: (self) => {
              const idx = Math.min(4, Math.floor(self.progress * 4.999));
              setActiveStage(idx);
            },
          },
        });

        tl.to(
          car,
          {
            motionPath: {
              path: "#claim-road-desktop",
              align: "#claim-road-desktop",
              alignOrigin: [0.5, 0.5],
              autoRotate: true,
            },
            ease: "none",
            duration: 1,
          },
          0
        )
          .to(
            roadFill,
            {
              strokeDashoffset: 0,
              ease: "none",
              duration: 1,
            },
            0
          )
          .to(
            car.querySelectorAll(".car-wheel"),
            {
              rotation: 720,
              transformOrigin: "center center",
              ease: "none",
              duration: 1,
            },
            0
          );
      });

      mm.add("(max-width: 1023px)", () => {
        const roadFill = mobileRoadFillRef.current;
        const car = mobileCarRef.current;
        const trackEl = mobileTrackRef.current;
        if (!roadFill || !car || !trackEl) return;

        const pathLength = roadFill.getTotalLength();
        gsap.set(roadFill, {
          strokeDasharray: pathLength,
          strokeDashoffset: pathLength,
        });

        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: trackEl,
            start: "top 65%",
            end: "bottom 65%",
            scrub: 0.6,
            invalidateOnRefresh: true,
            onUpdate: (self) => {
              const idx = Math.min(4, Math.floor(self.progress * 4.999));
              setActiveStage(idx);
            },
          },
        });

        tl.to(
          car,
          {
            motionPath: {
              path: "#claim-road-mobile",
              align: "#claim-road-mobile",
              alignOrigin: [0.5, 0.5],
              autoRotate: true,
            },
            ease: "none",
            duration: 1,
          },
          0
        ).to(
          roadFill,
          {
            strokeDashoffset: 0,
            ease: "none",
            duration: 1,
          },
          0
        );
      });
    }, sectionRef);

    return () => {
      mm.revert();
      ctx.revert();
    };
  }, []);

  const currentStage = STAGES[activeStage];

  return (
    <section
      ref={sectionRef}
      id="claim-journey"
      aria-label="ExpertDesk AI Claim Journey"
      className="border-b border-[#1f1b16]/10 bg-[#f7f4ee]"
    >
      <div
        ref={pinStageRef}
        className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:py-14"
      >
        {/* Top Journey Header + Live 01/05 Counter */}
        <div className="flex flex-wrap items-end justify-between gap-4 pb-6">
          <div className="space-y-1.5">
            <div className="font-mono text-xs font-medium text-[#0f5c54]">
              INTERACTIVE CLAIM JOURNEY
            </div>
            <h2 className="font-display text-3xl font-medium tracking-[-0.02em] text-[#1f1b16] sm:text-4xl">
              Follow one claim from arrival to human sign-off
            </h2>
          </div>
          <div className="flex items-center gap-3">
            <span className="rounded-full border border-[#1f1b16]/12 bg-[#fdfbf7] px-3.5 py-1.5 font-mono text-xs font-medium text-[#162e26] tabular-nums">
              {currentStage.num} / 05
            </span>
          </div>
        </div>

        {/* Desktop Pinned Road + Stage Narrative Split */}
        <div className="hidden lg:grid lg:grid-cols-12 lg:items-center lg:gap-8">
          {/* Winding SVG Road Scene */}
          <div className="lg:col-span-7 rounded-3xl border border-[#1f1b16]/10 bg-[#fdfbf7] p-6 shadow-[0_14px_36px_rgba(31,27,22,0.05)]">
            <svg
              viewBox="0 0 920 330"
              className="w-full h-auto overflow-visible"
              role="img"
              aria-label="Five-stage motor insurance claim road map"
            >
              {/* Subtle ledger grid lines */}
              <defs>
                <pattern
                  id="journey-dot-grid"
                  width="24"
                  height="24"
                  patternUnits="userSpaceOnUse"
                >
                  <circle cx="2" cy="2" r="1" fill="#1f1b16" opacity="0.08" />
                </pattern>
              </defs>
              <rect x="0" y="0" width="920" height="330" rx="18" fill="url(#journey-dot-grid)" />

              {/* Road base & shoulder */}
              <path
                d={DESKTOP_ROAD_PATH}
                fill="none"
                stroke="#efe9df"
                strokeWidth="42"
                strokeLinecap="round"
              />
              <path
                id="claim-road-desktop"
                d={DESKTOP_ROAD_PATH}
                fill="none"
                stroke="#162e26"
                strokeOpacity="0.18"
                strokeWidth="24"
                strokeLinecap="round"
              />
              {/* Progressively drawn active road line */}
              <path
                ref={desktopRoadFillRef}
                d={DESKTOP_ROAD_PATH}
                fill="none"
                stroke="#0f5c54"
                strokeWidth="4"
                strokeDasharray={reducedMotion ? undefined : "8 8"}
                strokeLinecap="round"
              />

              {/* 5 Checkpoints */}
              {STAGES.map((stage, idx) => {
                const isActive = idx === activeStage;
                const isDone = idx < activeStage;
                const { x, y } = stage.checkpointDesktop;
                const labelAbove = y < 180;
                return (
                  <g
                    key={stage.id}
                    transform={`translate(${x}, ${y})`}
                    className="cursor-pointer"
                    onClick={() => setActiveStage(idx)}
                  >
                    {isActive && (
                      <circle r="22" fill="#d8ed9e" opacity="0.55" />
                    )}
                    <circle
                      r="14"
                      fill={isDone || isActive ? "#0f5c54" : "#fdfbf7"}
                      stroke={isDone || isActive ? "#162e26" : "#1f1b16"}
                      strokeOpacity={isDone || isActive ? 1 : 0.3}
                      strokeWidth="2"
                    />
                    <text
                      textAnchor="middle"
                      dy="4"
                      fontSize="10"
                      fontFamily="IBM Plex Mono, monospace"
                      fontWeight="600"
                      fill={isDone || isActive ? "#fdfbf7" : "#5e554a"}
                    >
                      {isDone ? "✓" : stage.num}
                    </text>
                    <text
                      textAnchor="middle"
                      y={labelAbove ? -24 : 30}
                      fontSize="11"
                      fontWeight={isActive ? "600" : "500"}
                      fill={isActive ? "#162e26" : "#5e554a"}
                    >
                      {stage.shortLabel}
                    </text>
                  </g>
                );
              })}

              {/* Single Consistent Illustrated Car */}
              <g
                ref={desktopCarRef}
                transform={
                  reducedMotion
                    ? `translate(${currentStage.checkpointDesktop.x}, ${currentStage.checkpointDesktop.y})`
                    : "translate(55, 248)"
                }
              >
                <IllustratedCar />
              </g>
            </svg>

            {/* Checkpoint Quick Selector */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#1f1b16]/10 pt-3.5">
              {STAGES.map((stage, idx) => (
                <button
                  key={stage.id}
                  type="button"
                  onClick={() => setActiveStage(idx)}
                  className={`rounded-full px-3 py-1 font-mono text-[11px] transition-colors ${
                    idx === activeStage
                      ? "bg-[#0f5c54] text-white"
                      : idx < activeStage
                        ? "bg-[#d8ed9e]/60 text-[#162e26]"
                        : "bg-[#efe9df]/70 text-[#5e554a] hover:bg-[#efe9df]"
                  }`}
                >
                  {stage.num} {stage.shortLabel}
                </button>
              ))}
            </div>
          </div>

          {/* Active Stage Narrative + Interactive Visual Card */}
          <div className="lg:col-span-5 space-y-5">
            <div className="rounded-3xl border border-[#1f1b16]/10 bg-[#fdfbf7] p-6 shadow-[0_14px_36px_rgba(31,27,22,0.05)] space-y-4">
              <div className="font-mono text-[11px] font-medium text-[#0f5c54]">
                {currentStage.tag}
              </div>
              <h3 className="font-display text-2xl font-medium tracking-[-0.015em] text-[#1f1b16]">
                {currentStage.headline}
              </h3>
              <p className="text-sm leading-relaxed text-[#5e554a]">
                {currentStage.narrative}
              </p>
              <div className="pt-2">
                <StageVisualPanel stageIndex={activeStage} onExplore={onExplore} />
              </div>
            </div>
          </div>
        </div>

        {/* Mobile Vertical Winding Journey */}
        <div
          ref={mobileTrackRef}
          className="relative grid grid-cols-12 gap-3 lg:hidden overflow-hidden"
        >
          <div className="col-span-3 flex justify-center">
            <svg
              viewBox="0 0 80 760"
              className="h-full w-16 overflow-visible"
              aria-hidden="true"
            >
              <path
                d={MOBILE_ROAD_PATH}
                fill="none"
                stroke="#efe9df"
                strokeWidth="22"
                strokeLinecap="round"
              />
              <path
                id="claim-road-mobile"
                d={MOBILE_ROAD_PATH}
                fill="none"
                stroke="#162e26"
                strokeOpacity="0.18"
                strokeWidth="12"
                strokeLinecap="round"
              />
              <path
                ref={mobileRoadFillRef}
                d={MOBILE_ROAD_PATH}
                fill="none"
                stroke="#0f5c54"
                strokeWidth="3"
                strokeLinecap="round"
              />
              <g
                ref={mobileCarRef}
                transform={
                  reducedMotion
                    ? `translate(${currentStage.checkpointMobile.x}, ${currentStage.checkpointMobile.y})`
                    : "translate(56, 32)"
                }
              >
                <IllustratedCar />
              </g>
            </svg>
          </div>

          <div className="col-span-9 space-y-4">
            {STAGES.map((stage, idx) => {
              const isActive = idx === activeStage;
              return (
                <div
                  key={stage.id}
                  onClick={() => setActiveStage(idx)}
                  className={`rounded-2xl border p-4 space-y-2.5 transition-colors ${
                    isActive
                      ? "border-[#0f5c54]/35 bg-[#fdfbf7] shadow-xs"
                      : "border-[#1f1b16]/10 bg-[#fdfbf7]/70"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] font-medium text-[#0f5c54]">
                      {stage.num} / 05 · {stage.shortLabel}
                    </span>
                  </div>
                  <h3 className="font-display text-lg font-medium text-[#1f1b16]">
                    {stage.headline}
                  </h3>
                  <p className="text-xs leading-relaxed text-[#5e554a]">
                    {stage.narrative}
                  </p>
                  {isActive && (
                    <div className="pt-2">
                      <StageVisualPanel stageIndex={idx} onExplore={onExplore} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
