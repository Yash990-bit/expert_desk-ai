import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";
import { StatusBadge } from "../../components/StatusBadge";
import { extractApiError } from "../../services/api";
import {
  deleteCaseApi,
  getCaseApi,
  transitionCaseStatusApi,
  updateCaseApi,
} from "../../services/casesApi";
import { listAssignableUsersApi } from "../../services/usersApi";
import type { CaseStatus } from "../../types/case";
import { useAuth } from "../auth/AuthContext";
import { CaseDocumentsSection } from "../documents/CaseDocumentsSection";
import { CaseSearchSection } from "../retrieval/CaseSearchSection";
import { CaseVerificationSection } from "../verification/CaseVerificationSection";
import { CaseWorkflowSection } from "../workflows/CaseWorkflowSection";

const NEXT_STATUS_OPTIONS: Record<CaseStatus, CaseStatus[]> = {
  CREATED: ["DOCUMENTS_PENDING"],
  DOCUMENTS_PENDING: ["PROCESSING"],
  PROCESSING: ["ANALYSIS_COMPLETED"],
  ANALYSIS_COMPLETED: ["NEEDS_REVIEW"],
  NEEDS_REVIEW: ["ESCALATED", "COMPLETED"],
  ESCALATED: ["NEEDS_REVIEW", "COMPLETED"],
  COMPLETED: [],
};

