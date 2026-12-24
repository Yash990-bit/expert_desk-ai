/** Clean 3-step onboarding & claim review walkthrough section. */
export function ThreeStepsSection() {
  return (
    <section
      id="three-steps"
      className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20 space-y-10"
    >
      {/* Top Heading */}
      <div className="max-w-lg space-y-3">
        <span className="inline-flex items-center rounded-full border border-[#1f1b16]/12 bg-[#fdfbf7] px-3 py-1 font-mono text-xs font-medium text-[#5e554a]">
          How it works
        </span>
        <h2 className="font-display text-3xl font-medium leading-[1.12] tracking-[-0.02em] text-[#162e26] sm:text-4xl">
          Three steps.{" "}
          <span className="text-[#7b7266]">A few minutes.</span>
        </h2>
      </div>

      {/* Single Elevated White 3-Column Card */}
      <div className="rounded-3xl border border-[#1f1b16]/10 bg-white p-6 sm:p-10 shadow-[0_14px_40px_rgba(31,27,22,0.05)]">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-3">
          {/* Step 01 */}
          <div className="flex flex-col justify-between space-y-8">
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#162e26]">
                  <span className="h-2 w-2 rounded-full bg-[#162e26]" />
                  01
                </span>
                <div className="h-px flex-1 bg-[#1f1b16]/10" />
              </div>

              <h3 className="text-xl font-semibold tracking-tight text-[#162e26]">
                Create a claim case
              </h3>
              <p className="text-sm leading-relaxed text-[#5e554a]">
                Open your team workspace and start a new motor claim in seconds. Enter the claim title, vehicle number, and policy reference once.
              </p>
            </div>

            <div className="flex items-center justify-between rounded-2xl border border-[#1f1b16]/10 bg-[#fdfbf7] px-4 py-3">
              <span className="font-mono text-xs text-[#5e554a]">
                Workspace &rarr; New Case
              </span>
              <span className="rounded-lg bg-[#0f5c54] px-3 py-1.5 text-xs font-medium text-white">
                Create
              </span>
            </div>
          </div>

          {/* Step 02 */}
          <div className="flex flex-col justify-between space-y-8">
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#162e26]">
                  <span className="h-2 w-2 rounded-full bg-[#162e26]" />
                  02
                </span>
                <div className="h-px flex-1 bg-[#1f1b16]/10" />
              </div>

              <h3 className="text-xl font-semibold tracking-tight text-[#162e26]">
                Upload the PDFs
              </h3>
              <p className="text-sm leading-relaxed text-[#5e554a]">
                Drop in the policy schedule, claim form, repair bill, and police report. Every document is read and organized automatically.
              </p>
            </div>

            <div className="space-y-2">
              {[
                {
                  tag: "policy",
                  label: "Motor Policy · Ready",
                  pill: "bg-[#e6f5ec] text-[#162e26]",
                  dot: "bg-[#0f5c54]",
                },
                {
                  tag: "claim form",
                  label: "Claim Form · Ready",
                  pill: "bg-[#ece9fc] text-[#1f1b16]",
                  dot: "bg-[#6366f1]",
                },
                {
                  tag: "repair bill",
                  label: "Repair Bill · Ready",
                  pill: "bg-[#fcefe3] text-[#1f1b16]",
                  dot: "bg-[#b45309]",
                },
                {
                  tag: "police report",
                  label: "Police Report · Ready",
                  pill: "bg-[#d8ed9e]/65 text-[#162e26]",
                  dot: "bg-[#0f5c54]",
                },
              ].map((doc) => (
                <div
                  key={doc.tag}
                  className="flex items-center justify-between rounded-xl border border-[#1f1b16]/8 bg-[#f7f4ee] px-3 py-2"
                >
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 font-mono text-[11px] font-medium ${doc.pill}`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${doc.dot}`} />
                    {doc.tag}
                  </span>
                  <span className="text-xs text-[#5e554a]">{doc.label}</span>
                </div>
              ))}
              <div className="rounded-xl border border-dashed border-[#1f1b16]/15 px-3 py-2 text-xs text-[#7b7266]">
                + Upload another file
              </div>
            </div>
          </div>

          {/* Step 03 */}
          <div className="flex flex-col justify-between space-y-8">
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#162e26]">
                  <span className="h-2 w-2 rounded-full bg-[#162e26]" />
                  03
                </span>
                <div className="h-px flex-1 bg-[#1f1b16]/10" />
              </div>

              <h3 className="text-xl font-semibold tracking-tight text-[#162e26]">
                Review &amp; decide
              </h3>
              <p className="text-sm leading-relaxed text-[#5e554a]">
                Run the eight automatic checks, inspect the plain-English summary with exact page links, and record your final human sign-off.
              </p>
            </div>

            <div className="rounded-2xl border border-[#1f1b16]/10 bg-[#fdfbf7] px-4 py-3.5 text-sm leading-relaxed text-[#1f1b16] shadow-xs">
              Check the{" "}
              <span className="inline-block rounded-md border-b-2 border-[#b45309] bg-[#fcefe3] px-1.5 py-0.5 font-mono text-xs font-medium text-[#1f1b16]">
                repair bill
              </span>{" "}
              against the{" "}
              <span className="inline-block rounded-md border-b-2 border-[#0f5c54] bg-[#e6f5ec] px-1.5 py-0.5 font-mono text-xs font-medium text-[#162e26]">
                policy
              </span>{" "}
              before sign-off
              <span
                aria-hidden="true"
                className="animate-caret-blink ml-0.5 inline-block h-4 w-[1.5px] bg-[#162e26] align-middle"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
