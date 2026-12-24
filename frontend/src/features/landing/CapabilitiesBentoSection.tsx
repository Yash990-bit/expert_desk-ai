const QUERY_FLOWS = [
  {
    prompt: "“verify policy coverage window”",
    target: "policy.pdf · p.4",
    pillClass: "border-[#0f5c54]/20 bg-[#d8ed9e]/55 text-[#162e26]",
    dotClass: "bg-[#0f5c54]",
    delay: "0s",
  },
  {
    prompt: "“compare repair invoice vs estimate”",
    target: "invoice.pdf",
    pillClass: "border-[#6366f1]/25 bg-[#ece9fc] text-[#1f1b16]",
    dotClass: "bg-[#6366f1]",
    delay: "0.7s",
  },
  {
    prompt: "“check vehicle registration match”",
    target: "claim_form",
    pillClass: "border-[#b45309]/25 bg-[#fcefe3] text-[#1f1b16]",
    dotClass: "bg-[#b45309]",
    delay: "1.4s",
  },
  {
    prompt: "“locate deductible exclusion clause”",
    target: "policy.pdf · p.11",
    pillClass: "border-[#0f5c54]/20 bg-[#e6f5ec] text-[#162e26]",
    dotClass: "bg-[#0f5c54]",
    delay: "2.1s",
  },
  {
    prompt: "“audit all uploaded claim documents”",
    target: "4 documents",
    pillClass: "border-[#1f1b16]/15 bg-[#f7f4ee] text-[#1f1b16]",
    dotClass: "bg-[#162e26]",
    delay: "2.8s",
  },
];

const EIGHT_RULE_CARDS = [
  { title: "Policy Match", desc: "Cross-check policy IDs across PDFs" },
  { title: "Vehicle Reg", desc: "Validate registration normalization" },
  { title: "Date Window", desc: "Confirm incident within policy term" },
  { title: "Invoice Check", desc: "Compare estimate vs billed totals" },
  { title: "Docs Present", desc: "Verify required packet uploads" },
  { title: "Claimant ID", desc: "Match insured & claimant names" },
  { title: "Duplicate Guard", desc: "Flag conflicting duplicate entries" },
  { title: "Coverage Limit", desc: "Check claim against IDV ceiling" },
];

