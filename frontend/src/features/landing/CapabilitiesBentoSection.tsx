const QUERY_FLOWS = [
  {
    prompt: "“Is this accident covered?”",
    target: "Policy · Page 4",
    pillClass: "border-[#0f5c54]/20 bg-[#d8ed9e]/55 text-[#162e26]",
    dotClass: "bg-[#0f5c54]",
    lineClass: "border-[#0f5c54]/45",
    arrowClass: "text-[#0f5c54]",
  },
  {
    prompt: "“Match bill vs estimate”",
    target: "Repair Bill",
    pillClass: "border-[#6366f1]/25 bg-[#ece9fc] text-[#1f1b16]",
    dotClass: "bg-[#6366f1]",
    lineClass: "border-[#6366f1]/45",
    arrowClass: "text-[#6366f1]",
  },
  {
    prompt: "“Verify vehicle number”",
    target: "Claim Form",
    pillClass: "border-[#b45309]/25 bg-[#fcefe3] text-[#1f1b16]",
    dotClass: "bg-[#b45309]",
    lineClass: "border-[#b45309]/45",
    arrowClass: "text-[#b45309]",
  },
  {
    prompt: "“Find my deductible rule”",
    target: "Policy · Page 11",
    pillClass: "border-[#0f5c54]/20 bg-[#e6f5ec] text-[#162e26]",
    dotClass: "bg-[#0f5c54]",
    lineClass: "border-[#0f5c54]/45",
    arrowClass: "text-[#0f5c54]",
  },
  {
    prompt: "“Check all claim files”",
    target: "All 4 Files",
    pillClass: "border-[#1f1b16]/15 bg-[#f7f4ee] text-[#1f1b16]",
    dotClass: "bg-[#162e26]",
    lineClass: "border-[#1f1b16]/30",
    arrowClass: "text-[#5e554a]",
  },
];

const EIGHT_RULE_CARDS = [
  {
    title: "Policy Match",
    desc: "Match policy IDs",
    icon: "M9 12h6m-6 4h6m2 5H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5.586a1 1 0 0 1 .707.293l5.414 5.414a1 1 0 0 1 .293.707V19a2 2 0 0 1-2 2z",
    wide: false,
  },
  {
    title: "Vehicle Number",
    desc: "Verify car plate",
    icon: "M5 13l1.5-4.5A2 2 0 0 1 8.4 7h7.2a2 2 0 0 1 1.9 1.5L19 13m-14 0h14m-14 0v4a1 1 0 0 0 1 1h1m12-5v4a1 1 0 0 1-1 1h-1",
    wide: false,
  },
  {
    title: "Incident Dates",
    desc: "Check insured dates",
    icon: "M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2z",
    wide: false,
  },
  {
    title: "Bill vs Estimate",
    desc: "Compare repair totals",
    icon: "M9 7h6m-6 4h6m-6 4h3M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z",
    wide: false,
  },
  {
    title: "Missing Files",
    desc: "Check required PDFs",
    icon: "M3 7v10a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-6l-2-2H5a2 2 0 0 0-2 2z",
    wide: false,
  },
  {
    title: "Owner Name",
    desc: "Verify claimant name",
    icon: "M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0zM12 14a7 7 0 0 0-7 7h14a7 7 0 0 0-7-7z",
    wide: false,
  },
  {
    title: "Duplicate Check",
    desc: "Spot repeat entries",
    icon: "M8 16H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v2m-6 12h8a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-8a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2z",
    wide: true,
  },
  {
    title: "Coverage Limit",
    desc: "Check policy ceiling",
    icon: "M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0 1 12 2.944a11.955 11.955 0 0 1-8.618 3.04A12.02 12.02 0 0 0 3 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z",
    wide: true,
  },
];

