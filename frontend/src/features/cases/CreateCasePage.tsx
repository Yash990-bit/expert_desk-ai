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

export function CreateCasePage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [vehicleReg, setVehicleReg] = useState("");
  const [claimantName, setClaimantName] = useState("");
  const [accidentDate, setAccidentDate] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (
      title.trim().length < 3 ||
      claimantName.trim().length < 2 ||
      vehicleReg.trim().length < 2
    ) {
      setError("Please fill in all required fields with valid values.");
      return;
    }
    if (!accidentDate) {
      setError("Accident date is required.");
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
      setError(extractApiError(err, "Failed to create case."));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-3xl font-medium tracking-[-0.02em] text-[#1f1b16]">
            Create Claim Case
          </h1>
          <p className="text-sm text-[#5e554a]">
            Register a new motor insurance claim case to begin document intake and verification
          </p>
        </div>
        <Link
          to="/cases"
          className="inline-flex h-9 items-center rounded-lg border border-[#1f1b16]/15 bg-[#fdfbf7] px-3.5 text-sm font-medium text-[#1f1b16] hover:bg-[#efe9df]"
        >
          Back to Cases
        </Link>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleSubmit}
          className="space-y-5 rounded-xl border border-[#1f1b16]/10 bg-[#fdfbf7] p-6 lg:col-span-8"
        >
          <div className="border-b border-[#1f1b16]/10 pb-3">
            <h2 className="text-sm font-medium text-[#1f1b16]">Claim Intake Details</h2>
            <p className="mt-0.5 text-xs text-[#7b7266]">
              These baseline fields are cross-checked against uploaded PDFs during verification.
            </p>
          </div>

          <div>
            <label htmlFor="title" className="block text-sm font-medium text-[#1f1b16]">
              Case Title *
            </label>
            <input
              id="title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Motor Claim - Rear Bumper Collision"
              className="mt-1.5 block h-10 w-full rounded-lg border border-[#1f1b16]/15 bg-white px-3 text-sm text-[#1f1b16] placeholder:text-[#7b7266] focus:border-[#0f5c54] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="claimantName" className="block text-sm font-medium text-[#1f1b16]">
                Claimant Name *
              </label>
              <input
                id="claimantName"
                type="text"
                required
                value={claimantName}
                onChange={(e) => setClaimantName(e.target.value)}
                placeholder="Rohan Sharma"
                className="mt-1.5 block h-10 w-full rounded-lg border border-[#1f1b16]/15 bg-white px-3 text-sm text-[#1f1b16] placeholder:text-[#7b7266] focus:border-[#0f5c54] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="vehicleReg" className="block text-sm font-medium text-[#1f1b16]">
                Vehicle Registration Number *
              </label>
              <input
                id="vehicleReg"
                type="text"
                required
                value={vehicleReg}
                onChange={(e) => setVehicleReg(e.target.value)}
                placeholder="DL01AB1234"
                className="mt-1.5 block h-10 w-full rounded-lg border border-[#1f1b16]/15 bg-white px-3 font-mono text-sm uppercase text-[#1f1b16] placeholder:text-[#7b7266] focus:border-[#0f5c54] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="claimType" className="block text-sm font-medium text-[#1f1b16]">
                Claim Type
              </label>
              <input
                id="claimType"
                type="text"
                disabled
                value="MOTOR_INSURANCE"
                className="mt-1.5 block h-10 w-full rounded-lg border border-[#1f1b16]/10 bg-[#efe9df]/60 px-3 font-mono text-xs text-[#5e554a]"
              />
            </div>

            <div>
              <label htmlFor="accidentDate" className="block text-sm font-medium text-[#1f1b16]">
                Accident Date *
              </label>
              <input
                id="accidentDate"
                type="date"
                required
                value={accidentDate}
                onChange={(e) => setAccidentDate(e.target.value)}
                className="mt-1.5 block h-10 w-full rounded-lg border border-[#1f1b16]/15 bg-white px-3 text-sm text-[#1f1b16] focus:border-[#0f5c54] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="description" className="block text-sm font-medium text-[#1f1b16]">
              Incident Description
            </label>
            <textarea
              id="description"
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Briefly describe the reported accident, damage scope, and supporting context..."
              className="mt-1.5 block w-full rounded-lg border border-[#1f1b16]/15 bg-white px-3 py-2.5 text-sm text-[#1f1b16] placeholder:text-[#7b7266] focus:border-[#0f5c54] focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-[#1f1b16]/10 pt-4">
            <Link
              to="/cases"
              className="inline-flex h-10 items-center rounded-lg border border-[#1f1b16]/15 bg-white px-4 text-sm font-medium text-[#1f1b16] hover:bg-[#efe9df]"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={isSubmitting}
              className="h-10 rounded-lg bg-[#0f5c54] px-5 text-sm font-medium text-white hover:bg-[#0b4842] disabled:opacity-50"
            >
              {isSubmitting ? "Creating Case..." : "Create Claim Case"}
            </button>
          </div>
        </form>

        {/* Right Context Panel */}
        <aside className="space-y-4 lg:col-span-4">
          <div className="rounded-xl border border-[#1f1b16]/10 bg-[#fdfbf7] p-5 space-y-3">
            <h2 className="text-sm font-medium text-[#1f1b16]">Supported Claim Documents</h2>
            <p className="text-xs text-[#5e554a]">
              After creating the case, upload PDF documents for Docling parsing and indexing:
            </p>
            <ul className="space-y-2 text-xs text-[#1f1b16]">
              {SUPPORTED_DOCUMENTS.map((doc) => (
                <li
                  key={doc}
                  className="flex items-center gap-2.5 rounded-lg border border-[#1f1b16]/8 bg-[#f7f4ee] px-3 py-2"
                >
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#0f5c54]" />
                  <span>{doc}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-xl border border-[#1f1b16]/10 bg-[#fdfbf7] p-5 space-y-2.5">
            <h2 className="text-sm font-medium text-[#1f1b16]">Verification Pipeline</h2>
            <ol className="space-y-2 text-xs text-[#5e554a]">
              <li>1. Docling extracts structured fields with page provenance.</li>
              <li>2. Hybrid RAG (Qdrant + BM25) indexes evidence passages.</li>
              <li>3. Eight deterministic rules evaluate consistency before human review.</li>
            </ol>
          </div>
        </aside>
      </div>
    </div>
  );
}
