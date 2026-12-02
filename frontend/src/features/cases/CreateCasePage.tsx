import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { extractApiError } from "../../services/api";
import { createCaseApi } from "../../services/casesApi";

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

    if (title.trim().length < 3 || claimantName.trim().length < 2 || vehicleReg.trim().length < 2) {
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
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Create Claim Case</h1>
          <p className="text-sm text-slate-600">
            Register a new motor insurance claim case.
          </p>
        </div>
        <Link to="/cases" className="text-sm font-medium text-slate-600 hover:text-slate-900">
          Cancel
        </Link>
      </div>

      {error && (
        <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-lg border border-slate-200 bg-white p-6 shadow-xs"
      >
        <div>
          <label htmlFor="title" className="block text-sm font-medium text-slate-700">
            Case Title *
          </label>
          <input
            id="title"
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Motor Claim - Rear Bumper Collision"
            className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="claimantName" className="block text-sm font-medium text-slate-700">
              Claimant Name *
            </label>
            <input
              id="claimantName"
              type="text"
              required
              value={claimantName}
              onChange={(e) => setClaimantName(e.target.value)}
              placeholder="Rohan Sharma"
              className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="vehicleReg" className="block text-sm font-medium text-slate-700">
              Vehicle Registration Number *
            </label>
            <input
              id="vehicleReg"
              type="text"
              required
              value={vehicleReg}
              onChange={(e) => setVehicleReg(e.target.value)}
              placeholder="DL01AB1234"
              className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm uppercase focus:border-slate-900 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="claimType" className="block text-sm font-medium text-slate-700">
              Claim Type
            </label>
            <input
              id="claimType"
              type="text"
              disabled
              value="MOTOR_INSURANCE"
              className="mt-1 block w-full rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600"
            />
          </div>

          <div>
            <label htmlFor="accidentDate" className="block text-sm font-medium text-slate-700">
              Accident Date *
            </label>
            <input
              id="accidentDate"
              type="date"
              required
              value={accidentDate}
              onChange={(e) => setAccidentDate(e.target.value)}
              className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="description" className="block text-sm font-medium text-slate-700">
            Description
          </label>
          <textarea
            id="description"
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Brief description of the incident..."
            className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
          />
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <Link
            to="/cases"
            className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={isSubmitting}
            className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {isSubmitting ? "Creating..." : "Create Case"}
          </button>
        </div>
      </form>
    </div>
  );
}