/** Original ExpertDesk AI capabilities bento grid with slow animated connector dots. */
export function CapabilitiesBentoSection() {
  return (
    <section
      id="capabilities-bento"
      className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20 space-y-10"
    >
      {/* Top Heading */}
      <div className="max-w-2xl space-y-3">
        <span className="inline-flex items-center rounded-full border border-[#1f1b16]/12 bg-[#fdfbf7] px-3 py-1 font-mono text-[11px] font-medium text-[#5e554a]">
          Capabilities
        </span>
        <h2 className="font-display text-3xl font-medium tracking-[-0.02em] text-[#1f1b16] sm:text-4xl">
          Built for auditable motor claims operations.
        </h2>
      </div>

      {/* Bento Grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left Tall Card: Query Flows with Slowly Moving Dots */}
        <div className="flex flex-col justify-between rounded-3xl border border-[#1f1b16]/10 bg-[#fdfbf7] p-6 sm:p-7 shadow-[0_8px_28px_rgba(31,27,22,0.04)] lg:col-span-6 lg:row-span-2 space-y-6">
          <div className="space-y-2">
            <h3 className="text-xl font-semibold tracking-tight text-[#1f1b16]">
              Query any clause. Verify any figure.
            </h3>
            <p className="text-sm leading-relaxed text-[#5e554a]">
              Inspect policy coverage, deductibles, and cross-document mismatches in plain language. Hybrid search fuses Qdrant vectors with BM25 and links every answer to exact PDF pages.
            </p>
          </div>

          <div className="space-y-3.5 pt-2">
            {QUERY_FLOWS.map((row) => (
              <div
                key={row.prompt}
                className="flex items-center justify-between gap-2.5"
              >
                <span className="shrink-0 rounded-full border border-[#1f1b16]/10 bg-[#f7f4ee] px-3.5 py-2 text-xs text-[#1f1b16]">
                  {row.prompt}
                </span>

                {/* Dashed connector track with slow moving dot */}
                <div className="relative hidden h-4 flex-1 items-center sm:flex">
                  <div className="w-full border-t border-dashed border-[#1f1b16]/25" />
                  <span
                    aria-hidden="true"
                    style={{ animationDelay: row.delay }}
                    className={`animate-flow-dot absolute top-1/2 h-2 w-2 -translate-y-1/2 rounded-full ${row.dotClass}`}
                  />
                  <span
                    aria-hidden="true"
                    className="ml-1 font-mono text-[10px] text-[#7b7266]"
                  >
                    &rarr;
                  </span>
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

        {/* Top-Right Warm Mat Card: Eight Deterministic Rules */}
        <div className="rounded-3xl border border-[#1f1b16]/10 bg-[#efe9df]/75 p-6 sm:p-7 lg:col-span-6 space-y-4">
          <div className="space-y-1.5">
            <h3 className="text-lg font-semibold tracking-tight text-[#1f1b16]">
              Eight rules, one deterministic engine
            </h3>
            <p className="text-xs leading-relaxed text-[#5e554a]">
              Every claim packet runs through eight auditable Python validation checks before any AI summary is generated.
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

        {/* Middle-Right Card: Cross-Document Checks with Ping-Pong Dot */}
        <div className="rounded-3xl border border-[#1f1b16]/10 bg-[#fdfbf7] p-6 sm:p-7 shadow-[0_8px_28px_rgba(31,27,22,0.04)] lg:col-span-6 space-y-4">
          <div className="space-y-1.5">
            <h3 className="text-lg font-semibold tracking-tight text-[#1f1b16]">
              Cross-document checks in one pass
            </h3>
            <p className="text-xs leading-relaxed text-[#5e554a]">
              Compare extracted fields from claim forms against repair invoices and policy schedules without manual tab-switching.
            </p>
          </div>

          <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
            <div className="flex-1 rounded-2xl border border-[#6366f1]/25 bg-[#ece9fc]/65 p-3.5 space-y-1">
              <div className="text-xs font-semibold text-[#1f1b16]">
                Claim Form Fields
              </div>
              <div className="font-mono text-[11px] text-[#5e554a]">
                • POL-88421 · DL-04-AB-1920
              </div>
            </div>

            <div className="relative hidden h-5 w-14 shrink-0 items-center sm:flex">
              <div className="w-full border-t-2 border-[#162e26]/25" />
              <span
                aria-hidden="true"
                className="animate-flow-pingpong absolute top-1/2 h-2.5 w-2.5 -translate-y-1/2 rounded-full bg-[#0f5c54] ring-2 ring-[#fdfbf7]"
              />
            </div>

            <div className="flex-1 rounded-2xl border border-[#0f5c54]/20 bg-[#e6f5ec]/75 p-3.5 space-y-1">
              <div className="text-xs font-semibold text-[#162e26]">
                Repair Invoice &amp; Policy
              </div>
              <div className="font-mono text-[11px] text-[#0f5c54]">
                • ₹48,500 · Verified Match
              </div>
            </div>
          </div>
        </div>

        {/* Bottom-Left Card: Grounded AI & Guardrails */}
        <div className="flex flex-col justify-between rounded-3xl border border-[#1f1b16]/10 bg-[#fdfbf7] p-6 sm:p-7 shadow-[0_8px_28px_rgba(31,27,22,0.04)] lg:col-span-6 space-y-5">
          <div className="space-y-2">
            <h3 className="text-lg font-semibold tracking-tight text-[#1f1b16]">
              AI that proves every claim
            </h3>
            <p className="text-xs leading-relaxed text-[#5e554a]">
              Open-source LLMs (Qwen2.5 &amp; Llama-3.3) summarize only verified facts, gated by our Reverse Grounding Check so ungrounded numbers or decisions are blocked automatically.
            </p>
          </div>

          <div className="space-y-2 border-t border-[#1f1b16]/8 pt-4 text-xs">
            {[
              { label: "Auto-approve / auto-reject", val: "Disabled", solid: false },
              { label: "Decision-support boundary", val: "Enforced", solid: false },
              { label: "Unsupported claims", val: "0 Allowed", solid: false },
              { label: "Human reviewer sign-off", val: "Required", solid: true },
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

        {/* Bottom-Right Card: Role-Based Security & Persistence */}
        <div className="flex flex-col justify-between rounded-3xl border border-[#1f1b16]/10 bg-[#fdfbf7] p-6 sm:p-7 shadow-[0_8px_28px_rgba(31,27,22,0.04)] lg:col-span-6 space-y-5">
          <div className="space-y-2">
            <h3 className="text-lg font-semibold tracking-tight text-[#1f1b16]">
              Role-based security &amp; audit trail
            </h3>
            <p className="text-xs leading-relaxed text-[#5e554a]">
              Argon2id password hashing, JWT RBAC isolation across Claims Processors, Senior Reviewers, and Admins, plus LangGraph state snapshots persisted in Neon PostgreSQL.
            </p>
          </div>

          <div className="space-y-2 border-t border-[#1f1b16]/8 pt-4 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[#5e554a]">Cross-user case isolation</span>
              <span className="rounded-full bg-[#162e26] px-2.5 py-0.5 font-mono text-[11px] font-medium text-white">
                RBAC Active
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#5e554a]">Restart-safe workflow checkpoints</span>
              <span className="rounded-full bg-[#0f5c54] px-2.5 py-0.5 font-mono text-[11px] font-medium text-white">
                Persisted
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
