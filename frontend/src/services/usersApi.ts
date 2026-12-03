import { apiClient } from "./api";
import type { User, UserRole } from "../types/auth";

export async function listUsersApi(): Promise<User[]> {
  const res = await apiClient.get<User[]>("/api/v1/users");
  return res.data;
}

export async function listAssignableUsersApi(): Promise<User[]> {
  const res = await apiClient.get<User[]>("/api/v1/users/assignable");
  return res.data;
}

export async function createUserAsAdminApi(payload: {
  full_name: string;
  email: string;
  password: string;
  role: UserRole;
}): Promise<User> {
  const res = await apiClient.post<User>("/api/v1/users", payload);
  return res.data;
}

export async function updateUserAsAdminApi(
  userId: string,
  payload: { role?: UserRole; is_active?: boolean; full_name?: string }
): Promise<User> {
  const res = await apiClient.patch<User>(`/api/v1/users/${userId}`, payload);
  return res.data;
}
