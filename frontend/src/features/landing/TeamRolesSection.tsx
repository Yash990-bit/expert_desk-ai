import { useState } from "react";

interface TeamRolesSectionProps {
  onOpenWorkspace: () => void;
}

type RoleTab = "Claims Processor" | "Senior Reviewer" | "Administrator";

const ROLE_TABS: RoleTab[] = [
  "Claims Processor",
  "Senior Reviewer",
  "Administrator",
];

const ROLE_CONTENT: Record<
  RoleTab,
  {
    title: string;
    steps: { bold: string; rest: string }[];
    ctaNote: string;
    permissions: { label: string; value: string; active: boolean }[];
  }
> = {
  "Claims Processor": {
    title: "Prepare and verify incoming claims",
    steps: [
      {
        bold: "Create a new claim case",
        rest: "with the claimant name, policy number, and vehicle plate.",
      },
      {
        bold: "Upload the claim PDFs",
        rest: "(policy schedule, claim form, repair bill, and police report).",
      },
      {
        bold: "Run automatic checks",
        rest: "to surface mismatches and route the file for senior review.",
      },
    ],
    ctaNote: "Ideal for front-desk staff handling daily claim intake and document checks.",
    permissions: [
      { label: "Create cases & upload PDFs", value: "Allowed", active: true },
      { label: "Run 8 automatic checks", value: "Allowed", active: true },
      { label: "Final claim sign-off", value: "Reviewer only", active: false },
    ],
  },
  "Senior Reviewer": {
    title: "Inspect evidence and make the final call",
    steps: [
      {
        bold: "Review flagged mismatches",
        rest: "such as bill differences, date gaps, or missing files.",
      },
      {
        bold: "Verify exact page proof",
        rest: "using quoted policy clauses and side-by-side extracted figures.",
      },
      {
        bold: "Record your human decision",
        rest: "with clear review notes — AI never approves or rejects on its own.",
      },
    ],
    ctaNote: "Built for senior adjusters who hold final authority over every claim outcome.",
    permissions: [
      { label: "Inspect all evidence & reports", value: "Allowed", active: true },
      { label: "Complete review & sign off", value: "Allowed", active: true },
      { label: "Manage user accounts", value: "Admin only", active: false },
    ],
  },
  Administrator: {
    title: "Control team access and audit history",
    steps: [
      {
        bold: "Manage team accounts",
        rest: "and assign Claims Processor, Senior Reviewer, or Admin roles.",
      },
      {
        bold: "Enforce case isolation",
        rest: "so team members only view and edit claims within their scope.",
      },
      {
        bold: "Track complete audit trails",
        rest: "across every uploaded document, check run, and reviewer decision.",
      },
    ],
    ctaNote: "Designed for operations leads overseeing compliance, privacy, and team roles.",
    permissions: [
      { label: "Assign & update team roles", value: "Allowed", active: true },
      { label: "Workspace & audit oversight", value: "Allowed", active: true },
      { label: "Role-based access control", value: "Always On", active: true },
    ],
  },
};

/** Tabbed role walkthrough card showing how each team role uses ExpertDesk AI. */
export function TeamRolesSection({ onOpenWorkspace }: TeamRolesSectionProps) {
  const [activeTab, setActiveTab] = useState<RoleTab>("Claims Processor");
  const current = ROLE_CONTENT[activeTab];

  return (
    <section
      id="team-roles"
      className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20 space-y-10"
    >
      {/* Top Heading */}
      <div className="max-w-xl space-y-3">
        <span className="inline-flex items-center rounded-full border border-[#1f1b16]/12 bg-[#fdfbf7] px-3 py-1 font-mono text-xs font-medium text-[#5e554a]">
          Team roles
        </span>
        <h2 className="font-display text-3xl font-medium leading-[1.12] tracking-[-0.02em] text-[#162e26] sm:text-4xl">
          Built for every role{" "}
          <span className="block text-[#7b7266]">on your claims desk.</span>
        </h2>
      </div>

      {/* Single Tabbed Card */}
      <div className="overflow-hidden rounded-3xl border border-[#1f1b16]/10 bg-white shadow-[0_14px_40px_rgba(31,27,22,0.05)]">
        {/* Top Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-b border-[#1f1b16]/8 bg-[#efe9df]/70 px-4 py-3 sm:px-6">
          {ROLE_TABS.map((tab) => {
            const isSelected = activeTab === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`rounded-full px-4 py-2 text-xs sm:text-sm transition-all ${
                  isSelected
                    ? "bg-white font-semibold text-[#162e26] shadow-xs"
                    : "font-medium text-[#5e554a] hover:text-[#1f1b16]"
                }`}
              >
                {tab}
              </button>
            );
          })}
        </div>

        {/* Body Content */}
        <div
          key={activeTab}
          className="animate-hero-reveal grid min-h-[260px] grid-cols-1 gap-10 p-6 sm:p-10 lg:grid-cols-12"
        >
          {/* Left: 1-2-3 Steps */}
          <div className="space-y-6 lg:col-span-6">
            <h3 className="text-xl font-semibold tracking-tight text-[#162e26] sm:text-2xl">
              {current.title}
            </h3>

            <ol className="space-y-4">
              {current.steps.map((step, idx) => (
                <li key={step.bold} className="flex items-start gap-3.5">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-[#1f1b16]/12 bg-[#f7f4ee] font-mono text-xs font-medium text-[#5e554a]">
                    {idx + 1}
                  </span>
                  <p className="text-sm leading-relaxed text-[#5e554a]">
                    <span className="font-semibold text-[#162e26]">{step.bold}</span>{" "}
                    {step.rest}
                  </p>
                </li>
              ))}
            </ol>
          </div>

          {/* Right: Open Workspace CTA + Permissions Summary */}
          <div className="space-y-6 lg:col-span-6 lg:border-l lg:border-[#1f1b16]/8 lg:pl-10">
            <div className="space-y-3">
              <button
                type="button"
                onClick={onOpenWorkspace}
                className="inline-flex h-11 items-center gap-2 rounded-full bg-[#0f5c54] px-6 text-sm font-medium text-white transition-colors hover:bg-[#0b4842]"
              >
                <span>Open Workspace</span>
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
              <p className="text-sm leading-relaxed text-[#5e554a]">
                {current.ctaNote}
              </p>
            </div>

            <div className="space-y-2.5 rounded-2xl border border-[#1f1b16]/8 bg-[#f7f4ee] p-4 sm:p-5">
              <div className="font-mono text-xs font-medium text-[#5e554a]">
                Permissions summary · {activeTab}
              </div>
              <div className="space-y-2 pt-1 text-[13px]">
                {current.permissions.map((perm) => (
                  <div
                    key={perm.label}
                    className="flex items-center justify-between gap-3"
                  >
                    <span className="text-[#1f1b16]">{perm.label}</span>
                    <span
                      className={
                        perm.active
                          ? "rounded-full bg-[#162e26] px-2.5 py-0.5 font-mono text-xs font-medium text-white"
                          : "rounded-full border border-[#1f1b16]/12 bg-white px-2.5 py-0.5 font-mono text-xs text-[#5e554a]"
                      }
                    >
                      {perm.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