/** User-friendly capabilities bento grid with slow animated connector dots. */
export function CapabilitiesBentoSection() {
  return (
    <section
      id="capabilities-bento"
      className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20 space-y-10"
    >
      {/* Top Heading */}
      <div className="max-w-3xl space-y-3">
        <span className="inline-flex items-center rounded-full border border-[#1f1b16]/12 bg-[#fdfbf7] px-3 py-1 font-mono text-[11px] font-medium text-[#5e554a]">
          Features
        </span>
        <h2 className="font-display text-3xl font-medium tracking-[-0.02em] text-[#1f1b16] sm:text-4xl">
          Built for teams who review{" "}
          <span className="whitespace-nowrap">real claims every day.</span>
        </h2>
      </div>

      {/* Bento Grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left Tall Card: Ask Anything in Plain English */}
        <div className="flex flex-col rounded-3xl border border-[#1f1b16]/10 bg-[#fdfbf7] p-6 sm:p-8 shadow-[0_8px_28px_rgba(31,27,22,0.04)] lg:col-span-6 lg:row-span-2 space-y-8">
          <div className="space-y-2.5">
            <h3 className="text-xl font-semibold tracking-tight text-[#1f1b16]">
              Ask in plain English. Get exact page proof.
            </h3>
            <p className="text-sm leading-relaxed text-[#5e554a]">
              No more scrolling through 40-page PDFs with Ctrl+F. Ask a simple question about coverage, deductibles, or bills and jump straight to the exact document and page number.
            </p>
          </div>

          <div className="flex flex-1 flex-col justify-between gap-4 pt-2">
            {QUERY_FLOWS.map((row) => (
              <div
                key={row.prompt}
                className="flex items-center justify-between gap-3"
              >
                <span className="shrink-0 rounded-full border border-[#1f1b16]/10 bg-[#f7f4ee] px-4 py-2.5 text-[13px] font-medium text-[#1f1b16]">
                  {row.prompt}
                </span>

                {/* Dashed connector line with clean colored arrowhead */}
                <div className="hidden flex-1 items-center sm:flex">
                  <div className={`w-full border-t border-dashed ${row.lineClass}`} />
                  <svg
                    viewBox="0 0 12 12"
                    className={`-ml-1 h-3 w-3 shrink-0 ${row.arrowClass}`}
                    fill="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M2 2.5L8.5 6L2 9.5"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>

                <span
                  className={`shrink-0 inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-mono text-[11px] font-medium ${row.pillClass}`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${row.dotClass}`} />
                  {row.target}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Top-Right Warm Mat Card: Eight Automatic Checks */}
        <div className="rounded-3xl border border-[#1f1b16]/10 bg-[#efe9df]/75 p-6 sm:p-7 lg:col-span-6 space-y-4">
          <div className="space-y-1.5">
            <h3 className="text-lg font-semibold tracking-tight text-[#1f1b16]">
              Eight automatic checks on every claim
            </h3>
            <p className="text-sm leading-relaxed text-[#5e554a]">
              Before a reviewer even opens the file, every claim is checked against eight clear rules so nothing slips through the cracks.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-6">
            {EIGHT_RULE_CARDS.map((rule) => (
              <div
                key={rule.title}
                className={`rounded-xl border border-[#1f1b16]/8 bg-white p-3.5 space-y-1.5 shadow-[0_1px_3px_rgba(31,27,22,0.03)] ${
                  rule.wide ? "sm:col-span-3" : "sm:col-span-2"
                }`}
              >
                <svg
                  viewBox="0 0 24 24"
                  className="h-4 w-4 text-[#162e26]"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d={rule.icon} />
                </svg>
                <div className="text-[13px] font-semibold text-[#1f1b16]">
                  {rule.title}
                </div>
                <div className="text-xs leading-snug text-[#7b7266]">
                  {rule.desc}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Middle-Right Card: Cross-Document Comparison */}
        <div className="rounded-3xl border border-[#1f1b16]/10 bg-[#fdfbf7] p-6 sm:p-7 shadow-[0_8px_28px_rgba(31,27,22,0.04)] lg:col-span-6 space-y-4">
          <div className="space-y-1.5">
            <h3 className="text-lg font-semibold tracking-tight text-[#1f1b16]">
              Compare documents side by side automatically
            </h3>
            <p className="text-sm leading-relaxed text-[#5e554a]">
              Spot mismatches between the claim form, garage invoice, and policy schedule in one glance — no switching between tabs.
            </p>
          </div>

          <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:gap-0">
            <div className="flex-1 rounded-2xl border border-[#6366f1]/25 bg-[#ece9fc]/65 p-3.5 space-y-1">
              <div className="text-[13px] font-semibold text-[#1f1b16]">
                Claim Form
              </div>
              <div className="font-mono text-xs text-[#5e554a]">
                • POL-88421 · DL-04-AB-1920
              </div>
            </div>

            <div className="relative hidden h-5 w-12 shrink-0 items-center sm:flex">
              <div className="h-[2px] w-full bg-gradient-to-r from-[#6366f1] to-[#0f5c54]" />
              <span
                aria-hidden="true"
                className="animate-flow-pingpong absolute top-1/2 h-2.5 w-2.5 -translate-y-1/2 rounded-full bg-[#162e26]"
              />
            </div>

            <div className="flex-1 rounded-2xl border border-[#0f5c54]/20 bg-[#e6f5ec]/75 p-3.5 space-y-1">
              <div className="text-[13px] font-semibold text-[#162e26]">
                Repair Bill &amp; Policy
              </div>
              <div className="font-mono text-xs text-[#0f5c54]">
                • ₹48,500 · Verified Match
              </div>
            </div>
          </div>
        </div>

        {/* Bottom-Left Card: Honest AI Summaries */}
        <div className="flex flex-col justify-between rounded-3xl border border-[#1f1b16]/10 bg-[#fdfbf7] p-6 sm:p-7 shadow-[0_8px_28px_rgba(31,27,22,0.04)] lg:col-span-6 space-y-5">
          <div className="space-y-2">
            <h3 className="text-lg font-semibold tracking-tight text-[#1f1b16]">
              AI summaries you can actually trust
            </h3>
            <p className="text-sm leading-relaxed text-[#5e554a]">
              The assistant summarizes only what is written in your uploaded files. Every number and policy detail is double-checked against the original document, and AI never approves or rejects a claim on its own.
            </p>
          </div>

          <div className="space-y-2.5 border-t border-[#1f1b16]/8 pt-4 text-[13px]">
            {[
              { label: "Automatic claim approval", val: "Never", solid: false },
              { label: "Made-up numbers or guesses", val: "Blocked", solid: false },
              { label: "Exact page citations", val: "Included", solid: false },
              { label: "Final human decision", val: "Required", solid: true },
            ].map((item) => (
              <div key={item.label} className="flex items-center justify-between">
                <span className="text-[#5e554a]">{item.label}</span>
                <span
                  className={
                    item.solid
                      ? "rounded-full bg-[#162e26] px-2.5 py-0.5 font-mono text-[11px] font-medium text-white"
                      : "rounded-full border border-[#1f1b16]/12 bg-[#f7f4ee] px-2.5 py-0.5 font-mono text-[11px] text-[#5e554a]"
                  }
                >
                  {item.val}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom-Right Card: Private & Team-Controlled */}
        <div className="flex flex-col justify-between rounded-3xl border border-[#1f1b16]/10 bg-[#fdfbf7] p-6 sm:p-7 shadow-[0_8px_28px_rgba(31,27,22,0.04)] lg:col-span-6 space-y-5">
          <div className="space-y-2">
            <h3 className="text-lg font-semibold tracking-tight text-[#1f1b16]">
              Built for team privacy and accountability
            </h3>
            <p className="text-sm leading-relaxed text-[#5e554a]">
              Keep every claim separated by team member and role. Staff can prepare claims, while only authorized Senior Reviewers can complete reviews — with every step saved for audit.
            </p>
          </div>

          <div className="space-y-2.5 border-t border-[#1f1b16]/8 pt-4 text-[13px]">
            <div className="flex items-center justify-between">
              <span className="text-[#5e554a]">Role-based team access</span>
              <span className="rounded-full bg-[#162e26] px-2.5 py-0.5 font-mono text-[11px] font-medium text-white">
                Enforced
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#5e554a]">Full review history saved</span>
              <span className="rounded-full bg-[#0f5c54] px-2.5 py-0.5 font-mono text-[11px] font-medium text-white">
                Always On
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
