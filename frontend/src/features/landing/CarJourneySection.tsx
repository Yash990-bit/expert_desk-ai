import { useLayoutEffect, useRef, useState } from "react";
import gsap from "gsap";
import { MotionPathPlugin } from "gsap/MotionPathPlugin";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger, MotionPathPlugin);

interface CarJourneySectionProps {
  onExplore: () => void;
}

interface StageAccent {
  stroke: string;
  halo: string;
  sceneBg: string;
  pillBg: string;
  pillText: string;
  cardClass: string;
}

interface StageSpec {
  id: string;
  num: string;
  shortLabel: string;
  tag: string;
  headline: string;
  narrative: string;
  checkpointX: number;
  checkpointY: number;
  mobileY: number;
  mobileX: number;
  accent: StageAccent;
}

const TRACK_WIDTH = 2200;

const STAGES: StageSpec[] = [
  {
    id: "arrival",
    num: "01",
    shortLabel: "Document Arrival",
    tag: "STAGE 01 · DOCUMENT READING",
    headline: "Every Claim Begins With a Story.",
    narrative:
      "Insurance claims arrive as scattered PDFs. ExpertDesk AI gathers every file and pulls out key details like dates, vehicle numbers, and repair amounts.",
    checkpointX: 200,
    checkpointY: 120,
    mobileX: 56,
    mobileY: 60,
    accent: {
      stroke: "#0f5c54",
      halo: "#d8ed9e",
      sceneBg: "#eff5f1",
      pillBg: "bg-[#e6f5ec]",
      pillText: "text-[#0f5c54]",
      cardClass: "border-[#0f5c54]/35 bg-[#fdfbf7]",
    },
  },
  {
    id: "retrieval",
    num: "02",
    shortLabel: "Policy Search",
    tag: "STAGE 02 · SMART POLICY SEARCH",
    headline: "Finding the Right Evidence Matters.",
    narrative:
      "ExpertDesk AI searches both by meaning and exact policy terms to surface the exact clause and page number that applies to the claim.",
    checkpointX: 650,
    checkpointY: 60,
    mobileX: 24,
    mobileY: 220,
    accent: {
      stroke: "#4338ca",
      halo: "#ece9fc",
      sceneBg: "#f2f0fa",
      pillBg: "bg-[#ece9fc]",
      pillText: "text-[#4338ca]",
      cardClass: "border-[#4338ca]/30 bg-[#faf9ff]",
    },
  },
  {
    id: "verification",
    num: "03",
    shortLabel: "8 Automatic Checks",
    tag: "STAGE 03 · AUTOMATIC RULE CHECKS",
    headline: "Evidence Must Pass the Rules.",
    narrative:
      "Before any summary is written, eight clear verification rules automatically check policy numbers, dates, vehicle details, and repair bills for mismatches.",
    checkpointX: 1100,
    checkpointY: 125,
    mobileX: 56,
    mobileY: 380,
    accent: {
      stroke: "#b45309",
      halo: "#fef0d7",
      sceneBg: "#fbf4e8",
      pillBg: "bg-[#fef0d7]",
      pillText: "text-[#92400e]",
      cardClass: "border-[#d97706]/35 bg-[#fffdf8]",
    },
  },
  {
    id: "analysis",
    num: "04",
    shortLabel: "Verified AI Summary",
    tag: "STAGE 04 · SOURCE-CHECKED AI",
    headline: "AI That Must Prove Its Answers.",
    narrative:
      "Our AI writes a clear summary using only what is in your files — every number and policy detail is double-checked against the source before you see it.",
    checkpointX: 1550,
    checkpointY: 60,
    mobileX: 24,
    mobileY: 540,
    accent: {
      stroke: "#0f5c54",
      halo: "#d8ed9e",
      sceneBg: "#eff6e9",
      pillBg: "bg-[#d8ed9e]/75",
      pillText: "text-[#162e26]",
      cardClass: "border-[#0f5c54]/35 bg-[#f7fbf2]",
    },
  },
  {
    id: "review",
    num: "05",
    shortLabel: "Human Decision",
    tag: "STAGE 05 · FINAL HUMAN REVIEW",
    headline: "Technology Assists. Humans Decide.",
    narrative:
      "Senior reviewers inspect the summary, page citations, and rule results before making the final claim decision.",
    checkpointX: 2000,
    checkpointY: 110,
    mobileX: 56,
    mobileY: 700,
    accent: {
      stroke: "#162e26",
      halo: "#d8ed9e",
      sceneBg: "#eaf1ec",
      pillBg: "bg-[#162e26]",
      pillText: "text-[#d8ed9e]",
      cardClass: "border-[#162e26] bg-[#f4f8f5]",
    },
  },
];

