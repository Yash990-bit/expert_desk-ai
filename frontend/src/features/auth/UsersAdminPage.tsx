import { FormEvent, useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { extractApiError } from "../../services/api";
import {
  createUserAsAdminApi,
  listUsersApi,
  updateUserAsAdminApi,
} from "../../services/usersApi";
import type { UserRole } from "../../types/auth";
import { useAuth } from "../auth/AuthContext";

const ROLES: UserRole[] = ["CLAIMS_PROCESSOR", "SENIOR_REVIEWER", "ADMIN"];

const ROLE_LABELS: Record<UserRole, string> = {
  CLAIMS_PROCESSOR: "Claims Processor",
  SENIOR_REVIEWER: "Senior Reviewer",
  ADMIN: "Administrator",
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "U";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function RoleDropdown({
  value,
  disabled,
  email,
  onChange,
}: {
  value: UserRole;
  disabled: boolean;
  email: string;
  onChange: (nextRole: UserRole) => void;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-label={`Role for ${email}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        disabled={disabled}
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex h-8 items-center gap-2 rounded-full border border-[#1f1b16]/12 bg-[#f7f4ee] px-3 text-xs font-medium text-[#162e26] transition-colors hover:bg-[#efe9df] focus:border-[#0f5c54] focus:outline-none disabled:opacity-50"
      >
        <span>{ROLE_LABELS[value]}</span>
        <svg
          aria-hidden="true"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          className={`h-3 w-3 text-[#5e554a] transition-transform duration-150 ${
            open ? "rotate-180" : ""
          }`}
        >
          <path
            d="M4 6l4 4 4-4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      {open && (
        <div
          role="listbox"
          className="animate-dropdown-in origin-bottom-left absolute bottom-full left-0 z-30 mb-1.5 w-44 overflow-hidden rounded-2xl border border-[#1f1b16]/10 bg-white p-1.5 shadow-[0_12px_32px_rgba(31,27,22,0.12)]"
        >
          {ROLES.map((r) => {
            const isSelected = r === value;
            return (
              <button
                key={r}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => {
                  setOpen(false);
                  if (r !== value) onChange(r);
                }}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-medium transition-colors ${
                  isSelected
                    ? "bg-[#e6f5ec] text-[#0f5c54]"
                    : "text-[#162e26] hover:bg-[#f7f4ee]"
                }`}
              >
                <span>{ROLE_LABELS[r]}</span>
                {isSelected && (
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 16 16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    className="h-3.5 w-3.5 text-[#0f5c54]"
                  >
                    <path
                      d="M3.5 8.5L6.5 11.5L12.5 5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function UsersAdminPage() {
  const { user: currentUser } = useAuth();
  const queryClient = useQueryClient();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<UserRole>("CLAIMS_PROCESSOR");
  const [roleFilter, setRoleFilter] = useState<UserRole | "ALL">("ALL");
  const [formFeedback, setFormFeedback] = useState<string | null>(null);
  const [highlightedUserId, setHighlightedUserId] = useState<string | null>(
    null
  );

  useEffect(() => {
    if (!highlightedUserId) return;
    const timer = window.setTimeout(() => setHighlightedUserId(null), 1800);
    return () => window.clearTimeout(timer);
  }, [highlightedUserId]);

  const isAdmin = currentUser?.role === "ADMIN";

  const usersQuery = useQuery({
    queryKey: ["admin-users"],
    queryFn: listUsersApi,
    enabled: isAdmin,
  });

  const createMutation = useMutation({
    mutationFn: () =>
      createUserAsAdminApi({
        full_name: fullName.trim(),
        email: email.trim(),
        password,
        role,
      }),
    onSuccess: (created) => {
      setFullName("");
      setEmail("");
      setPassword("");
      setRole("CLAIMS_PROCESSOR");
      setHighlightedUserId(created.id);
      setFormFeedback(
        `Created ${created.full_name} (${ROLE_LABELS[created.role] ?? created.role}).`
      );
      void queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      void queryClient.invalidateQueries({ queryKey: ["assignable-users"] });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({
      userId,
      payload,
    }: {
      userId: string;
      payload: { role?: UserRole; is_active?: boolean };
    }) => updateUserAsAdminApi(userId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      void queryClient.invalidateQueries({ queryKey: ["assignable-users"] });
    },
  });

  if (!isAdmin) {
    return (
      <div className="rounded-2xl border border-[#b94a48]/25 bg-[#fdf2f2] p-6 text-sm text-[#9b2c25]">
        Access denied. Only administrators can manage user accounts and roles.
      </div>
    );
  }

  const handleCreate = (e: FormEvent) => {
    e.preventDefault();
    setFormFeedback(null);
    createMutation.mutate();
  };

  const allUsers = usersQuery.data ?? [];
  const activeCount = allUsers.filter((u) => u.is_active).length;
  const filteredUsers =
    roleFilter === "ALL"
      ? allUsers
      : allUsers.filter((u) => u.role === roleFilter);

  return (
    <div className="space-y-7">
      {/* Top Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <span className="inline-flex items-center rounded-full border border-[#1f1b16]/12 bg-white px-3 py-0.5 font-mono text-[11px] font-medium text-[#5e554a]">
            Administration
          </span>
          <h1 className="font-display text-3xl font-medium tracking-[-0.02em] text-[#162e26]">
            User & Role Administration
          </h1>
        </div>

        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-9 items-center rounded-full border border-[#1f1b16]/12 bg-white px-4 text-xs font-medium text-[#162e26]">
            {allUsers.length} total
          </span>
          <span className="inline-flex h-9 items-center rounded-full bg-[#dcf5e7] px-4 text-xs font-semibold text-[#0f5c54]">
            {activeCount} active
          </span>
        </div>
      </div>

      {/* Create User Card */}
      <section className="space-y-5 rounded-3xl border border-[#1f1b16]/10 bg-white p-6 sm:p-7 shadow-[0_8px_28px_rgba(31,27,22,0.04)]">
        <div className="border-b border-[#1f1b16]/8 pb-4">
          <h2 className="font-display text-2xl font-medium text-[#162e26]">
            Create New User
          </h2>
          <p className="mt-1 text-xs text-[#7b7266]">
            Provision a new team account with an assigned workspace role.
          </p>
        </div>

        {createMutation.isError && (
          <div className="rounded-2xl border border-[#b94a48]/25 bg-[#fdf2f2] px-4 py-2.5 text-xs font-medium text-[#9b2c25]">
            {extractApiError(createMutation.error, "Failed to create user")}
          </div>
        )}

        {formFeedback && (
          <div className="rounded-2xl border border-[#0f5c54]/20 bg-[#e6f5ec] px-4 py-2.5 text-xs font-medium text-[#0f5c54]">
            {formFeedback}
          </div>
        )}

        <form onSubmit={handleCreate} className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="new-user-name"
                className="block text-xs font-semibold text-[#162e26]"
              >
                Full name
              </label>
              <input
                id="new-user-name"
                type="text"
                required
                minLength={2}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Jane Adjuster"
                className="mt-1.5 block h-11 w-full rounded-xl border border-[#1f1b16]/12 bg-[#f7f4ee]/60 px-3.5 text-sm text-[#1f1b16] placeholder:text-[#7b7266] focus:border-[#0f5c54] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="new-user-email"
                className="block text-xs font-semibold text-[#162e26]"
              >
                Email address
              </label>
              <input
                id="new-user-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="jane@example.com"
                className="mt-1.5 block h-11 w-full rounded-xl border border-[#1f1b16]/12 bg-[#f7f4ee]/60 px-3.5 text-sm text-[#1f1b16] placeholder:text-[#7b7266] focus:border-[#0f5c54] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="new-user-password"
                className="block text-xs font-semibold text-[#162e26]"
              >
                Password
              </label>
              <input
                id="new-user-password"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="mt-1.5 block h-11 w-full rounded-xl border border-[#1f1b16]/12 bg-[#f7f4ee]/60 px-3.5 text-sm text-[#1f1b16] placeholder:text-[#7b7266] focus:border-[#0f5c54] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#1f1b16]/8 pt-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-1 text-xs font-semibold text-[#162e26]">
                Role:
              </span>
              {ROLES.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRole(r)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                    role === r
                      ? "bg-[#0f5c54] text-white"
                      : "bg-[#f7f4ee] text-[#5e554a] hover:bg-[#efe9df] hover:text-[#162e26]"
                  }`}
                >
                  {ROLE_LABELS[r]}
                </button>
              ))}
            </div>

            <button
              type="submit"
              disabled={createMutation.isPending}
              className="inline-flex h-10 items-center rounded-full bg-[#0f5c54] px-6 text-sm font-medium text-white transition-colors hover:bg-[#0b4842] disabled:opacity-50"
            >
              {createMutation.isPending ? "Creating User..." : "Create User"}
            </button>
          </div>
        </form>
      </section>

      {/* Team Directory */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-2xl font-medium text-[#162e26]">
            Directory ({filteredUsers.length})
          </h2>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setRoleFilter("ALL")}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                roleFilter === "ALL"
                  ? "bg-[#0f5c54] text-white"
                  : "border border-[#1f1b16]/10 bg-white text-[#5e554a] hover:bg-[#efe9df]/60"
              }`}
            >
              All
            </button>
            {ROLES.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRoleFilter(r)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                  roleFilter === r
                    ? "bg-[#0f5c54] text-white"
                    : "border border-[#1f1b16]/10 bg-white text-[#5e554a] hover:bg-[#efe9df]/60"
                }`}
              >
                {ROLE_LABELS[r]}
              </button>
            ))}
          </div>
        </div>

        {updateMutation.isError && (
          <div className="rounded-2xl border border-[#b94a48]/25 bg-[#fdf2f2] px-4 py-2.5 text-xs font-medium text-[#9b2c25]">
            {extractApiError(updateMutation.error, "Failed to update user")}
          </div>
        )}

        {usersQuery.isLoading && (
          <p className="text-sm text-[#5e554a]">Loading users...</p>
        )}

        {usersQuery.isError && (
          <div className="rounded-2xl border border-[#b94a48]/25 bg-[#fdf2f2] px-4 py-3 text-xs font-medium text-[#9b2c25]">
            {extractApiError(usersQuery.error, "Failed to load users")}
          </div>
        )}

        {usersQuery.data && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filteredUsers.map((u) => {
              const isSelf = u.id === currentUser?.id;
              const isHighlighted = u.id === highlightedUserId;
              return (
                <div
                  key={u.id}
                  className={`flex flex-col justify-between rounded-2xl border bg-white p-5 shadow-[0_6px_20px_rgba(31,27,22,0.03)] transition-all duration-300 ${
                    isHighlighted
                      ? "border-[#0f5c54] ring-2 ring-[#0f5c54]/20"
                      : "border-[#1f1b16]/10"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-semibold transition-colors duration-300 ${
                          u.is_active
                            ? "bg-[#162e26] text-[#d8ed9e]"
                            : "bg-[#efe9df] text-[#7b7266]"
                        }`}
                      >
                        {getInitials(u.full_name)}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#162e26]">
                          {u.full_name}{" "}
                          {isSelf && (
                            <span className="font-normal text-xs text-[#7b7266]">
                              (You)
                            </span>
                          )}
                        </p>
                        <p className="truncate text-xs text-[#5e554a]">
                          {u.email}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition-colors duration-300 ${
                        u.is_active
                          ? "bg-[#dcf5e7] text-[#0f5c54]"
                          : "bg-[#efe9df] text-[#7b7266]"
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full transition-colors duration-300 ${
                          u.is_active ? "bg-[#15803d]" : "bg-[#7b7266]"
                        }`}
                      />
                      {u.is_active ? "Active" : "Inactive"}
                    </span>
                  </div>

                  <div className="mt-5 flex items-center justify-between gap-2 border-t border-[#1f1b16]/8 pt-3.5">
                    <RoleDropdown
                      value={u.role}
                      email={u.email}
                      disabled={updateMutation.isPending}
                      onChange={(nextRole) =>
                        updateMutation.mutate({
                          userId: u.id,
                          payload: { role: nextRole },
                        })
                      }
                    />

                    <button
                      type="button"
                      disabled={updateMutation.isPending || isSelf}
                      onClick={() =>
                        updateMutation.mutate({
                          userId: u.id,
                          payload: { is_active: !u.is_active },
                        })
                      }
                      className={`h-8 rounded-full px-3.5 text-xs font-medium transition-colors disabled:opacity-40 ${
                        u.is_active
                          ? "border border-[#1f1b16]/15 bg-white text-[#9b2c25] hover:bg-[#fdf2f2]"
                          : "bg-[#0f5c54] text-white hover:bg-[#0b4842]"
                      }`}
                    >
                      {u.is_active ? "Deactivate" : "Activate"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
