import { useEffect, useRef, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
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

type DetailTab = "overview" | "documents" | "analysis" | "search";

const NEXT_STATUS_OPTIONS: Record<CaseStatus, CaseStatus[]> = {
  CREATED: ["DOCUMENTS_PENDING"],
  DOCUMENTS_PENDING: ["PROCESSING"],
  PROCESSING: ["ANALYSIS_COMPLETED"],
  ANALYSIS_COMPLETED: ["NEEDS_REVIEW"],
  NEEDS_REVIEW: ["ESCALATED", "COMPLETED"],
  ESCALATED: ["NEEDS_REVIEW", "COMPLETED"],
  COMPLETED: [],
};

function formatStatusLabel(key: string): string {
  const lower = key.replace(/_/g, " ").toLowerCase();
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

function AssigneeDropdown({
  value,
  disabled,
  users,
  onChange,
}: {
  value: string;
  disabled: boolean;
  users: Array<{ id: string; full_name: string; role: string }>;
  onChange: (nextId: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onEscape);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onEscape);
    };
  }, [open]);

  const activeUser = users.find((u) => u.id === value);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((prev) => !prev)}
        className="flex h-9 w-full items-center justify-between rounded-xl border border-[#1f1b16]/12 bg-[#f7f4ee] px-3 text-xs font-medium text-[#162e26] transition-colors hover:bg-[#efe9df] focus:border-[#0f5c54] focus:outline-none disabled:opacity-50"
      >
        <span className="truncate">
          {activeUser ? `${activeUser.full_name} (${formatStatusLabel(activeUser.role)})` : "Unassigned"}
        </span>
        <svg
          aria-hidden="true"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          className={`h-3.5 w-3.5 shrink-0 text-[#5e554a] transition-transform duration-150 ${
            open ? "rotate-180" : ""
          }`}
        >
          <path d="M4 6l4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open && (
        <div className="animate-dropdown-in origin-top-left absolute left-0 right-0 z-30 mt-1.5 max-h-56 overflow-y-auto rounded-2xl border border-[#1f1b16]/10 bg-white p-1.5 shadow-[0_12px_32px_rgba(31,27,22,0.12)]">
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onChange(null);
            }}
            className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-medium transition-colors ${
              value === ""
                ? "bg-[#e6f5ec] text-[#0f5c54]"
                : "text-[#162e26] hover:bg-[#f7f4ee]"
            }`}
          >
            <span>Unassigned</span>
          </button>
          {users.map((u) => {
            const selected = u.id === value;
            return (
              <button
                key={u.id}
                type="button"
                onClick={() => {
                  setOpen(false);
                  onChange(u.id);
                }}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-medium transition-colors ${
                  selected
                    ? "bg-[#e6f5ec] text-[#0f5c54]"
                    : "text-[#162e26] hover:bg-[#f7f4ee]"
                }`}
              >
                <span className="truncate">{u.full_name}</span>
                <span className="ml-2 shrink-0 text-[10px] text-[#7b7266]">
                  {formatStatusLabel(u.role)}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function CaseDetailPage() {
  const { caseId } = useParams<{ caseId: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const tabParam = searchParams.get("tab");
  const activeTab: DetailTab =
    tabParam === "documents" ||
    tabParam === "analysis" ||
    tabParam === "search"
      ? tabParam
      : "overview";

  const setActiveTab = (nextTab: DetailTab) => {
    const nextParams = new URLSearchParams(searchParams);
    if (nextTab === "overview") {
      nextParams.delete("tab");
    } else {
      nextParams.set("tab", nextTab);
    }
    setSearchParams(nextParams, { replace: true });
  };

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
        version: claimCase?.version,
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
      setActionSuccess(`Status moved to ${formatStatusLabel(updated.status)}.`);
      await queryClient.invalidateQueries({ queryKey: ["cases"] });
    },
    onError: (err) => {
      setActionSuccess(null);
      setActionError(extractApiError(err, "Failed to update status."));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => deleteCaseApi(caseId!),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["cases"] });
      navigate("/cases");
    },
    onError: (err) => {
      setActionError(extractApiError(err, "Failed to archive case."));
    },
  });

  if (isLoading) {
    return <p className="text-sm text-[#5e554a]">Loading case details...</p>;
  }

  if (isError) {
    return (
      <div className="space-y-4">
        <div className="rounded-2xl border border-[#b94a48]/25 bg-[#fdf2f2] p-4 text-sm text-[#9b2c25]">
          {extractApiError(error, "Case not found or access denied.")}
        </div>
        <Link to="/cases" className="text-sm font-medium text-[#162e26] hover:underline">
          ← Back to Cases
        </Link>
      </div>
    );
  }

  if (!claimCase) return null;

  const canModify =
    user?.role === "ADMIN" ||
    claimCase.created_by === user?.id ||
    (user?.role === "SENIOR_REVIEWER" && claimCase.assigned_to === user?.id);

  const canComplete = user?.role === "ADMIN" || user?.role === "SENIOR_REVIEWER";
  const allowedNext = (NEXT_STATUS_OPTIONS[claimCase.status] || []).filter(
    (s) => s !== "COMPLETED" || canComplete
  );

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    setActionError(null);
    setActionSuccess(null);
    updateMutation.mutate();
  };

  const tabs: Array<{ id: DetailTab; label: string }> = [
    { id: "overview", label: "Overview & Details" },
    { id: "documents", label: "Documents" },
    { id: "analysis", label: "Analysis & Checks" },
    { id: "search", label: "Policy Search" },
  ];

  const inputClass =
    "mt-1.5 block h-10 w-full rounded-xl border border-[#1f1b16]/12 bg-[#f7f4ee]/60 px-3.5 text-sm text-[#1f1b16] focus:border-[#0f5c54] focus:bg-white focus:outline-none disabled:bg-[#efe9df]/60 disabled:text-[#5e554a]";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-mono text-sm font-semibold text-[#0f5c54] tabular-nums">
              {claimCase.case_number}
            </span>
            <StatusBadge status={claimCase.status} />
            <span className="rounded-md border border-[#1f1b16]/12 bg-white px-2.5 py-0.5 font-mono text-xs font-medium text-[#162e26]">
              {claimCase.vehicle_registration_number}
            </span>
          </div>
          <h1 className="font-display text-3xl font-medium tracking-[-0.02em] text-[#162e26]">
            {claimCase.title}
          </h1>
          <p className="text-xs text-[#7b7266] tabular-nums">
            Created {new Date(claimCase.created_at).toLocaleString()}
            {claimCase.creator ? ` by ${claimCase.creator.full_name}` : ""}
          </p>
        </div>

        <Link
          to="/cases"
          className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#1f1b16]/15 bg-white px-4 text-sm font-medium text-[#162e26] transition-colors hover:bg-[#efe9df]/60"
        >
          <span aria-hidden="true">←</span>
          <span>Back to Cases</span>
        </Link>
      </div>

      {actionError && (
        <div className="rounded-2xl border border-[#b94a48]/25 bg-[#fdf2f2] px-4 py-3 text-sm text-[#9b2c25]">
          {actionError}
        </div>
      )}

      {actionSuccess && (
        <div className="rounded-2xl border border-[#0f5c54]/20 bg-[#e6f5ec] px-4 py-3 text-sm text-[#0f5c54]">
          {actionSuccess}
        </div>
      )}

      {/* Clean Tab Bar */}
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#1f1b16]/10 bg-white p-1.5 shadow-[0_4px_16px_rgba(31,27,22,0.03)]">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-xl px-4 py-2 text-xs sm:text-sm font-medium transition-colors ${
                isActive
                  ? "bg-[#0f5c54] text-white"
                  : "text-[#5e554a] hover:bg-[#f7f4ee] hover:text-[#162e26]"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab 1: Overview & Details */}
      {activeTab === "overview" && (
        <div key="overview" className="animate-page-fade grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleSave}
            className="space-y-4 rounded-3xl border border-[#1f1b16]/10 bg-white p-6 sm:p-7 shadow-[0_8px_28px_rgba(31,27,22,0.04)] lg:col-span-8"
          >
            <div className="border-b border-[#1f1b16]/8 pb-3">
              <h2 className="font-display text-2xl font-medium text-[#162e26]">
                Case Information
              </h2>
            </div>

            <div>
              <label htmlFor="detailTitle" className="block text-xs font-semibold text-[#162e26]">
                Title
              </label>
              <input
                id="detailTitle"
                type="text"
                disabled={!canModify}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className={inputClass}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="detailClaimant"
                  className="block text-xs font-semibold text-[#162e26]"
                >
                  Claimant Name
                </label>
                <input
                  id="detailClaimant"
                  type="text"
                  disabled={!canModify}
                  value={claimantName}
                  onChange={(e) => setClaimantName(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label
                  htmlFor="detailVehicle"
                  className="block text-xs font-semibold text-[#162e26]"
                >
                  Vehicle Registration
                </label>
                <input
                  id="detailVehicle"
                  type="text"
                  disabled={!canModify}
                  value={vehicleReg}
                  onChange={(e) => setVehicleReg(e.target.value)}
                  className={`${inputClass} font-mono uppercase`}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#162e26]">
                  Claim Type
                </label>
                <input
                  type="text"
                  disabled
                  value="Motor insurance"
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="detailDate" className="block text-xs font-semibold text-[#162e26]">
                  Accident Date
                </label>
                <input
                  id="detailDate"
                  type="date"
                  disabled={!canModify}
                  value={accidentDate}
                  onChange={(e) => setAccidentDate(e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>

            <div>
              <label htmlFor="detailDesc" className="block text-xs font-semibold text-[#162e26]">
                Description
              </label>
              <textarea
                id="detailDesc"
                rows={4}
                disabled={!canModify}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="mt-1.5 block w-full rounded-xl border border-[#1f1b16]/12 bg-[#f7f4ee]/60 px-3.5 py-2.5 text-sm text-[#1f1b16] focus:border-[#0f5c54] focus:bg-white focus:outline-none disabled:bg-[#efe9df]/60 disabled:text-[#5e554a]"
              />
            </div>

            {canModify && (
              <div className="flex justify-end border-t border-[#1f1b16]/8 pt-4">
                <button
                  type="submit"
                  disabled={updateMutation.isPending}
                  className="inline-flex h-10 items-center rounded-full bg-[#0f5c54] px-6 text-sm font-medium text-white transition-colors hover:bg-[#0b4842] disabled:opacity-50"
                >
                  {updateMutation.isPending ? "Saving..." : "Save Changes"}
                </button>
              </div>
            )}
          </form>

          <div className="space-y-4 lg:col-span-4">
            {/* Workflow Status */}
            <div className="rounded-3xl border border-[#1f1b16]/10 bg-white p-5 shadow-[0_6px_20px_rgba(31,27,22,0.03)]">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-xl font-medium text-[#162e26]">
                  Claim Status
                </h2>
                <StatusBadge status={claimCase.status} />
              </div>

              {/* 4-step visual stage progress */}
              <div className="mt-4 grid grid-cols-4 gap-1.5">
                {[
                  {
                    label: "Intake",
                    active:
                      claimCase.status === "CREATED" ||
                      claimCase.status === "DOCUMENTS_PENDING",
                    done: ![
                      "CREATED",
                      "DOCUMENTS_PENDING",
                    ].includes(claimCase.status),
                  },
                  {
                    label: "Checking",
                    active:
                      claimCase.status === "PROCESSING" ||
                      claimCase.status === "ANALYSIS_COMPLETED",
                    done: [
                      "NEEDS_REVIEW",
                      "ESCALATED",
                      "COMPLETED",
                    ].includes(claimCase.status),
                  },
                  {
                    label: "Review",
                    active:
                      claimCase.status === "NEEDS_REVIEW" ||
                      claimCase.status === "ESCALATED",
                    done: claimCase.status === "COMPLETED",
                  },
                  {
                    label: "Done",
                    active: claimCase.status === "COMPLETED",
                    done: claimCase.status === "COMPLETED",
                  },
                ].map((step) => (
                  <div key={step.label} className="space-y-1">
                    <div
                      className={`h-1.5 w-full rounded-full ${
                        step.done || step.active
                          ? claimCase.status === "ESCALATED" && step.active
                            ? "bg-[#c55246]"
                            : "bg-[#0f5c54]"
                          : "bg-[#efe9df]"
                      }`}
                    />
                    <p
                      className={`text-[10px] font-medium ${
                        step.active
                          ? "text-[#162e26]"
                          : step.done
                            ? "text-[#0f5c54]"
                            : "text-[#7b7266]"
                      }`}
                    >
                      {step.label}
                    </p>
                  </div>
                ))}
              </div>

              {canModify && allowedNext.length > 0 && (
                <div className="mt-4 space-y-2 border-t border-[#1f1b16]/8 pt-3.5">
                  <p className="text-xs font-semibold text-[#162e26]">
                    Update stage
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {allowedNext.map((nextStatus) => {
                      const isComplete = nextStatus === "COMPLETED";
                      const isEscalate = nextStatus === "ESCALATED";
                      return (
                        <button
                          key={nextStatus}
                          type="button"
                          disabled={transitionMutation.isPending}
                          onClick={() => transitionMutation.mutate(nextStatus)}
                          className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors disabled:opacity-50 ${
                            isComplete
                              ? "bg-[#0f5c54] text-white hover:bg-[#0b4842]"
                              : isEscalate
                                ? "border border-[#b94a48]/25 bg-[#fdf2f2] text-[#9b2c25] hover:bg-[#f9e4e2]"
                                : "border border-[#1f1b16]/15 bg-[#f7f4ee] text-[#162e26] hover:bg-[#efe9df]"
                          }`}
                        >
                          {isComplete
                            ? "Mark Completed →"
                            : isEscalate
                              ? "Escalate Claim →"
                              : `${formatStatusLabel(nextStatus)} →`}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Case Assignment & Info */}
            <div className="space-y-3 rounded-3xl border border-[#1f1b16]/10 bg-white p-5 text-xs text-[#5e554a] shadow-[0_6px_20px_rgba(31,27,22,0.03)]">
              <h2 className="font-display text-xl font-medium text-[#162e26]">
                Team &amp; Details
              </h2>
              <div className="space-y-1.5">
                <p>
                  <span className="font-semibold text-[#162e26]">Created by:</span>{" "}
                  {claimCase.creator?.full_name ?? claimCase.created_by}
                </p>
                <p>
                  <span className="font-semibold text-[#162e26]">Assigned to:</span>{" "}
                  {claimCase.assignee ? claimCase.assignee.full_name : "Unassigned"}
                </p>
                <p>
                  <span className="font-semibold text-[#162e26]">Last updated:</span>{" "}
                  {new Date(claimCase.updated_at).toLocaleString()}
                </p>
              </div>

              {canAssign && (
                <div className="border-t border-[#1f1b16]/8 pt-3">
                  <p className="mb-1.5 font-semibold text-[#162e26]">
                    Reassign case
                  </p>
                  <AssigneeDropdown
                    value={claimCase.assigned_to ?? ""}
                    disabled={
                      assignMutation.isPending || assignableUsersQuery.isLoading
                    }
                    users={assignableUsersQuery.data ?? []}
                    onChange={(nextId) => assignMutation.mutate(nextId)}
                  />
                </div>
              )}
            </div>

            {user?.role === "ADMIN" && (
              <div className="rounded-3xl border border-[#b94a48]/20 bg-white p-5 shadow-[0_6px_20px_rgba(31,27,22,0.03)]">
                <h2 className="font-display text-xl font-medium text-[#9b2c25]">
                  Archive Case
                </h2>
                <p className="mt-1 text-xs text-[#5e554a]">
                  Hide this claim from active queues while keeping its records.
                </p>
                <button
                  type="button"
                  disabled={deleteMutation.isPending}
                  onClick={() => deleteMutation.mutate()}
                  className="mt-3 rounded-full border border-[#b94a48]/30 bg-[#fdf2f2] px-4 py-1.5 text-xs font-medium text-[#9b2c25] transition-colors hover:bg-[#f9e4e2] disabled:opacity-50"
                >
                  {deleteMutation.isPending ? "Archiving..." : "Archive Case"}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 2: Documents */}
      {activeTab === "documents" && (
        <div key="documents" className="animate-page-fade">
          <CaseDocumentsSection caseId={claimCase.id} canModify={Boolean(canModify)} />
        </div>
      )}

      {/* Tab 3: Analysis & Checks */}
      {activeTab === "analysis" && (
        <div key="analysis" className="animate-page-fade space-y-6">
          <CaseWorkflowSection caseId={claimCase.id} />
          <CaseVerificationSection caseId={claimCase.id} />
        </div>
      )}

      {/* Tab 4: Policy Search */}
      {activeTab === "search" && (
        <div key="search" className="animate-page-fade">
          <CaseSearchSection caseId={claimCase.id} />
        </div>
      )}
    </div>
  );
}