export function CaseDetailPage() {
  const { caseId } = useParams<{ caseId: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const { data: claimCase, isLoading, isError, error } = useQuery({
    queryKey: ["cases", "detail", caseId],
    queryFn: () => getCaseApi(caseId!),
    enabled: Boolean(caseId),
  });

  const canAssign = user?.role === "ADMIN" || user?.role === "SENIOR_REVIEWER";

  const assignableUsersQuery = useQuery({
    queryKey: ["assignable-users"],
    queryFn: listAssignableUsersApi,
    enabled: canAssign,
  });

  const assignMutation = useMutation({
    mutationFn: (assignedTo: string | null) =>
      updateCaseApi(caseId!, { assigned_to: assignedTo }),
    onSuccess: () => {
      setActionError(null);
      setActionSuccess("Case assignment updated.");
      void queryClient.invalidateQueries({ queryKey: ["cases", "detail", caseId] });
      void queryClient.invalidateQueries({ queryKey: ["cases"] });
    },
    onError: (err) => {
      setActionSuccess(null);
      setActionError(extractApiError(err, "Failed to update case assignment"));
    },
  });

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [claimantName, setClaimantName] = useState("");
  const [vehicleReg, setVehicleReg] = useState("");
  const [accidentDate, setAccidentDate] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (claimCase) {
      setTitle(claimCase.title);
      setDescription(claimCase.description ?? "");
      setClaimantName(claimCase.claimant_name);
      setVehicleReg(claimCase.vehicle_registration_number);
      setAccidentDate(claimCase.accident_date);
    }
  }, [claimCase]);

  const updateMutation = useMutation({
    mutationFn: () =>
      updateCaseApi(caseId!, {
        title: title.trim(),
        description: description.trim() || null,
        claimant_name: claimantName.trim(),
        vehicle_registration_number: vehicleReg.trim().toUpperCase(),
        accident_date: accidentDate,
      }),
    onSuccess: async () => {
      setActionError(null);
      setActionSuccess("Case details updated.");
      await queryClient.invalidateQueries({ queryKey: ["cases"] });
    },
    onError: (err) => {
      setActionSuccess(null);
      setActionError(extractApiError(err, "Failed to update case."));
    },
  });

  const transitionMutation = useMutation({
    mutationFn: (targetStatus: CaseStatus) =>
      transitionCaseStatusApi(caseId!, targetStatus),
    onSuccess: async (updated) => {
      setActionError(null);
      setActionSuccess(`Status transitioned to ${updated.status}.`);
      await queryClient.invalidateQueries({ queryKey: ["cases"] });
    },
    onError: (err) => {
      setActionSuccess(null);
      setActionError(extractApiError(err, "Failed to transition status."));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => deleteCaseApi(caseId!),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["cases"] });
      navigate("/cases");
    },
    onError: (err) => {
      setActionError(extractApiError(err, "Failed to delete case."));
    },
  });

  if (isLoading) {
    return <p className="text-sm text-slate-600">Loading case details...</p>;
  }

  if (isError) {
    return (
      <div className="space-y-4">
        <div className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {extractApiError(error, "Case not found or access denied.")}
        </div>
        <Link to="/cases" className="text-sm font-medium text-slate-700 hover:underline">
          Back to Cases
        </Link>
      </div>
    );
  }

  if (!claimCase) return null;

  const canModify =
    user?.role === "ADMIN" ||
    claimCase.created_by === user?.id ||
    (user?.role === "SENIOR_REVIEWER" && claimCase.assigned_to === user?.id);

  const allowedNext = NEXT_STATUS_OPTIONS[claimCase.status] || [];

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    setActionError(null);
    setActionSuccess(null);
    updateMutation.mutate();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <span className="font-mono text-sm font-medium text-[#0f5c54] tabular-nums">
              {claimCase.case_number}
            </span>
            <StatusBadge status={claimCase.status} />
          </div>
          <h1 className="font-display mt-1.5 text-2xl font-medium tracking-[-0.015em] text-[#1f1b16]">
            {claimCase.title}
          </h1>
          <p className="mt-1 text-xs text-[#7b7266] tabular-nums">
            Created {new Date(claimCase.created_at).toLocaleString()}
            {claimCase.creator ? ` by ${claimCase.creator.full_name}` : ""}
          </p>
        </div>

        <Link
          to="/cases"
          className="rounded-lg border border-[#1f1b16]/15 bg-[#fdfbf7] px-3.5 py-2 text-sm font-medium text-[#1f1b16] hover:bg-[#efe9df]"
        >
          Back to Cases
        </Link>
      </div>

      {actionError && (
        <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {actionError}
        </div>
      )}

      {actionSuccess && (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {actionSuccess}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <form
          onSubmit={handleSave}
          className="space-y-4 rounded-xl border border-[#1f1b16]/10 bg-[#fdfbf7] p-6 lg:col-span-2"
        >
          <h2 className="text-sm font-medium text-[#1f1b16]">Case Information</h2>

          <div>
            <label htmlFor="detailTitle" className="block text-sm font-medium text-slate-700">
              Title
            </label>
            <input
              id="detailTitle"
              type="text"
              disabled={!canModify}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="detailClaimant" className="block text-sm font-medium text-slate-700">
                Claimant Name
              </label>
              <input
                id="detailClaimant"
                type="text"
                disabled={!canModify}
                value={claimantName}
                onChange={(e) => setClaimantName(e.target.value)}
                className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
              />
            </div>
            <div>
              <label htmlFor="detailVehicle" className="block text-sm font-medium text-slate-700">
                Vehicle Registration
              </label>
              <input
                id="detailVehicle"
                type="text"
                disabled={!canModify}
                value={vehicleReg}
                onChange={(e) => setVehicleReg(e.target.value)}
                className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm uppercase disabled:bg-slate-50"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-slate-700">Claim Type</label>
              <input
                type="text"
                disabled
                value={claimCase.claim_type}
                className="mt-1 block w-full rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600"
              />
            </div>
            <div>
              <label htmlFor="detailDate" className="block text-sm font-medium text-slate-700">
                Accident Date
              </label>
              <input
                id="detailDate"
                type="date"
                disabled={!canModify}
                value={accidentDate}
                onChange={(e) => setAccidentDate(e.target.value)}
                className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
              />
            </div>
          </div>

          <div>
            <label htmlFor="detailDesc" className="block text-sm font-medium text-slate-700">
              Description
            </label>
            <textarea
              id="detailDesc"
              rows={4}
              disabled={!canModify}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
            />
          </div>

          {canModify && (
            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={updateMutation.isPending}
                className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {updateMutation.isPending ? "Saving..." : "Save Changes"}
              </button>
            </div>
          )}
        </form>

        <div className="space-y-4">
          <div className="rounded-xl border border-[#1f1b16]/10 bg-[#fdfbf7] p-5">
            <h2 className="text-sm font-medium text-[#1f1b16]">Workflow Status</h2>
            <p className="mt-1 text-xs text-slate-500">
              Controlled status transitions enforced by the backend state machine.
            </p>
            <div className="mt-3">
              <StatusBadge status={claimCase.status} />
            </div>

            {canModify && allowedNext.length > 0 && (
              <div className="mt-4 space-y-2">
                <p className="text-xs font-medium text-slate-700">Available transitions:</p>
                <div className="flex flex-wrap gap-2">
                  {allowedNext.map((nextStatus) => (
                    <button
                      key={nextStatus}
                      type="button"
                      disabled={transitionMutation.isPending}
                      onClick={() => transitionMutation.mutate(nextStatus)}
                      className="rounded-md border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-100 disabled:opacity-50"
                    >
                      Move to {nextStatus.replace(/_/g, " ")}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-[#1f1b16]/10 bg-[#fdfbf7] p-5 text-xs text-[#5e554a] space-y-2">
            <h2 className="text-sm font-medium text-[#1f1b16]">Case Metadata</h2>
            <p>
              <span className="font-medium text-slate-700">Case ID:</span>{" "}
              <span className="font-mono">{claimCase.id}</span>
            </p>
            <p>
              <span className="font-medium text-slate-700">Creator:</span>{" "}
              {claimCase.creator?.full_name ?? claimCase.created_by}
            </p>
            <p>
              <span className="font-medium text-slate-700">Assigned To:</span>{" "}
              {claimCase.assignee ? claimCase.assignee.full_name : "Unassigned"}
            </p>
            {canAssign && (
              <div className="pt-1">
                <label
                  htmlFor="assign-case-select"
                  className="block font-medium text-slate-700 mb-1"
                >
                  Reassign Case
                </label>
                <select
                  id="assign-case-select"
                  value={claimCase.assigned_to ?? ""}
                  disabled={assignMutation.isPending || assignableUsersQuery.isLoading}
                  onChange={(e) =>
                    assignMutation.mutate(e.target.value ? e.target.value : null)
                  }
                  className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none"
                >
                  <option value="">Unassigned</option>
                  {(assignableUsersQuery.data ?? []).map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.full_name} ({u.role})
                    </option>
                  ))}
                </select>
              </div>
            )}
            <p>
              <span className="font-medium text-slate-700">Last Updated:</span>{" "}
              {new Date(claimCase.updated_at).toLocaleString()}
            </p>
          </div>

          {user?.role === "ADMIN" && (
            <div className="rounded-lg border border-red-200 bg-white p-5 shadow-xs">
              <h2 className="text-sm font-semibold text-red-700">Administration</h2>
              <p className="mt-1 text-xs text-slate-600">
                Soft-delete hides this case from active workflows while preserving database records.
              </p>
              <button
                type="button"
                disabled={deleteMutation.isPending}
                onClick={() => deleteMutation.mutate()}
                className="mt-3 rounded-md border border-red-300 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100 disabled:opacity-50"
              >
                {deleteMutation.isPending ? "Deleting..." : "Soft Delete Case"}
              </button>
            </div>
          )}
        </div>
      </div>

      <CaseDocumentsSection caseId={claimCase.id} canModify={Boolean(canModify)} />

      <CaseWorkflowSection caseId={claimCase.id} />

      <CaseVerificationSection caseId={claimCase.id} />

      <CaseSearchSection caseId={claimCase.id} />
    </div>
  );
}
