import { useEffect, useLayoutEffect, useState } from "react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { getDashboardApi } from "../../services/casesApi";
import { getLatestVerificationApi } from "../../services/verificationApi";
import { AuthModal, type AuthModalMode } from "../auth/AuthModal";
import { BrandLogo } from "../../components/BrandLogo";
import { CapabilitiesBentoSection } from "./CapabilitiesBentoSection";
import { CarJourneySection } from "./CarJourneySection";
import { PracticePromptsSection } from "./PracticePromptsSection";
import { TeamRolesSection } from "./TeamRolesSection";
import { ThreeStepsSection } from "./ThreeStepsSection";
import { useAuth } from "../auth/AuthContext";

export type PublicSection = "home" | "features" | "how-it-works";

const HERO_CHIPS = [
  "Motor Policy",
  "Claim Form",
  "Repair Bill",
  "Police Report",
  "Policy Check",
  "Car Number",
  "Date Check",
  "Human Review",
] as const;

type HeroChip = (typeof HERO_CHIPS)[number];

const HERO_CHIP_ICONS: Record<HeroChip, string> = {
  "Motor Policy":
    "M12 3l7 3v5c0 4.5-3 8.5-7 10-4-1.5-7-5.5-7-10V6l7-3z",
  "Claim Form":
    "M7 3h7l5 5v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm7 0v5h5M9 13h6M9 17h4",
  "Repair Bill":
    "M6 3h12v18l-3-2-3 2-3-2-3 2V3zm3 5h6M9 12h6",
  "Police Report":
    "M9 4h6l1 2h3a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h3l1-2zm0 9l2 2 4-4",
  "Policy Check":
    "M9 12l2 2 4-4m6 2a9 9 0 1 1-18 0 9 9 0 0 1 18 0z",
  "Car Number":
    "M5 13l1.5-4.5A2 2 0 0 1 8.4 7h7.2a2 2 0 0 1 1.9 1.5L19 13M4 13h16v4a1 1 0 0 1-1 1h-1v-2H6v2H5a1 1 0 0 1-1-1v-4z",
  "Date Check":
    "M8 3v3m8-3v3M4 10h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z",
  "Human Review":
    "M16 19v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1m10-12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0zm3 5l2 2 4-4",
};

const HERO_PREVIEW_DATA: Record<
  HeroChip,
  {
    headerTitle: string;
    question: string;
    rows: { label: string; tag: string; tagClass: string; result: string }[];
    takeaway: string;
  }
