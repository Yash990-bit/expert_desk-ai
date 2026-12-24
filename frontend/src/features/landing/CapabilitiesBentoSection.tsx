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
    delay: "0.8s",
  },
  {
    prompt: "“check vehicle registration match”",
    target: "claim_form",
    pillClass: "border-[#b45309]/25 bg-[#fcefe3] text-[#1f1b16]",
    dotClass: "bg-[#b45309]",
    delay: "1.6s",
  },
  {
    prompt: "“locate deductible exclusion clause”",
    target: "policy.pdf · p.11",
    pillClass: "border-[#0f5c54]/20 bg-[#e6f5ec] text-[#162e26]",
    dotClass: "bg-[#0f5c54]",
    delay: "2.4s",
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

/** Distinct 3-row editorial capabilities layout for ExpertDesk AI. */
export function CapabilitiesBentoSection() {
  return (
    <section
      id="capabilities-bento"
      className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20 space-y-10"
    >
      {/* Top Heading */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl space-y-3">
          <span className="inline-flex items-center rounded-full border border-[#1f1b16]/12 bg-[#fdfbf7] px-3 py-1 font-mono text-[11px] font-medium text-[#0f5c54]">
            CAPABILITIES
          </span>
          <h2 className="font-display text-3xl font-medium tracking-[-0.02em] text-[#1f1b16] sm:text-4xl">
            Built for auditable motor claims operations.
          </h2>
        </div>
        <span className="font-mono text-xs text-[#7b7266]">
          Hybrid RAG · 8 Python Rules · Human Sign-Off
        </span>
      </div>

      {/* Distinct 3-Row Grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Row 1: Full-Width Featured Hybrid Query Stream */}
        <div className="grid grid-cols-1 items-center gap-8 rounded-3xl border border-[#1f1b16]/10 bg-[#fdfbf7] p-6 sm:p-8 shadow-[0_10px_30px_rgba(31,27,22,0.04)] lg:col-span-12 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-5">
            <span className="font-mono text-[11px] font-medium text-[#0f5c54]">
              01 · HYBRID POLICY RETRIEVAL
            </span>
            <h3 className="text-2xl font-semibold tracking-tight text-[#1f1b16]">
              Query any clause. Verify any figure.
            </h3>
            <p className="text-sm leading-relaxed text-[#5e554a]">
              Inspect policy coverage, deductibles, and cross-document mismatches in plain language. Hybrid search fuses Qdrant vectors with BM25 and links every answer to exact PDF pages.
            </p>
          </div>

          <div className="space-y-3 lg:col-span-7">
            {QUERY_FLOWS.map((row) => (
              <div
                key={row.prompt}
                className="flex items-center justify-between gap-2.5"
              >
                <span className="shrink-0 rounded-full border border-[#1f1b16]/10 bg-[#f7f4ee] px-3.5 py-2 text-xs text-[#1f1b16]">
                  {row.prompt}
                </span>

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

        {/* Row 2 Left (7 cols): 8 Deterministic Rules Matrix */}
        <div className="rounded-3xl border border-[#1f1b16]/10 bg-[#efe9df]/75 p-6 sm:p-7 lg:col-span-7 space-y-5">
          <div className="space-y-1.5">
            <span className="font-mono text-[11px] font-medium text-[#0f5c54]">
              02 · DETERMINISTIC ENGINE
            </span>
            <h3 className="text-xl font-semibold tracking-tight text-[#1f1b16]">
              Eight rules, one auditable check pass
            </h3>
            <p className="text-xs leading-relaxed text-[#5e554a]">
              Every claim packet runs through eight Python validation checks before any AI summary is generated.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {EIGHT_RULE_CARDS.map((rule) => (
              <div
                key={rule.title}
                className="rounded-xl border border-[#1f1b16]/8 bg-[#fdfbf7] p-3 space-y-1"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#1f1b16]">
                    {rule.title}
                  </span>
                  <span className="h-1.5 w-1.5 rounded-full bg-[#0f5c54]" />
                </div>
                <div className="text-[11px] leading-snug text-[#7b7266]">
                  {rule.desc}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Row 2 Right (5 cols): Cross-Document Verification Bridge */}
        <div className="flex flex-col justify-between rounded-3xl border border-[#1f1b16]/10 bg-[#fdfbf7] p-6 sm:p-7 shadow-[0_8px_28px_rgba(31,27,22,0.04)] lg:col-span-5 space-y-5">
          <div className="space-y-1.5">
            <span className="font-mono text-[11px] font-medium text-[#0f5c54]">
              03 · FIELD RECONCILIATION
            </span>
            <h3 className="text-xl font-semibold tracking-tight text-[#1f1b16]">
              Cross-document checks in one pass
            </h3>
            <p className="text-xs leading-relaxed text-[#5e554a]">
              Compare extracted fields from claim forms against repair invoices and policy schedules automatically.
            </p>
          </div>

          <div className="space-y-2.5">
            <div className="rounded-2xl border border-[#6366f1]/25 bg-[#ece9fc]/65 p-3.5 flex items-center justify-between">
              <span className="text-xs font-semibold text-[#1f1b16]">Claim Form</span>
              <span className="font-mono text-[11px] text-[#5e554a]">POL-88421 · DL-04-AB-1920</span>
            </div>

            <div className="relative flex h-5 items-center px-4">
              <div className="w-full border-t border-dashed border-[#162e26]/30" />
              <span
                aria-hidden="true"
                className="animate-flow-pingpong absolute top-1/2 h-2.5 w-2.5 -translate-y-1/2 rounded-full bg-[#0f5c54] ring-2 ring-[#fdfbf7]"
              />
            </div>

            <div className="rounded-2xl border border-[#0f5c54]/20 bg-[#e6f5ec]/75 p-3.5 flex items-center justify-between">
              <span className="text-xs font-semibold text-[#162e26]">Repair Invoice &amp; Policy</span>
              <span className="font-mono text-[11px] text-[#0f5c54]">₹48,500 · Verified</span>
            </div>
          </div>
        </div>

        {/* Row 3: 3-Column Trust & Governance Trio */}
        <div className="flex flex-col justify-between rounded-3xl border border-[#1f1b16]/10 bg-[#fdfbf7] p-6 shadow-[0_8px_28px_rgba(31,27,22,0.04)] lg:col-span-4 space-y-4">
          <div className="space-y-2">
            <h3 className="text-base font-semibold text-[#1f1b16]">
              AI that proves every claim
            </h3>
            <p className="text-xs leading-relaxed text-[#5e554a]">
              Qwen2.5 &amp; Llama-3.3 summarize only verified facts, gated by our Reverse Grounding Check.
            </p>
          </div>
          <div className="flex items-center justify-between border-t border-[#1f1b16]/8 pt-3 text-xs">
            <span className="text-[#5e554a]">Unsupported claims</span>
            <span className="rounded-full bg-[#d8ed9e] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#162e26]">
              0 Allowed
            </span>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-3xl border border-[#1f1b16]/10 bg-[#fdfbf7] p-6 shadow-[0_8px_28px_rgba(31,27,22,0.04)] lg:col-span-4 space-y-4">
          <div className="space-y-2">
            <h3 className="text-base font-semibold text-[#1f1b16]">
              Human-in-the-loop boundary
            </h3>
            <p className="text-xs leading-relaxed text-[#5e554a]">
              ExpertDesk AI never auto-approves or auto-rejects. Final claim decisions stay with human reviewers.
            </p>
          </div>
          <div className="flex items-center justify-between border-t border-[#1f1b16]/8 pt-3 text-xs">
            <span className="text-[#5e554a]">Human sign-off</span>
            <span className="rounded-full bg-[#162e26] px-2.5 py-0.5 font-mono text-[11px] font-medium text-white">
              Required
            </span>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-3xl border border-[#1f1b16]/10 bg-[#fdfbf7] p-6 shadow-[0_8px_28px_rgba(31,27,22,0.04)] lg:col-span-4 space-y-4">
          <div className="space-y-2">
            <h3 className="text-base font-semibold text-[#1f1b16]">
              Role-based security &amp; audit trail
            </h3>
            <p className="text-xs leading-relaxed text-[#5e554a]">
              Argon2id hashing, JWT RBAC isolation, and restart-safe LangGraph checkpoints in Neon PostgreSQL.
            </p>
          </div>
          <div className="flex items-center justify-between border-t border-[#1f1b16]/8 pt-3 text-xs">
            <span className="text-[#5e554a]">Workflow state</span>
            <span className="rounded-full bg-[#0f5c54] px-2.5 py-0.5 font-mono text-[11px] font-medium text-white">
              Persisted
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
