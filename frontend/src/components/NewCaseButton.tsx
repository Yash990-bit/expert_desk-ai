import { useState } from "react";
import { Link } from "react-router-dom";

export function useCarDrive() {
  const [phase, setPhase] = useState<"idle" | "active" | "exiting">("idle");

  const onMouseEnter = () => {
    setPhase("active");
  };

  const onMouseLeave = () => {
    setPhase((prev) => (prev === "active" ? "exiting" : "idle"));
  };

  const onTransitionEnd = () => {
    setPhase((prev) => (prev === "exiting" ? "idle" : prev));
  };

  return { phase, onMouseEnter, onMouseLeave, onTransitionEnd };
}

export function NewCasePillButton() {
  const { phase, onMouseEnter, onMouseLeave, onTransitionEnd } = useCarDrive();

  const carTransformClass =
    phase === "active"
      ? "translate-x-0 opacity-100 transition-all duration-300 ease-out"
      : phase === "exiting"
        ? "translate-x-28 opacity-0 transition-all duration-300 ease-in"
        : "-translate-x-8 opacity-0 transition-none";

  return (
    <Link
      to="/cases/new"
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      className={`relative inline-flex h-10 items-center overflow-hidden rounded-full bg-[#0f5c54] pr-5 text-sm font-medium text-white transition-all duration-300 hover:bg-[#0b4842] motion-reduce:transition-none ${
        phase === "active" ? "pl-10" : "pl-5"
      }`}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 28 14"
        fill="none"
        onTransitionEnd={onTransitionEnd}
        className={`pointer-events-none absolute left-3 h-3.5 w-6 motion-reduce:transition-none ${carTransformClass}`}
      >
        <path
          d="M3 9.5H2.2C1.5 9.5 1 9 1 8.3V6.8C1 6.1 1.5 5.5 2.2 5.4L5.5 4.8L8.8 2C9.4 1.5 10.1 1.2 10.9 1.2H17.2C18.2 1.2 19.1 1.6 19.8 2.3L22.2 4.8L25.4 5.5C26.3 5.7 27 6.5 27 7.4V8.3C27 9 26.5 9.5 25.8 9.5H24.6"
          stroke="#d8ed9e"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M9.5 9.5H18.5"
          stroke="#d8ed9e"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <circle cx="6.5" cy="10" r="2.2" fill="#d8ed9e" />
        <circle cx="21.5" cy="10" r="2.2" fill="#d8ed9e" />
      </svg>
      <span>+ New case</span>
    </Link>
  );
}
