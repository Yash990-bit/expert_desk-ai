import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { extractApiError } from "../../services/api";
import { createCaseApi } from "../../services/casesApi";

const SUPPORTED_DOCUMENTS = [
  "Motor Insurance Policy",
  "Signed Claim Form",
  "Garage Repair Estimate",
  "Final Repair Invoice",
  "Police / Incident Report",
];

function formatPreviewDate(dateStr: string): string {
  if (!dateStr) return "Select date";
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function CreateCasePage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [vehicleReg, setVehicleReg] = useState("");
  const [claimantName, setClaimantName] = useState("");
  const [accidentDate, setAccidentDate] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const todayIso = new Date().toISOString().split("T")[0];

  const titleError =
    title.trim().length < 3 ? "Enter at least 3 characters" : null;
  const claimantError =
    claimantName.trim().length < 2 ? "Enter at least 2 characters" : null;
  const vehicleError =
    vehicleReg.trim().length < 2 ? "Enter at least 2 characters" : null;
  const dateError = !accidentDate
    ? "Accident date is required."
    : accidentDate > todayIso
      ? "Accident date cannot be in the future."
      : null;

  const fieldErrors = [titleError, claimantError, vehicleError, dateError];
  const activeErrorCount = fieldErrors.filter(Boolean).length;

  const showTitleError = Boolean(titleError && submitted);
  const showClaimantError = Boolean(claimantError && submitted);
  const showVehicleError = Boolean(vehicleError && submitted);
  const showDateError = Boolean(
    dateError && (accidentDate > todayIso || submitted)
  );

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    setApiError(null);

    if (activeErrorCount > 0) {
      return;
    }

    setIsSubmitting(true);
    try {
      const created = await createCaseApi({
        title: title.trim(),
        description: description.trim() || undefined,
        claim_type: "MOTOR_INSURANCE",
        vehicle_registration_number: vehicleReg.trim().toUpperCase(),
        claimant_name: claimantName.trim(),
        accident_date: accidentDate,
      });
      await queryClient.invalidateQueries({ queryKey: ["cases"] });
      navigate(`/cases/${created.id}`);
    } catch (err) {
      setApiError(extractApiError(err, "Failed to create case."));
    } finally {
      setIsSubmitting(false);
    }
  };

  const inputBaseClass =
    "mt-1.5 block h-11 w-full rounded-xl border bg-[#f7f4ee]/60 px-3.5 text-sm text-[#1f1b16] placeholder:text-[#7b7266] focus:bg-white focus:outline-none";

  return (
    <div className="space-y-7">
      {/* Top Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <span className="inline-flex items-center rounded-full border border-[#1f1b16]/12 bg-white px-3 py-0.5 font-mono text-[11px] font-medium text-[#5e554a]">
            New Claim
          </span>
          <h1 className="font-display text-3xl font-medium tracking-[-0.02em] text-[#162e26]">
            Create Claim Case
          </h1>
        </div>

        <Link
          to="/cases"
          className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#1f1b16]/15 bg-white px-4 text-sm font-medium text-[#162e26] transition-colors hover:bg-[#efe9df]/60"
        >
          <span aria-hidden="true">←</span>
          <span>Back to cases</span>
        </Link>
      </div>

      {apiError && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {apiError}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left: Claim Intake Form */}
        <form
          noValidate
          onSubmit={handleSubmit}
          className="space-y-5 rounded-3xl border border-[#1f1b16]/10 bg-white p-6 sm:p-8 shadow-[0_8px_28px_rgba(31,27,22,0.04)] lg:col-span-7"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1f1b16]/8 pb-4">
            <div>
              <h2 className="font-display text-2xl font-medium text-[#162e26]">
                Claim Intake Details
              </h2>
              <p className="mt-1 text-xs text-[#7b7266]">
                These details are checked against your uploaded claim documents.
              </p>
            </div>
          </div>

          {submitted && activeErrorCount > 0 && (
            <div className="rounded-2xl border border-[#b94a48]/25 bg-[#fdf2f2] px-4 py-2.5 text-xs font-medium text-[#9b2c25]">
              Fix {activeErrorCount}{" "}
              {activeErrorCount === 1 ? "field" : "fields"} to create the case.
            </div>
          )}

          <div>
            <label
              htmlFor="title"
              className="block text-xs font-semibold text-[#162e26]"
            >
              Case title *
            </label>
            <input
              id="title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Motor Claim - Rear Bumper Collision"
              className={`${inputBaseClass} ${
                showTitleError
                  ? "border-[#b94a48]/60 focus:border-[#9b2c25]"
                  : "border-[#1f1b16]/12 focus:border-[#0f5c54]"
              }`}
            />
            {showTitleError && (
              <p className="mt-1.5 text-xs font-medium text-[#9b2c25]">
                {titleError}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="claimantName"
                className="block text-xs font-semibold text-[#162e26]"
              >
                Claimant name *
              </label>
              <input
                id="claimantName"
                type="text"
                value={claimantName}
                onChange={(e) => setClaimantName(e.target.value)}
                placeholder="Rohan Sharma"
                className={`${inputBaseClass} ${
                  showClaimantError
                    ? "border-[#b94a48]/60 focus:border-[#9b2c25]"
                    : "border-[#1f1b16]/12 focus:border-[#0f5c54]"
                }`}
              />
              <p
                className={`mt-1.5 text-xs ${
                  showClaimantError
                    ? "font-medium text-[#9b2c25]"
                    : "text-[#7b7266]"
                }`}
              >
                {showClaimantError
                  ? claimantError
                  : "Name as written on the policy"}
              </p>
            </div>

            <div>
              <label
                htmlFor="vehicleReg"
                className="block text-xs font-semibold text-[#162e26]"
              >
                Vehicle registration number *
              </label>
              <input
                id="vehicleReg"
                type="text"
                value={vehicleReg}
                onChange={(e) => setVehicleReg(e.target.value)}
                placeholder="DL01AB1234"
                className={`${inputBaseClass} font-mono uppercase ${
                  showVehicleError
                    ? "border-[#b94a48]/60 focus:border-[#9b2c25]"
                    : "border-[#1f1b16]/12 focus:border-[#0f5c54]"
                }`}
              />
              <p
                className={`mt-1.5 text-xs ${
                  showVehicleError
                    ? "font-medium text-[#9b2c25]"
                    : "text-[#7b7266]"
                }`}
              >
                {showVehicleError
                  ? vehicleError
                  : "Saved in capital letters"}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="claimType"
                className="block text-xs font-semibold text-[#162e26]"
              >
                Claim type
              </label>
              <div
                id="claimType"
                className="mt-1.5 flex h-11 w-full items-center gap-2 rounded-xl border border-[#1f1b16]/10 bg-[#efe9df]/70 px-3.5 text-sm font-medium text-[#5e554a]"
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 20 20"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  className="h-4 w-4 shrink-0 text-[#5e554a]"
                >
                  <rect x="4" y="9" width="12" height="8" rx="2" />
                  <path d="M7 9V6.5a3 3 0 0 1 6 0V9" />
                </svg>
                <span>Motor insurance</span>
              </div>
              <p className="mt-1.5 text-xs text-[#7b7266]">
                Only motor claims are supported
              </p>
            </div>

            <div>
              <label
                htmlFor="accidentDate"
                className="block text-xs font-semibold text-[#162e26]"
              >
                Accident date *
              </label>
              <input
                id="accidentDate"
                type="date"
                max={todayIso}
                value={accidentDate}
                onChange={(e) => setAccidentDate(e.target.value)}
                className={`${inputBaseClass} ${
                  showDateError
                    ? "border-[#b94a48]/60 focus:border-[#9b2c25]"
                    : "border-[#1f1b16]/12 focus:border-[#0f5c54]"
                }`}
              />
              {showDateError && (
                <p className="mt-1.5 text-xs font-medium text-[#9b2c25]">
                  {dateError}
                </p>
              )}
            </div>
          </div>

          <div>
            <label
              htmlFor="description"
              className="block text-xs font-semibold text-[#162e26]"
            >
              Incident description (optional)
            </label>
            <textarea
              id="description"
              rows={4}
              maxLength={4000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What happened, where, and which parts were damaged?"
              className="mt-1.5 block w-full rounded-xl border border-[#1f1b16]/12 bg-[#f7f4ee]/60 px-3.5 py-2.5 text-sm text-[#1f1b16] placeholder:text-[#7b7266] focus:border-[#0f5c54] focus:bg-white focus:outline-none"
            />
            <div className="mt-1.5 flex justify-end">
              <span className="font-mono text-xs text-[#7b7266]">
                {description.length} / 4000
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[#1f1b16]/8 pt-5">
            <Link
              to="/cases"
              className="inline-flex h-10 items-center rounded-full border border-[#1f1b16]/15 bg-white px-5 text-sm font-medium text-[#162e26] transition-colors hover:bg-[#efe9df]/60"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex h-10 items-center rounded-full bg-[#0f5c54] px-6 text-sm font-medium text-white transition-colors hover:bg-[#0b4842] disabled:opacity-50"
            >
              {isSubmitting ? "Creating Case..." : "Create Claim Case"}
            </button>
          </div>
        </form>

        {/* Right: Live Case Preview + Supported Documents */}
        <aside className="space-y-5 lg:col-span-5">
          {/* Live Dark Green Case Preview */}
          <div className="relative overflow-hidden rounded-3xl bg-[#162e26] p-6 text-white shadow-[0_14px_36px_rgba(22,46,38,0.14)]">
            <svg
              aria-hidden="true"
              viewBox="0 0 260 220"
              fill="none"
              className="pointer-events-none absolute right-0 top-10 h-44 w-52 opacity-40"
            >
              <g transform="translate(168 110) rotate(-18)">
                <rect
                  x="-58"
                  y="-86"
                  width="116"
                  height="172"
                  rx="10"
                  stroke="#3f5d4d"
                  strokeWidth="1"
                  strokeDasharray="4 4"
                />
                <path d="M-64 -70 V-92 H-42" stroke="#537563" strokeWidth="1.4" />
                <path d="M42 -92 H64 V-70" stroke="#537563" strokeWidth="1.4" />
                <path d="M-64 70 V92 H-42" stroke="#537563" strokeWidth="1.4" />
                <path d="M42 92 H64 V70" stroke="#537563" strokeWidth="1.4" />

                <rect
                  x="-34"
                  y="-66"
                  width="68"
                  height="132"
                  rx="24"
                  fill="#1f3d32"
                  fillOpacity="0.65"
                  stroke="#658974"
                  strokeWidth="1.4"
                />
                <path
                  d="M-24 -42 C-10 -50 10 -50 24 -42"
                  stroke="#537563"
                  strokeWidth="1.1"
                />
                <path
                  d="M-24 -26 C-12 -33 12 -33 24 -26 L20 -6 C8 -10 -8 -10 -20 -6 Z"
                  fill="#162e26"
                  fillOpacity="0.7"
                  stroke="#658974"
                  strokeWidth="1.2"
                />
                <path
                  d="M-20 26 C-8 30 8 30 20 26 L23 43 C10 49 -10 49 -23 43 Z"
                  fill="#162e26"
                  fillOpacity="0.7"
                  stroke="#658974"
                  strokeWidth="1.2"
                />
                <rect
                  x="-19"
                  y="-4"
                  width="38"
                  height="28"
                  rx="8"
                  stroke="#537563"
                  strokeWidth="1.1"
                />
                <path
                  d="M-34 -20 L-41 -17 L-41 -11 L-34 -12"
                  stroke="#658974"
                  strokeWidth="1.2"
                />
                <path
                  d="M34 -20 L41 -17 L41 -11 L34 -12"
                  stroke="#658974"
                  strokeWidth="1.2"
                />
                <path
                  d="M-6 10 L-1.5 14.5 L7 5.5"
                  stroke="#7fa289"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>
              <path d="M188 70 H232" stroke="#4c6c5b" strokeWidth="1" />
              <circle cx="188" cy="70" r="3" fill="#7c946e" />
              <path d="M218 148 H248" stroke="#4c6c5b" strokeWidth="1" />
              <circle cx="218" cy="148" r="2.5" fill="#7c946e" />
            </svg>

            <div className="relative z-10 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-medium tracking-[0.16em] text-[#d8ed9e]">
                  LIVE CASE PREVIEW
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#efe9df] px-3 py-0.5 text-xs font-semibold text-[#162e26]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#5e554a]" />
                  Created
                </span>
              </div>

              <div className="space-y-2">
                <h2 className="font-display text-2xl font-medium leading-snug text-white">
                  {title.trim() || "Motor Claim Title"}
                </h2>
                <div>
                  <span className="inline-flex items-center rounded-md bg-white px-2.5 py-0.5 font-mono text-xs font-semibold text-[#162e26]">
                    {vehicleReg.trim().toUpperCase() || "DL01AB1234"}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-white/75 line-clamp-3">
                  {description.trim() ||
                    "Incident summary will appear here once entered."}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 border-t border-white/15 pt-4">
                <div>
                  <p className="text-[11px] text-white/65">Claimant</p>
                  <p className="mt-0.5 truncate text-xs font-semibold text-white">
                    {claimantName.trim() || "—"}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-white/65">Accident date</p>
                  <p className="mt-0.5 text-xs font-semibold text-white">
                    {formatPreviewDate(accidentDate)}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Supported Claim Documents */}
          <div className="rounded-3xl border border-[#1f1b16]/10 bg-white p-6 shadow-[0_6px_20px_rgba(31,27,22,0.03)] space-y-3">
            <h2 className="font-display text-xl font-medium text-[#162e26]">
              Documents to upload next
            </h2>
            <p className="text-xs text-[#5e554a]">
              Once created, upload these PDFs inside the case workspace:
            </p>
            <ul className="space-y-2 text-xs text-[#162e26]">
              {SUPPORTED_DOCUMENTS.map((doc) => (
                <li
                  key={doc}
                  className="flex items-center gap-2.5 rounded-xl bg-[#f7f4ee] px-3.5 py-2.5 font-medium"
                >
                  <span className="h-2 w-2 shrink-0 rounded-full bg-[#0f5c54]" />
                  <span>{doc}</span>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
