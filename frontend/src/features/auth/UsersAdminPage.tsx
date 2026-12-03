import { FormEvent, useState } from "react";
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

export function UsersAdminPage() {
  const { user: currentUser } = useAuth();
  const queryClient = useQueryClient();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<UserRole>("CLAIMS_PROCESSOR");
  const [formFeedback, setFormFeedback] = useState<string | null>(null);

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
      setFormFeedback(`Created user ${created.email} (${created.role}).`);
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
      <div className="mx-auto max-w-4xl rounded-xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
        Access denied. Only administrators can manage user accounts and roles.
      </div>
    );
  }

  const handleCreate = (e: FormEvent) => {
    e.preventDefault();
    setFormFeedback(null);
    createMutation.mutate();
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">User & Role Administration</h1>
        <p className="text-sm text-slate-600">
          Create claims processors, senior reviewers, or administrators and manage account status.
        </p>
      </div>

      {/* Create User Card */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <h2 className="text-base font-semibold text-slate-900">Create New User</h2>

        {createMutation.isError && (
          <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            {extractApiError(createMutation.error, "Failed to create user")}
          </div>
        )}

        {formFeedback && (
          <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
            {formFeedback}
          </div>
        )}

        <form onSubmit={handleCreate} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="new-user-name" className="block text-xs font-medium text-slate-700 mb-1">
              Full Name
            </label>
            <input
              id="new-user-name"
              type="text"
              required
              minLength={2}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Jane Adjuster"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="new-user-email" className="block text-xs font-medium text-slate-700 mb-1">
              Email Address
            </label>
            <input
              id="new-user-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="jane@example.com"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="new-user-password"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Password (min 8 chars)
            </label>
            <input
              id="new-user-password"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="new-user-role" className="block text-xs font-medium text-slate-700 mb-1">
              Role
            </label>
            <select
              id="new-user-role"
              value={role}
              onChange={(e) => setRole(e.target.value as UserRole)}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            >
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2 lg:col-span-4 flex justify-end">
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {createMutation.isPending ? "Creating User..." : "Create User"}
            </button>
          </div>
        </form>
      </section>

      {/* Users Table */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <h2 className="text-base font-semibold text-slate-900">
          Directory ({usersQuery.data?.length ?? 0})
        </h2>

        {updateMutation.isError && (
          <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            {extractApiError(updateMutation.error, "Failed to update user")}
          </div>
        )}

        {usersQuery.isLoading && <p className="text-sm text-slate-500">Loading users...</p>}
        {usersQuery.isError && (
          <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            {extractApiError(usersQuery.error, "Failed to load users")}
          </div>
        )}

        {usersQuery.data && (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead>
                <tr className="text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <th className="py-2 pr-4">Name</th>
                  <th className="py-2 pr-4">Email</th>
                  <th className="py-2 pr-4">Role</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {usersQuery.data.map((u) => {
                  const isSelf = u.id === currentUser?.id;
                  return (
                    <tr key={u.id}>
                      <td className="py-3 pr-4 font-medium text-slate-900">
                        {u.full_name} {isSelf && <span className="text-xs text-slate-400">(You)</span>}
                      </td>
                      <td className="py-3 pr-4 text-slate-600">{u.email}</td>
                      <td className="py-3 pr-4">
                        <select
                          aria-label={`Role for ${u.email}`}
                          value={u.role}
                          disabled={updateMutation.isPending}
                          onChange={(e) =>
                            updateMutation.mutate({
                              userId: u.id,
                              payload: { role: e.target.value as UserRole },
                            })
                          }
                          className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-800"
                        >
                          {ROLES.map((r) => (
                            <option key={r} value={r}>
                              {r}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 pr-4">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${
                            u.is_active
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-slate-200 text-slate-600"
                          }`}
                        >
                          {u.is_active ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td className="py-3">
                        <button
                          type="button"
                          disabled={updateMutation.isPending || isSelf}
                          onClick={() =>
                            updateMutation.mutate({
                              userId: u.id,
                              payload: { is_active: !u.is_active },
                            })
                          }
                          className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                        >
                          {u.is_active ? "Deactivate" : "Activate"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
