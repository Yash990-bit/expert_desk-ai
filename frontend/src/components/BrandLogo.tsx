interface BrandLogoProps {
  size?: "sm" | "md";
  subtitle?: string;
}

/** Shared ExpertDesk AI wordmark matching the lime-and-forest brand identity. */
export function BrandLogo({ size = "md", subtitle }: BrandLogoProps) {
  const iconClass = size === "sm" ? "h-7 w-7 rounded-md" : "h-8 w-8 rounded-lg";
  const textClass = size === "sm" ? "text-sm" : "text-[16px]";
  const badgeClass =
    size === "sm"
      ? "rounded px-1.5 py-0.5 text-[10px]"
      : "rounded-md px-1.5 py-0.5 text-[11px]";

  return (
    <span className="inline-flex items-center gap-2.5">
      <img
        src="/logo.svg"
        alt="ExpertDesk AI"
        className={`${iconClass} shrink-0 object-contain`}
      />
      <span className="leading-tight">
        <span className="inline-flex items-center gap-1.5">
          <span
            className={`${textClass} font-semibold tracking-tight text-[#162e26]`}
          >
            ExpertDesk
          </span>
          <span
            className={`${badgeClass} inline-flex items-center justify-center bg-[#d8ed9e] font-bold leading-none text-[#162e26]`}
          >
            AI
          </span>
        </span>
        {subtitle && (
          <span className="block text-[11px] text-[#7b7266]">{subtitle}</span>
        )}
      </span>
    </span>
  );
}
