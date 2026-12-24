const TAG_STYLES: Record<string, { pill: string; dot: string }> = {
  policy: {
    pill: "border-[#0f5c54]/20 bg-[#e6f5ec] text-[#162e26]",
    dot: "bg-[#0f5c54]",
  },
  "claim form": {
    pill: "border-[#6366f1]/25 bg-[#ece9fc] text-[#1f1b16]",
    dot: "bg-[#6366f1]",
  },
  "repair bill": {
    pill: "border-[#b45309]/25 bg-[#fcefe3] text-[#1f1b16]",
    dot: "bg-[#b45309]",
  },
  "police report": {
    pill: "border-[#0f5c54]/25 bg-[#d8ed9e]/55 text-[#162e26]",
    dot: "bg-[#0f5c54]",
  },
  "all 4 files": {
    pill: "border-[#1f1b16]/15 bg-[#f7f4ee] text-[#1f1b16]",
    dot: "bg-[#162e26]",
  },
  review: {
    pill: "border-[#b45309]/25 bg-[#fcefe3] text-[#1f1b16]",
    dot: "bg-[#b45309]",
  },
};

const PRACTICE_COLUMNS: {
  offsetClass: string;
  items: { quote: string; tags: string[] }[];
}[] = [
  {
    offsetClass: "",
    items: [
      {
        quote:
          "“Check if this accident is covered and list any deductibles that apply.”",
        tags: ["policy", "claim form", "repair bill"],
      },
      {
        quote:
          "“Did the accident happen while the insurance policy was active?”",
        tags: ["policy", "police report"],
      },
      {
        quote:
          "“Compare the repair bill total against the garage estimate and policy limit.”",
        tags: ["repair bill", "policy"],
      },
    ],
  },
  {
    offsetClass: "lg:mt-8",
    items: [
      {
        quote: "“Does the garage repair bill match the initial estimate?”",
        tags: ["repair bill"],
      },
      {
        quote:
          "“Show the exact policy page and clause for bumper and glass damage.”",
        tags: ["policy"],
      },
      {
        quote:
          "“Compare the police report date and location with the claim form.”",
        tags: ["police report", "claim form"],
      },
    ],
  },
  {
    offsetClass: "",
    items: [
      {
        quote:
          "“Verify the car number and owner name across both the policy and claim form.”",
        tags: ["policy", "claim form"],
      },
      {
        quote:
          "“Summarize all flagged mismatches and missing files before I sign off.”",
        tags: ["all 4 files", "review"],
      },
    ],
  },
];

/** Staggered 3-column section showing real questions reviewers can ask ExpertDesk AI. */
export function PracticePromptsSection() {
  return (
    <section
      id="in-practice"
      className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20 space-y-12"
    >
      {/* Top Heading */}
      <div className="max-w-xl space-y-3">
        <span className="inline-flex items-center rounded-full border border-[#1f1b16]/12 bg-[#fdfbf7] px-3 py-1 font-mono text-[11px] font-medium text-[#5e554a]">
          In practice
        </span>
        <h2 className="font-display text-3xl font-medium leading-[1.12] tracking-[-0.02em] text-[#162e26] sm:text-4xl">
          Questions you can ask{" "}
          <span className="block text-[#7b7266]">
            once every claim file is in one place.
          </span>
        </h2>
      </div>

      {/* Staggered 3-Column Speech-Bubble Grid */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3 lg:items-start">
        {PRACTICE_COLUMNS.map((col, colIdx) => (
          <div key={colIdx} className={`space-y-6 ${col.offsetClass}`}>
            {col.items.map((item) => (
              <div key={item.quote} className="space-y-2.5">
                <div className="rounded-2xl rounded-bl-sm border border-[#1f1b16]/8 bg-white p-5 shadow-[0_8px_24px_rgba(31,27,22,0.04)]">
                  <p className="text-[13px] leading-relaxed text-[#1f1b16]">
                    {item.quote}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 pl-1">
                  {item.tags.map((tag) => {
                    const style = TAG_STYLES[tag] ?? TAG_STYLES.policy;
                    return (
                      <span
                        key={tag}
                        className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-0.5 font-mono text-[11px] font-medium ${style.pill}`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
                        {tag}
                      </span>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}
