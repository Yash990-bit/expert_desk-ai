const QUERY_FLOWS = [
  {
    prompt: "“Is this accident covered?”",
    target: "policy.pdf · p.4",
    pillClass: "border-[#0f5c54]/20 bg-[#d8ed9e]/55 text-[#162e26]",
    dotClass: "bg-[#0f5c54]",
    lineClass: "border-[#0f5c54]/45",
    arrowClass: "text-[#0f5c54]",
  },
  {
    prompt: "“Match bill vs estimate”",
    target: "invoice.pdf",
    pillClass: "border-[#6366f1]/25 bg-[#ece9fc] text-[#1f1b16]",
    dotClass: "bg-[#6366f1]",
    lineClass: "border-[#6366f1]/45",
    arrowClass: "text-[#6366f1]",
  },
  {
    prompt: "“Verify vehicle number”",
    target: "claim_form",
    pillClass: "border-[#b45309]/25 bg-[#fcefe3] text-[#1f1b16]",
    dotClass: "bg-[#b45309]",
    lineClass: "border-[#b45309]/45",
    arrowClass: "text-[#b45309]",
  },
  {
    prompt: "“Find my deductible rule”",
    target: "policy.pdf · p.11",
    pillClass: "border-[#0f5c54]/20 bg-[#e6f5ec] text-[#162e26]",
    dotClass: "bg-[#0f5c54]",
    lineClass: "border-[#0f5c54]/45",
    arrowClass: "text-[#0f5c54]",
  },
  {
    prompt: "“Check all claim files”",
    target: "4 documents",
    pillClass: "border-[#1f1b16]/15 bg-[#f7f4ee] text-[#1f1b16]",
    dotClass: "bg-[#162e26]",
    lineClass: "border-[#1f1b16]/30",
    arrowClass: "text-[#5e554a]",
  },
];

const EIGHT_RULE_CARDS = [
  { title: "Policy Match", desc: "Confirms the same policy number on every file" },
  { title: "Vehicle Number", desc: "Matches the car registration across documents" },
  { title: "Incident Dates", desc: "Checks the accident happened while insured" },
  { title: "Bill vs Estimate", desc: "Spots differences in repair amounts" },
  { title: "Missing Files", desc: "Flags if any required document is missing" },
  { title: "Owner Name", desc: "Verifies the claimant matches the policy" },
  { title: "Duplicate Check", desc: "Catches repeated or conflicting entries" },
  { title: "Coverage Limit", desc: "Checks the claim stays within policy limits" },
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
            <p className="text-xs leading-relaxed text-[#5e554a]">
              Before a reviewer even opens the file, every claim is checked against eight clear rules so nothing slips through the cracks.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {EIGHT_RULE_CARDS.map((rule) => (
              <div
                key={rule.title}
                className="rounded-xl border border-[#1f1b16]/8 bg-[#fdfbf7] p-3 space-y-1"
              >
                <div className="text-xs font-semibold text-[#1f1b16]">
                  {rule.title}
                </div>
                <div className="text-[11px] leading-snug text-[#7b7266]">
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
            <p className="text-xs leading-relaxed text-[#5e554a]">
              Spot mismatches between the claim form, garage invoice, and policy schedule in one glance — no switching between tabs.
            </p>
          </div>

          <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:gap-0">
            <div className="flex-1 rounded-2xl border border-[#6366f1]/25 bg-[#ece9fc]/65 p-3.5 space-y-1">
              <div className="text-xs font-semibold text-[#1f1b16]">
                Claim Form
              </div>
              <div className="font-mono text-[11px] text-[#5e554a]">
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
              <div className="text-xs font-semibold text-[#162e26]">
                Repair Bill &amp; Policy
              </div>
              <div className="font-mono text-[11px] text-[#0f5c54]">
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
            <p className="text-xs leading-relaxed text-[#5e554a]">
              The assistant summarizes only what is written in your uploaded files. Every number and policy detail is double-checked against the original document, and AI never approves or rejects a claim on its own.
            </p>
          </div>

          <div className="space-y-2 border-t border-[#1f1b16]/8 pt-4 text-xs">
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
            <p className="text-xs leading-relaxed text-[#5e554a]">
              Keep every claim separated by team member and role. Staff can prepare claims, while only authorized Senior Reviewers can complete reviews — with every step saved for audit.
            </p>
          </div>

          <div className="space-y-2 border-t border-[#1f1b16]/8 pt-4 text-xs">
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