// Wide continuous winding S-road across all 5 horizontal stations
const DESKTOP_ROAD_PATH =
  "M 60 120 C 130 120, 150 120, 200 120 C 350 120, 480 60, 650 60 C 820 60, 930 125, 1100 125 C 1270 125, 1380 60, 1550 60 C 1720 60, 1850 110, 2000 110 C 2070 110, 2110 110, 2140 110";

const MOBILE_ROAD_PATH =
  "M 56 32 C 56 110, 24 140, 24 220 C 24 300, 56 310, 56 380 C 56 460, 24 470, 24 540 C 24 620, 56 640, 56 728";

const EIGHT_RULES = [
  { name: "Policy Number Match", status: "PASS" as const },
  { name: "Vehicle Number Match", status: "CHECK" as const },
  { name: "Accident Date Check", status: "PASS" as const },
  { name: "Repair Bill vs Estimate", status: "CHECK" as const },
  { name: "All Required PDFs", status: "PASS" as const },
  { name: "Owner Name Match", status: "PASS" as const },
  { name: "Duplicate Claim Check", status: "PASS" as const },
  { name: "Policy Limit Check", status: "FLAG" as const },
];

function statusStyle(status: "PASS" | "CHECK" | "FLAG") {
  if (status === "PASS") {
    return "border-[#0f5c54]/25 bg-[#0f5c54]/10 text-[#0f5c54]";
  }
  if (status === "CHECK") {
    return "border-[#b45309]/25 bg-[#b45309]/10 text-[#b45309]";
  }
  return "border-[#b91c1c]/25 bg-[#b91c1c]/10 text-[#b91c1c]";
}

/** Illustrated top-down modern car aligned to SVG road tangents. */
function IllustratedCar() {
  return (
    <g>
      <ellipse cx="0" cy="5" rx="26" ry="13" fill="#1f1b16" opacity="0.18" />
      <g className="car-wheel" transform="translate(-13, -12)">
        <rect x="-5" y="-2.5" width="10" height="5" rx="2" fill="#1f1b16" />
      </g>
      <g className="car-wheel" transform="translate(13, -12)">
        <rect x="-5" y="-2.5" width="10" height="5" rx="2" fill="#1f1b16" />
      </g>
      <g className="car-wheel" transform="translate(-13, 12)">
        <rect x="-5" y="-2.5" width="10" height="5" rx="2" fill="#1f1b16" />
      </g>
      <g className="car-wheel" transform="translate(13, 12)">
        <rect x="-5" y="-2.5" width="10" height="5" rx="2" fill="#1f1b16" />
      </g>
      <rect
        x="-25"
        y="-12"
        width="50"
        height="24"
        rx="8"
        fill="#0f5c54"
        stroke="#162e26"
        strokeWidth="1.75"
      />
      <rect x="-11" y="-9" width="22" height="18" rx="5" fill="#162e26" />
      <path d="M 5 -7.5 L 12 -6.5 L 12 6.5 L 5 7.5 Z" fill="#d8ed9e" opacity="0.94" />
      <path d="M -7 -7 L -12 -6 L -12 6 L -7 7 Z" fill="#d8ed9e" opacity="0.55" />
      <rect x="22" y="-9" width="3" height="4" rx="1" fill="#d8ed9e" />
      <rect x="22" y="5" width="3" height="4" rx="1" fill="#d8ed9e" />
    </g>
  );
}

