import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { LoginPage } from "../LoginPage";

const mockLogin = vi.fn();
const mockDemoLogin = vi.fn();
const mockNavigate = vi.fn();

vi.mock("../AuthContext", () => ({
  useAuth: () => ({
    login: mockLogin,
    demoLogin: mockDemoLogin,
    register: vi.fn(),
    logout: vi.fn(),
    user: null,
    token: null,
    isAuthenticated: false,
  }),
}));

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual<typeof import("react-router-dom")>("react-router-dom");
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

describe("LoginPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders email, password, sign in, and demo workspace buttons", () => {
    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>
    );

    expect(screen.getByLabelText(/email address/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^password$/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^sign in$/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /demo processor/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /demo reviewer/i })).toBeInTheDocument();
  });

  it("shows validation error when submitted with empty fields", async () => {
    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>
    );

    const form = screen.getByRole("button", { name: /^sign in$/i }).closest("form")!;
    fireEvent.submit(form);

    expect(await screen.findByText(/please enter both email and password/i)).toBeInTheDocument();
    expect(mockLogin).not.toHaveBeenCalled();
  });

  it("calls demoLogin with SENIOR_REVIEWER when Demo Reviewer is clicked", async () => {
    mockDemoLogin.mockResolvedValueOnce({
      id: "u1",
      email: "demo.reviewer@expertdesk.ai",
      full_name: "Demo Senior Reviewer",
      role: "SENIOR_REVIEWER",
      is_active: true,
    });

    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole("button", { name: /demo reviewer/i }));

    await waitFor(() => {
      expect(mockDemoLogin).toHaveBeenCalledWith("SENIOR_REVIEWER");
      expect(mockNavigate).toHaveBeenCalledWith("/dashboard", { replace: true });
    });
  });

  it("supports keyboard focus on form controls", () => {
    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>
    );

    const emailInput = screen.getByLabelText(/email address/i);
    emailInput.focus();
    expect(document.activeElement).toBe(emailInput);

    const demoBtn = screen.getByRole("button", { name: /demo processor/i });
    demoBtn.focus();
    expect(document.activeElement).toBe(demoBtn);
  });
});