> = {
  "Motor Policy": {
    headerTitle: "Policy Coverage",
    question: "Is this accident covered under the policy?",
    rows: [
      {
        label: "Motor Policy · Page 2",
        tag: "policy",
        tagClass: "border-[#0f5c54]/20 bg-[#d8ed9e]/55 text-[#162e26]",
        result: "Covered",
      },
      {
        label: "Deductible · Page 11",
        tag: "clause",
        tagClass: "border-[#6366f1]/25 bg-[#ece9fc] text-[#1f1b16]",
        result: "₹2,000 excess",
      },
    ],
    takeaway:
      "Collision repair is covered up to the insured value with a ₹2,000 deductible.",
  },
  "Claim Form": {
    headerTitle: "Claim Intake",
    question: "Who filed the claim and for which vehicle?",
    rows: [
      {
        label: "Claim Form · Page 1",
        tag: "vehicle",
        tagClass: "border-[#6366f1]/25 bg-[#ece9fc] text-[#1f1b16]",
        result: "KA01MN4455",
      },
      {
        label: "Owner Identity",
        tag: "verified",
        tagClass: "border-[#0f5c54]/20 bg-[#e6f5ec] text-[#162e26]",
        result: "Matched",
      },
    ],
    takeaway:
      "Claim filed for vehicle KA01MN4455 within 24 hours of the incident.",
  },
  "Repair Bill": {
    headerTitle: "Repair Bill Check",
    question: "Does the garage bill match the estimate?",
    rows: [
      {
        label: "Repair Bill · Page 1",
        tag: "invoice",
        tagClass: "border-[#b45309]/25 bg-[#fcefe3] text-[#1f1b16]",
        result: "₹48,500",
      },
      {
        label: "Initial Estimate",
        tag: "review",
        tagClass: "border-[#b45309]/25 bg-amber-50 text-amber-900",
        result: "Needs Review",
      },
    ],
    takeaway:
      "Repair bill is ₹3,500 higher than the initial estimate — flagged for reviewer.",
  },
  "Police Report": {
    headerTitle: "Police Report",
    question: "Was an official police report filed?",
    rows: [
      {
        label: "Police Report · Page 1",
        tag: "FIR-902",
        tagClass: "border-[#0f5c54]/20 bg-[#e6f5ec] text-[#162e26]",
        result: "Verified",
      },
      {
        label: "Incident Location",
        tag: "matched",
        tagClass: "border-[#6366f1]/25 bg-[#ece9fc] text-[#1f1b16]",
        result: "Confirmed",
      },
    ],
    takeaway:
      "Police report confirms the accident date and location match the claim form.",
  },
  "Policy Check": {
    headerTitle: "Policy Validity",
    question: "Was the policy active on the accident date?",
    rows: [
      {
        label: "Policy Number",
        tag: "POL-88421",
        tagClass: "border-[#0f5c54]/20 bg-[#d8ed9e]/55 text-[#162e26]",
        result: "Same on all files",
      },
      {
        label: "Coverage Dates",
        tag: "active",
        tagClass: "border-[#0f5c54]/20 bg-[#e6f5ec] text-[#162e26]",
        result: "Valid",
      },
    ],
    takeaway:
      "Policy was active on the accident date with no coverage gaps.",
  },
  "Car Number": {
    headerTitle: "Vehicle Number",
    question: "Does the car number match everywhere?",
    rows: [
      {
        label: "Motor Policy",
        tag: "plate",
        tagClass: "border-[#6366f1]/25 bg-[#ece9fc] text-[#1f1b16]",
        result: "KA01MN4455",
      },
      {
        label: "Claim Form & Bill",
        tag: "plate",
        tagClass: "border-[#0f5c54]/20 bg-[#e6f5ec] text-[#162e26]",
        result: "KA01MN4455",
      },
    ],
    takeaway:
      "Vehicle registration number matches across all uploaded documents.",
  },
  "Date Check": {
    headerTitle: "Timeline Check",
    question: "Do all dates line up across the files?",
    rows: [
      {
        label: "Accident Date",
        tag: "timeline",
        tagClass: "border-[#0f5c54]/20 bg-[#e6f5ec] text-[#162e26]",
        result: "Within policy",
      },
      {
        label: "Repair & Filing",
        tag: "timeline",
        tagClass: "border-[#6366f1]/25 bg-[#ece9fc] text-[#1f1b16]",
        result: "Consistent",
      },
    ],
    takeaway:
      "Accident, police report, and repair dates follow a valid timeline.",
  },
  "Human Review": {
    headerTitle: "Reviewer Sign-Off",
    question: "Can a Senior Reviewer sign off now?",
    rows: [
      {
        label: "Automatic Approval",
        tag: "guardrail",
        tagClass: "border-[#1f1b16]/12 bg-[#f7f4ee] text-[#5e554a]",
        result: "Disabled",
      },
      {
        label: "Reviewer Action",
        tag: "ready",
        tagClass: "border-[#b45309]/25 bg-amber-50 text-amber-900",
        result: "Waiting for Review",
      },
    ],
    takeaway:
      "1 bill difference flagged. A Senior Reviewer makes the final decision.",
  },
};

