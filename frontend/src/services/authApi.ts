import { apiClient } from "./api";
import type {
  LoginRequest,
  RegisterRequest,
  TokenResponse,
  User,
} from "../types/auth";

export async function loginApi(payload: LoginRequest): Promise<TokenResponse> {
  const res = await apiClient.post<TokenResponse>("/api/v1/auth/login", payload);
  return res.data;
}

export async function demoLoginApi(
  role: "CLAIMS_PROCESSOR" | "SENIOR_REVIEWER" = "CLAIMS_PROCESSOR"
): Promise<TokenResponse> {
  const res = await apiClient.post<TokenResponse>("/api/v1/auth/demo", { role });
  return res.data;
}

export async function registerApi(payload: RegisterRequest): Promise<User> {
  const res = await apiClient.post<User>("/api/v1/auth/register", payload);
  return res.data;
}

export async function fetchMeApi(): Promise<User> {
  const res = await apiClient.get<User>("/api/v1/auth/me");
  return res.data;
}

export async function logoutApi(): Promise<void> {
  await apiClient.post("/api/v1/auth/logout");
}