/** Inline stage visual mounted directly at each checkpoint along the road. */
function StageScene({
  stageIndex,
  onExplore,
}: {
  stageIndex: number;
  onExplore: () => void;
}) {
  if (stageIndex === 0) {
    return (
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-2">
          {[
            { name: "Policy Schedule", meta: "POL-88421 · p.1–12" },
            { name: "Claim Form", meta: "CLM-2026-041" },
            { name: "Repair Invoice", meta: "₹48,500 · Garage" },
            { name: "Police Report", meta: "FIR-902 · Verified" },
          ].map((doc) => (
            <div
              key={doc.name}
              className="rounded-xl border border-[#1f1b16]/10 bg-[#f7f4ee] px-3 py-2"
            >
              <div className="text-xs font-medium text-[#1f1b16]">{doc.name}</div>
              <div className="font-mono text-[10px] text-[#5e554a]">{doc.meta}</div>
            </div>
          ))}
        </div>
        <div className="flex items-center justify-between rounded-xl border border-[#0f5c54]/20 bg-[#d8ed9e]/40 px-3 py-2 text-xs text-[#162e26]">
          <span className="font-medium">All 4 PDFs → Claim Folder</span>
          <span className="font-mono text-[10px]">Dates &amp; Amounts Ready</span>
        </div>
      </div>
    );
  }

  if (stageIndex === 1) {
    return (
      <div className="space-y-2.5">
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-xl border border-[#1f1b16]/10 bg-[#f7f4ee] p-2.5">
            <div className="font-mono text-[11px] font-medium text-[#0f5c54]">
              MEANING SEARCH
            </div>
            <div className="mt-0.5 text-xs font-medium text-[#1f1b16]">Understands intent</div>
          </div>
          <div className="rounded-xl border border-[#1f1b16]/10 bg-[#f7f4ee] p-2.5">
            <div className="font-mono text-[11px] font-medium text-[#0f5c54]">
              EXACT MATCH
            </div>
            <div className="mt-0.5 text-xs font-medium text-[#1f1b16]">Finds policy clauses</div>
          </div>
        </div>
        <div className="rounded-xl border border-[#1f1b16]/10 bg-[#f7f4ee] p-2.5 text-xs text-[#5e554a]">
          <span className="font-mono text-[11px] font-medium text-[#0f5c54]">
            Policy Proof · Section 4.2 (Page 4):{" "}
          </span>
          Collision repair is covered up to the vehicle&apos;s insured value.
        </div>
      </div>
    );
  }

  if (stageIndex === 2) {
    return (
      <div className="grid grid-cols-2 gap-1.5">
        {EIGHT_RULES.map((rule) => (
          <div
            key={rule.name}
            className="flex items-center justify-between gap-1.5 rounded-lg border border-[#1f1b16]/10 bg-[#f7f4ee] px-2 py-1.5"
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
    );
  }

  if (stageIndex === 3) {
    return (
      <div className="space-y-2.5">
        <div className="flex items-center justify-between rounded-xl border border-[#0f5c54]/25 bg-[#d8ed9e]/75 px-3 py-2">
          <span className="text-xs font-semibold text-[#162e26]">Source Proof Check</span>
          <span className="font-mono text-[11px] font-bold text-[#162e26]">
            0 Unverified Facts
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-xl border border-[#1f1b16]/10 bg-[#f7f4ee] p-2.5">
            <div className="font-mono text-[11px] text-[#5e554a]">AI SUMMARY</div>
            <div className="text-xs font-medium text-[#1f1b16]">Plain-English brief</div>
          </div>
          <div className="rounded-xl border border-[#1f1b16]/10 bg-[#f7f4ee] p-2.5">
            <div className="font-mono text-[11px] text-[#5e554a]">CITATIONS</div>
            <div className="text-xs font-medium text-[#0f5c54]">Backed by your PDFs</div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-[#1f1b16]/10 bg-[#f7f4ee] p-3 space-y-1">
        <div className="text-[13px] font-semibold text-[#162e26]">
          From Documents to Decisions — With Confidence.
        </div>
        <p className="text-xs leading-relaxed text-[#5e554a]">
          Senior Reviewer inspects the grounded report, rule outcomes, and citations before making the final decision.
        </p>
      </div>
      <button
        type="button"
        onClick={onExplore}
        className="h-9 w-full rounded-full bg-[#0f5c54] px-4 text-xs font-medium text-white transition-colors hover:bg-[#0b4842]"
      >
        Explore ExpertDesk AI &rarr;
      </button>
    </div>
  );
}

/** Full-width horizontal scroll-driven 5-stage car journey across ExpertDesk AI. */
export function CarJourneySection({ onExplore }: CarJourneySectionProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const pinStageRef = useRef<HTMLDivElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const desktopCarRef = useRef<SVGGElement | null>(null);
  const desktopRoadShoulderRef = useRef<SVGPathElement | null>(null);
  const desktopRoadTrackRef = useRef<SVGPathElement | null>(null);
  const desktopRoadFillRef = useRef<SVGPathElement | null>(null);

  const mobileTrackRef = useRef<HTMLDivElement | null>(null);
  const mobileCarRef = useRef<SVGGElement | null>(null);
  const mobileRoadFillRef = useRef<SVGPathElement | null>(null);

  const [activeStage, setActiveStage] = useState(0);
  const [reachedStage, setReachedStage] = useState(-1);
  const [overviewMode, setOverviewMode] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useLayoutEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mediaQuery.matches);
    if (mediaQuery.matches) {
      setReachedStage(4);
      setOverviewMode(true);
      return;
    }

    const mm = gsap.matchMedia();

    const ctx = gsap.context(() => {
      mm.add("(min-width: 1024px)", () => {
        const roadShoulder = desktopRoadShoulderRef.current;
        const roadTrack = desktopRoadTrackRef.current;
        const roadFill = desktopRoadFillRef.current;
        const car = desktopCarRef.current;
        const pinEl = pinStageRef.current;
        const trackEl = trackRef.current;
        const viewportEl = viewportRef.current;
        if (!roadShoulder || !roadTrack || !roadFill || !car || !pinEl || !trackEl || !viewportEl) return;

        const pathLength = roadFill.getTotalLength();
        gsap.set([roadShoulder, roadTrack, roadFill], {
          strokeDasharray: pathLength,
          strokeDashoffset: pathLength,
        });

        const getMaxPanX = () =>
          Math.max(0, TRACK_WIDTH - viewportEl.clientWidth);
        const getOverviewScale = () =>
          Math.min(0.68, Math.max(0.52, (viewportEl.clientWidth - 48) / TRACK_WIDTH));
        const getOverviewX = () =>
          Math.max(16, (viewportEl.clientWidth - TRACK_WIDTH * getOverviewScale()) / 2);

        gsap.set(trackEl, { transformOrigin: "left top", scale: 1, x: 0 });

        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: pinEl,
            start: "top 72px",
            end: "+=4200",
            pin: true,
            scrub: 0.75,
            anticipatePin: 1,
            invalidateOnRefresh: true,
            onUpdate: (self) => {
              const driveProgress = Math.min(1, self.progress / 0.82);
              if (driveProgress < 0.04) {
                setReachedStage(-1);
                setActiveStage(0);
                setOverviewMode(false);
                return;
              }
              let idx: number;
              if (driveProgress >= 0.90) idx = 4;
              else if (driveProgress >= 0.70) idx = 3;
              else if (driveProgress >= 0.49) idx = 2;
              else if (driveProgress >= 0.27) idx = 1;
              else idx = 0;
              setReachedStage(idx);
              setActiveStage(idx);
              setOverviewMode(self.progress >= 0.84);
            },
          },
        });

        // Phase 1 (0 -> 0.82): Pan across the 5 checkpoints & drive car along the road
        tl.to(
          trackEl,
          {
            x: () => -getMaxPanX(),
            ease: "none",
            duration: 0.82,
          },
          0
        )
          .to(
            car,
            {
              motionPath: {
                path: "#claim-road-horizontal",
                align: "#claim-road-horizontal",
                alignOrigin: [0.5, 0.5],
                autoRotate: true,
              },
              ease: "none",
              duration: 0.82,
            },
            0
          )
          .to(
            [roadShoulder, roadTrack, roadFill],
            {
              strokeDashoffset: 0,
              ease: "none",
              duration: 0.82,
            },
            0
          )
          .to(
            car.querySelectorAll(".car-wheel"),
            {
              rotation: 1080,
              transformOrigin: "center center",
              ease: "none",
              duration: 0.82,
            },
            0
          )
          // Phase 2 (0.82 -> 1.0): Smooth panoramic zoom-out showing all 5 stages together
          .to(
            trackEl,
            {
              scale: getOverviewScale,
              x: getOverviewX,
              ease: "power2.inOut",
              duration: 0.18,
            },
            0.82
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
              if (self.progress < 0.04) {
                setReachedStage(-1);
                setActiveStage(0);
                return;
              }
              const idx = Math.min(4, Math.floor(self.progress * 4.999));
              setReachedStage(idx);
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
  const sectionBackground =
    reachedStage >= 0 && !overviewMode
      ? STAGES[reachedStage].accent.sceneBg
      : "#f7f4ee";

  return (
    <section
      ref={sectionRef}
      id="claim-journey"
      aria-label="ExpertDesk AI Claim Journey"
      style={{
        backgroundColor: sectionBackground,
        transition: "background-color 600ms ease",
      }}
    >
      <div ref={pinStageRef} className="py-10 lg:py-12">
        {/* Desktop: Full-Width Horizontal Winding Road + 5 Inline Checkpoint Stations */}
        <div
          ref={viewportRef}
          className="relative hidden w-full overflow-hidden lg:block"
        >
          <div
            ref={trackRef}
            style={{ width: `${TRACK_WIDTH}px` }}
            className="relative mx-auto px-8"
          >
            {/* Big Continuous Horizontal Winding SVG Road */}
            <svg
              viewBox={`0 0 ${TRACK_WIDTH} 210`}
              width={TRACK_WIDTH}
              height={210}
              className="block overflow-visible"
              role="img"
              aria-label="Continuous horizontal motor insurance claim road"
            >
              <defs>
                <pattern
                  id="horizontal-dot-grid"
                  width="28"
                  height="28"
                  patternUnits="userSpaceOnUse"
                >
                  <circle cx="2" cy="2" r="1" fill="#1f1b16" opacity="0.09" />
                </pattern>
              </defs>
              <rect
                x="0"
                y="0"
                width={TRACK_WIDTH}
                height="210"
                rx="24"
                fill="url(#horizontal-dot-grid)"
                style={{
                  opacity: reachedStage >= 0 || overviewMode ? 1 : 0,
                  transition: "opacity 300ms ease",
                }}
              />

              {/* Road shoulder + asphalt — drawn progressively only behind the car */}
              <path
                ref={desktopRoadShoulderRef}
                d={DESKTOP_ROAD_PATH}
                fill="none"
                stroke="#efe9df"
                strokeWidth="48"
                strokeLinecap="round"
              />
              <path
                ref={desktopRoadTrackRef}
                id="claim-road-horizontal"
                d={DESKTOP_ROAD_PATH}
                fill="none"
                stroke="#162e26"
                strokeOpacity="0.2"
                strokeWidth="26"
                strokeLinecap="round"
              />
              {/* Progressively drawn active route with stage-reactive color */}
              <path
                ref={desktopRoadFillRef}
                d={DESKTOP_ROAD_PATH}
                fill="none"
                stroke={currentStage.accent.stroke}
                strokeWidth="5"
                strokeLinecap="round"
                style={{ transition: "stroke 450ms ease" }}
              />
              {/* End-of-journey continuous flow pulse when all 5 stages connect */}
              {overviewMode && (
                <path
                  d={DESKTOP_ROAD_PATH}
                  fill="none"
                  stroke="#d8ed9e"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeDasharray="10 14"
                  className="animate-road-flow"
                />
              )}

              {/* 5 Checkpoints along the road — hidden until the car reaches them */}
              {STAGES.map((stage, idx) => {
                const isRevealed = overviewMode || idx <= reachedStage;
                const isActive = !overviewMode && idx === reachedStage;
                const isDone = overviewMode ? idx < 4 : idx < reachedStage;
                return (
                  <g
                    key={stage.id}
                    transform={`translate(${stage.checkpointX}, ${stage.checkpointY}) scale(${isRevealed ? 1 : 0.7})`}
                    style={{
                      opacity: isRevealed ? 1 : 0,
                      transition: "opacity 280ms ease, transform 280ms ease",
                    }}
                  >
                    {isActive && (
                      <circle r="24" fill={stage.accent.halo} opacity="0.85" />
                    )}
                    <circle
                      r="15"
                      fill={isDone || isActive ? stage.accent.stroke : "#fdfbf7"}
                      stroke="#162e26"
                      strokeOpacity={isDone || isActive ? 1 : 0.28}
                      strokeWidth="2"
                      style={{ transition: "fill 350ms ease" }}
                    />
                    <text
                      textAnchor="middle"
                      dy="4"
                      fontSize="11"
                      fontFamily="IBM Plex Mono, monospace"
                      fontWeight="600"
                      fill={isDone || isActive ? "#fdfbf7" : "#5e554a"}
                    >
                      {isDone ? "✓" : stage.num}
                    </text>
                  </g>
                );
              })}

              {/* Illustrated Car driving horizontally across the road */}
              <g
                ref={desktopCarRef}
                transform={
                  reducedMotion
                    ? `translate(${currentStage.checkpointX}, ${currentStage.checkpointY})`
                    : "translate(60, 120)"
                }
                style={{
                  opacity: reachedStage >= 0 || overviewMode ? 1 : 0,
                  transition: "opacity 220ms ease",
                }}
              >
                <IllustratedCar />
              </g>
            </svg>

            {/* 5 Stage Stations — open editorial text (no card box), only active stage visible during drive */}
            <div className="mt-5 grid grid-cols-5 gap-6">
              {STAGES.map((stage, idx) => {
                const isVisible = overviewMode || idx === reachedStage;
                const isActive = !overviewMode && idx === reachedStage;
                return (
                  <div
                    key={stage.id}
                    aria-hidden={!isVisible}
                    className={`px-2 py-2 transition-all duration-500 space-y-3 ${
                      !isVisible
                        ? "pointer-events-none translate-y-3 opacity-0"
                        : "translate-y-0 opacity-100"
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold transition-colors duration-300 ${
                          isActive || overviewMode
                            ? `${stage.accent.pillBg} ${stage.accent.pillText}`
                            : "bg-[#efe9df] text-[#5e554a]"
                        }`}
                      >
                        {stage.tag}
                      </span>
                    </div>
                    <h3 className="font-display text-2xl font-medium tracking-[-0.015em] text-[#162e26]">
                      {stage.headline}
                    </h3>
                    <p className="text-[13px] leading-relaxed text-[#5e554a]">
                      {stage.narrative}
                    </p>
                    <div className="pt-1">
                      <StageScene stageIndex={idx} onExplore={onExplore} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Mobile: Vertical Winding Road + Stages */}
        <div
          ref={mobileTrackRef}
          className="relative grid grid-cols-12 gap-3 px-4 lg:hidden overflow-hidden"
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
                    ? `translate(${currentStage.mobileX}, ${currentStage.mobileY})`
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
                  <div className="font-mono text-[11px] font-medium text-[#0f5c54]">
                    {stage.num} / 05 · {stage.shortLabel}
                  </div>
                  <h3 className="font-display text-lg font-medium text-[#1f1b16]">
                    {stage.headline}
                  </h3>
                  <p className="text-xs leading-relaxed text-[#5e554a]">
                    {stage.narrative}
                  </p>
                  {isActive && (
                    <div className="pt-1">
                      <StageScene stageIndex={idx} onExplore={onExplore} />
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