export function LandingPage({
  defaultAuthMode,
  section = "home",
}: {
  defaultAuthMode?: AuthModalMode;
  section?: PublicSection;
}) {
  const [selectedHeroChip, setSelectedHeroChip] = useState<HeroChip>("Motor Policy");
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [modalOpen, setModalOpen] = useState(Boolean(defaultAuthMode));
  const [modalMode, setModalMode] = useState<AuthModalMode>(defaultAuthMode ?? "login");
  const [redirectTo, setRedirectTo] = useState("/dashboard");

  const dashboardQuery = useQuery({
    queryKey: ["landing", "live-dashboard"],
    queryFn: getDashboardApi,
    enabled: isAuthenticated && section === "home",
  });

  const latestCase = dashboardQuery.data?.recent_cases?.[0] ?? null;

  const latestVerificationQuery = useQuery({
    queryKey: ["landing", "live-verification", latestCase?.id],
    queryFn: () => getLatestVerificationApi(latestCase!.id),
    enabled: Boolean(isAuthenticated && section === "home" && latestCase?.id),
  });

  const liveRun = latestVerificationQuery.data?.latest_run ?? null;

  useEffect(() => {
    const authParam = searchParams.get("auth");
    const nextParam = searchParams.get("next");
    if (!isAuthenticated && (authParam === "login" || authParam === "register")) {
      setModalMode(authParam);
      setRedirectTo(nextParam && nextParam.startsWith("/") ? nextParam : "/dashboard");
      setModalOpen(true);
    } else if (!isAuthenticated && defaultAuthMode) {
      setModalMode(defaultAuthMode);
      setModalOpen(true);
    }
  }, [searchParams, isAuthenticated, defaultAuthMode]);

  const handleCloseModal = () => {
    setModalOpen(false);
    if (searchParams.has("auth") || searchParams.has("next")) {
      setSearchParams({}, { replace: true });
    }
  };

  const handleProtectedAction = (destination: string, mode: AuthModalMode = "login") => {
    if (isAuthenticated) {
      navigate(destination);
      return;
    }
    setModalMode(mode);
    setRedirectTo(destination);
    setModalOpen(true);
  };

  const scrollToSection = (sectionId: string) => {
    if (window.location.pathname !== "/") {
      navigate("/", { replace: true });
    }
    window.setTimeout(() => {
      document
        .getElementById(sectionId)
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 30);
  };

  useLayoutEffect(() => {
    const STORAGE_KEY = "expertdesk_landing_scroll_y";
    const saved = sessionStorage.getItem(STORAGE_KEY);
    let allowSave = true;
    let rafRestore = 0;

    if (saved !== null) {
      const targetY = Number(saved);
      if (Number.isFinite(targetY) && targetY > 0) {
        allowSave = false;
        ScrollTrigger.refresh();
        window.scrollTo({ top: targetY, behavior: "instant" });
        rafRestore = window.requestAnimationFrame(() => {
          window.scrollTo({ top: targetY, behavior: "instant" });
          allowSave = true;
        });
      }
    }

    let rafId = 0;
    const onScroll = () => {
      if (!allowSave || rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        if (allowSave) {
          sessionStorage.setItem(STORAGE_KEY, String(Math.round(window.scrollY)));
        }
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      if (rafRestore) window.cancelAnimationFrame(rafRestore);
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  const openAuthModal = (mode: AuthModalMode, destination = "/dashboard") => {
    setModalMode(mode);
    setRedirectTo(destination);
    setModalOpen(true);
  };

  return (
    <>
      <div id="top" className="animate-page-fade min-h-screen bg-[#f7f4ee] text-[#1f1b16]">
      {/* Top Floating Pill Navbar */}
      <header className="sticky top-4 z-40 px-4 sm:px-6">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between rounded-full border border-[#1f1b16]/10 bg-white/95 px-2.5 pl-4 shadow-[0_8px_30px_rgba(31,27,22,0.06)] backdrop-blur-md">
          <button
            type="button"
            onClick={() => scrollToSection("top")}
            className="flex items-center"
          >
            <BrandLogo size="sm" />
          </button>

          <nav className="hidden items-center gap-7 text-sm font-medium md:flex">
            <button
              type="button"
              onClick={() => scrollToSection("top")}
              className="text-[#162e26] hover:text-[#0f5c54]"
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => scrollToSection("capabilities-bento")}
              className="text-[#5e554a] hover:text-[#1f1b16]"
            >
              Features
            </button>
            <button
              type="button"
              onClick={() => scrollToSection("three-steps")}
              className="text-[#5e554a] hover:text-[#1f1b16]"
            >
              How It Works
            </button>
          </nav>

          <div className="flex items-center gap-2">
            {isAuthenticated ? (
              <button
                type="button"
                onClick={() => navigate("/dashboard")}
                className="h-9 rounded-full bg-[#0f5c54] px-4 text-sm font-medium text-white transition-colors hover:bg-[#0b4842]"
              >
                Open Dashboard
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => openAuthModal("login", "/dashboard")}
                  className="h-9 rounded-full px-3.5 text-sm font-medium text-[#5e554a] transition-colors hover:text-[#1f1b16]"
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => openAuthModal("register", "/dashboard")}
                  className="h-9 rounded-full bg-[#0f5c54] px-4 text-sm font-medium text-white transition-colors hover:bg-[#0b4842]"
                >
                  Get Started
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* UNIFIED LANDING HOME VIEW */}
      <main>
          <section>
            <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:py-24">
              <div className="space-y-6 lg:col-span-5">
                <h1 className="font-display text-4xl font-semibold leading-[1.06] tracking-[-0.025em] text-[#162e26] sm:text-[50px]">
                  All your claim{" "}
                  <span className="relative inline-block">
                    <span>documents,</span>
                    <span
                      aria-hidden="true"
                      className="mt-1 grid h-1 w-full grid-cols-3 gap-1"
                    >
                      <span className="rounded-full bg-[#6366f1]" />
                      <span className="rounded-full bg-[#0f5c54]" />
                      <span className="rounded-full bg-[#d97706]" />
                    </span>
                  </span>
                  <span className="mt-1 block font-medium text-[#7b7266]">
                    one clear desk.
                  </span>
                </h1>

                {/* Selectable 2x4 Document & Check Chips */}
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {HERO_CHIPS.map((chip) => {
                    const isSelected = selectedHeroChip === chip;
                    return (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => setSelectedHeroChip(chip)}
                        className={`flex items-center gap-2 rounded-xl bg-white px-2.5 py-2 text-xs transition-all ${
                          isSelected
                            ? "border-2 border-[#162e26] font-semibold text-[#162e26] shadow-xs"
                            : "border-2 border-[#1f1b16]/10 font-medium text-[#5e554a] hover:border-[#1f1b16]/25 hover:text-[#1f1b16]"
                        }`}
                      >
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md transition-colors ${
                            isSelected
                              ? "bg-[#0f5c54] text-white"
                              : "bg-[#f7f4ee] text-[#5e554a]"
                          }`}
                        >
                          <svg
                            viewBox="0 0 24 24"
                            className="h-3.5 w-3.5"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.8"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                          >
                            <path d={HERO_CHIP_ICONS[chip]} />
                          </svg>
                        </span>
                        <span className="truncate">{chip}</span>
                      </button>
                    );
                  })}
                </div>

                <p className="max-w-xl text-sm leading-relaxed text-[#5e554a] sm:text-base">
                  Upload your claim PDFs once — policy, claim form, repair bill, and police
                  report. ExpertDesk AI checks every detail, shows exact page proof, and keeps
                  final decisions with your team.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => handleProtectedAction("/dashboard", "register")}
                    className="inline-flex h-11 items-center gap-2 rounded-full bg-[#0f5c54] px-6 text-sm font-medium text-white hover:bg-[#0b4842]"
                  >
                    <span>Get Started</span>
                    <svg
                      viewBox="0 0 16 16"
                      className="h-3.5 w-3.5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.75"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M4.5 11.5 11.5 4.5M6 4.5h5.5V10" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollToSection("three-steps")}
                    className="inline-flex h-11 items-center rounded-full border border-[#1f1b16]/15 bg-[#fdfbf7] px-6 text-sm font-medium text-[#1f1b16] hover:bg-[#efe9df]"
                  >
                    See how it works
                  </button>
                </div>

                <p className="text-[13px] font-medium text-[#5e554a]">
                  Human-in-the-loop review · Never auto-approves or auto-rejects claims.
                </p>
              </div>

              {/* Tactile Desk Mat + Verification Ledger Preview (Live when authenticated, Sample when logged out) */}
              <div className="group relative p-6 sm:p-8 lg:col-span-7">
                {/* Smooth, subtly tilted pastel cards peeking clearly behind the wider white card */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-2 sm:inset-3 -rotate-[3.5deg] -translate-x-3 -translate-y-2 rounded-[26px] border border-[#c7bff0]/80 bg-[#ece9fc]/85 transition-transform duration-500 ease-out group-hover:-rotate-[4.2deg]"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-2 sm:inset-3 rotate-[3deg] translate-x-3 translate-y-1 rounded-[26px] border border-[#ebd0b5]/80 bg-[#fcefe3]/85 transition-transform duration-500 ease-out group-hover:rotate-[3.7deg]"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-2 sm:inset-3 -rotate-[1.2deg] translate-y-3 rounded-[26px] border border-[#b9e0c7]/80 bg-[#e6f5ec]/85 transition-transform duration-500 ease-out group-hover:-rotate-[1.8deg]"
                />

                <div className="relative z-10 rounded-[24px] border border-[#1f1b16]/10 bg-white p-6 sm:p-7 shadow-[0_20px_50px_rgba(31,27,22,0.06)] space-y-5">
                  {/* Top Bar matching clean Switchboard-style header */}
                  <div className="flex items-center justify-between gap-3 border-b border-[#1f1b16]/8 pb-3.5">
                    <span className="text-sm font-semibold tracking-tight text-[#1f1b16]">
                      {isAuthenticated
                        ? "Claims Verification"
                        : HERO_PREVIEW_DATA[selectedHeroChip].headerTitle}
                    </span>
                    <div className="inline-flex items-center gap-2 rounded-xl border border-[#1f1b16]/12 bg-[#f7f4ee] px-3 py-1 text-xs font-medium text-[#1f1b16]">
                      <span className="font-mono text-[11px] text-[#5e554a]">
                        Live Claim Check
                      </span>
                      <span className="flex items-center gap-1" aria-hidden="true">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#6366f1]" />
                        <span className="h-1.5 w-1.5 rounded-full bg-[#0f5c54]" />
                        <span className="h-1.5 w-1.5 rounded-full bg-[#d97706]" />
                      </span>
                    </div>
                  </div>
                  <div className="space-y-4">
                    {isAuthenticated ? (
                      latestCase ? (
                        <>
                          <div className="flex items-center justify-between border-b border-[#1f1b16]/10 pb-4">
                            <div>
                              <div className="font-mono text-xs font-medium text-[#0f5c54] tabular-nums">
                                {latestCase.case_number} · {latestCase.vehicle_registration_number}
                              </div>
                              <div className="mt-0.5 text-sm font-medium text-[#1f1b16]">
                                {latestCase.title}
                              </div>
                            </div>
                            <span className="inline-flex items-center gap-1.5 rounded-md border border-[#1f1b16]/10 bg-[#f7f4ee] px-2.5 py-0.5 text-xs font-medium text-[#1f1b16]">
                              <span className="h-1.5 w-1.5 rounded-full bg-[#0f5c54]" />
                              {liveRun?.overall_status?.replace(/_/g, " ") ??
                                latestCase.status.replace(/_/g, " ")}
                            </span>
                          </div>

                          <div className="space-y-2.5 text-xs">
                            {liveRun && liveRun.results.length > 0 ? (
                              liveRun.results.slice(0, 3).map((r) => (
                                <div
                                  key={r.id}
                                  className="flex items-center justify-between rounded-lg border border-[#1f1b16]/8 bg-[#f7f4ee] px-3.5 py-2.5"
                                >
                                  <div>
                                    <div className="font-medium text-[#1f1b16]">{r.rule_name}</div>
                                    <div className="font-mono text-[11px] text-[#7b7266]">
                                      {r.evidence_items[0]?.original_filename
                                        ? `${r.evidence_items[0].original_filename}${
                                            r.evidence_items[0].page_number != null
                                              ? ` · Page ${r.evidence_items[0].page_number}`
                                              : ""
                                          }`
                                        : r.rule_id}
                                    </div>
                                  </div>
                                  <span
                                    className={`font-mono font-medium ${
                                      r.status === "PASS"
                                        ? "text-emerald-700"
                                        : r.status === "FAIL"
                                          ? "text-red-700"
                                          : "text-amber-700"
                                    }`}
                                  >
                                    {r.status}
                                  </span>
                                </div>
                              ))
                            ) : (
                              <div className="rounded-lg border border-[#1f1b16]/8 bg-[#f7f4ee] px-3.5 py-3 text-xs text-[#5e554a]">
                                No verification run recorded for this case yet. Open the case to
                                upload PDFs and run claim analysis.
                              </div>
                            )}
                          </div>

                          <div className="flex items-center justify-between border-t border-[#1f1b16]/10 pt-3 text-xs text-[#7b7266]">
                            <span>Live data from your workspace</span>
                            <Link
                              to={`/cases/${latestCase.id}`}
                              className="font-medium text-[#0f5c54] hover:underline"
                            >
                              Open Case &rarr;
                            </Link>
                          </div>
                        </>
                      ) : (
                        <div className="space-y-3 py-4 text-center">
                          <div className="text-sm font-medium text-[#1f1b16]">
                            {dashboardQuery.isLoading
                              ? "Loading your latest claim..."
                              : "No cases in your workspace yet"}
                          </div>
                          <p className="text-xs text-[#5e554a]">
                            Create your first motor claim case to upload PDFs and run verification.
                          </p>
                          <Link
                            to="/cases/new"
                            className="inline-flex h-9 items-center rounded-lg bg-[#0f5c54] px-4 text-xs font-medium text-white hover:bg-[#0b4842]"
                          >
                            Create First Case
                          </Link>
                        </div>
                      )
                    ) : (
                      <div
                        key={selectedHeroChip}
                        className="flex min-h-[270px] flex-col justify-between space-y-4"
                      >
                        <div className="space-y-3.5">
                          {/* 1. Question bubble appears first */}
                          <div
                            className="animate-hero-reveal flex justify-end"
                            style={{ animationDelay: "0ms" }}
                          >
                            <span className="rounded-2xl rounded-br-sm border border-[#1f1b16]/8 bg-[#f7f4ee] px-4 py-2.5 text-[13px] font-medium text-[#1f1b16]">
                              {HERO_PREVIEW_DATA[selectedHeroChip].question}
                            </span>
                          </div>

                          {/* 2. Evidence rows stagger in smoothly */}
                          <div className="space-y-2.5 text-[13px]">
                            {HERO_PREVIEW_DATA[selectedHeroChip].rows.map((row, idx) => (
                              <div
                                key={row.label}
                                style={{ animationDelay: `${150 + idx * 90}ms` }}
                                className="animate-hero-reveal flex items-center justify-between rounded-xl border border-[#1f1b16]/10 bg-[#fdfbf7] px-3.5 py-2.5"
                              >
                                <div className="flex items-center gap-2.5">
                                  <span
                                    className={`rounded-md border px-2 py-0.5 font-mono text-[11px] font-medium ${row.tagClass}`}
                                  >
                                    • {row.tag}
                                  </span>
                                  <span className="font-medium text-[#1f1b16]">
                                    {row.label}
                                  </span>
                                </div>
                                <span className="font-mono text-xs font-semibold text-[#162e26]">
                                  {row.result}
                                </span>
                              </div>
                            ))}
                          </div>

                          {/* 3. Takeaway line reveals smoothly */}
                          <p
                            style={{ animationDelay: "360ms" }}
                            className="animate-hero-reveal pt-1 text-[15px] font-medium leading-relaxed text-[#162e26]"
                          >
                            {HERO_PREVIEW_DATA[selectedHeroChip].takeaway}
                          </p>
                        </div>

                        <div className="flex items-center justify-between border-t border-[#1f1b16]/10 pt-3 text-xs text-[#7b7266]">
                          <span>Click any chip on the left to inspect</span>
                          <button
                            type="button"
                            onClick={() => handleProtectedAction("/cases/new", "login")}
                            className="font-medium text-[#0f5c54] hover:underline"
                          >
                            Start a Claim &rarr;
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Editorial Contrast Strip (Between Hero & Car Journey) */}
          <section className="bg-[#f7f4ee]">
            <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:gap-16 lg:py-20">
              <div className="lg:col-span-6">
                <p className="font-display text-3xl font-medium leading-[1.18] tracking-[-0.02em] text-[#7b7266] sm:text-4xl">
                  A policy schedule, a claim form, a repair invoice.{" "}
                  <span className="text-[#162e26]">
                    One verification desk for all of them.
                  </span>{" "}
                  Audit every clause without losing the paper trail.
                </p>
              </div>

              <div className="space-y-3 lg:col-span-5 lg:col-start-8">
                <div className="flex items-center justify-between rounded-2xl border border-dashed border-[#1f1b16]/20 bg-[#f7f4ee] px-5 py-3.5">
                  <span className="text-sm text-[#5e554a]">
                    Manual PDF cross-checking
                  </span>
                  <span className="flex items-center gap-2" aria-hidden="true">
                    <span className="h-3 w-3 rounded-full bg-[#0f5c54]" />
                    <span className="h-3 w-3 rounded-full border border-dashed border-[#1f1b16]/30" />
                    <span className="h-3 w-3 rounded-full border border-dashed border-[#1f1b16]/30" />
                  </span>
                </div>

                <div className="flex items-center justify-between rounded-2xl border border-[#1f1b16]/10 bg-white px-5 py-3.5 shadow-[0_12px_30px_rgba(31,27,22,0.06)]">
                  <span className="text-sm font-semibold text-[#162e26]">
                    ExpertDesk AI
                  </span>
                  <span className="flex items-center gap-2" aria-hidden="true">
                    <span className="h-3 w-3 rounded-full bg-[#0f5c54]" />
                    <span className="h-3 w-3 rounded-full bg-[#d8ed9e] ring-1 ring-[#162e26]/25" />
                    <span className="h-3 w-3 rounded-full bg-[#b45309]" />
                  </span>
                </div>
              </div>
            </div>
          </section>

          <CapabilitiesBentoSection />

          <CarJourneySection
            onExplore={() => handleProtectedAction("/cases/new", "register")}
          />

          <PracticePromptsSection />

          <ThreeStepsSection />

          <TeamRolesSection
            onOpenWorkspace={() => handleProtectedAction("/dashboard", "login")}
          />

          {/* Final Converging CTA Card */}
          <section className="mx-auto max-w-5xl px-4 pb-16 sm:px-6 lg:pb-20">
            <div className="grid grid-cols-1 items-center gap-8 rounded-3xl border border-[#1f1b16]/10 bg-white p-8 sm:p-10 lg:px-12 shadow-[0_14px_40px_rgba(31,27,22,0.05)] lg:grid-cols-12">
              <div className="space-y-5 lg:col-span-6">
                <span className="inline-flex items-center gap-2 rounded-lg border border-[#1f1b16]/10 bg-[#f7f4ee] px-3 py-1 font-mono text-xs font-medium text-[#5e554a]">
                  <span className="flex items-center gap-1" aria-hidden="true">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#6366f1]" />
                    <span className="h-1.5 w-1.5 rounded-full bg-[#0f5c54]" />
                    <span className="h-1.5 w-1.5 rounded-full bg-[#b45309]" />
                  </span>
                  <span>Human-in-the-loop</span>
                </span>

                <h2 className="font-display text-3xl font-semibold leading-[1.08] tracking-[-0.02em] text-[#162e26] sm:text-4xl">
                  Review every claim file at once.
                </h2>

                <p className="max-w-md text-sm leading-relaxed text-[#5e554a] sm:text-base">
                  Upload your motor policy, claim form, repair bill, and police report together — get exact page proof in seconds.
                </p>

                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => handleProtectedAction("/dashboard", "register")}
                    className="inline-flex h-11 items-center gap-2 rounded-full bg-[#0f5c54] px-6 text-sm font-medium text-white transition-colors hover:bg-[#0b4842]"
                  >
                    <span>Get started</span>
                    <svg
                      viewBox="0 0 16 16"
                      className="h-3.5 w-3.5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.75"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M4.5 11.5 11.5 4.5M6 4.5h5.5V10" />
                    </svg>
                  </button>
                </div>
              </div>

              {/* Large Crisp Vector ExpertDesk AI Logo */}
              <div className="flex justify-center lg:col-span-6">
                <img
                  src="/logo.svg"
                  alt="ExpertDesk AI"
                  className="h-44 w-44 rounded-3xl object-contain sm:h-56 sm:w-56"
                />
              </div>
            </div>
          </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-[#1f1b16]/10 bg-[#f7f4ee] py-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 text-xs text-[#7b7266] sm:px-6">
          <span>ExpertDesk AI — Explainable Motor Insurance Claims Decision Support</span>
          <span>Decision-support platform · Human review remains final authority</span>
        </div>
      </footer>
      </div>

      <AuthModal
        isOpen={modalOpen}
        initialMode={modalMode}
        redirectTo={redirectTo}
        onClose={handleCloseModal}
      />
    </>
  );
}
