import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { extractApiError } from "../../services/api";
import { useAuth } from "./AuthContext";

export type AuthModalMode = "login" | "register";

interface AuthModalProps {
  isOpen: boolean;
  initialMode?: AuthModalMode;
  redirectTo?: string;
  onClose: () => void;
}

export function AuthModal({
  isOpen,
  initialMode = "login",
  redirectTo = "/dashboard",
  onClose,
}: AuthModalProps) {
  const { login, register } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState<AuthModalMode>(initialMode);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setError(null);
      setNotice(null);
    }
  }, [isOpen, initialMode]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const switchMode = (nextMode: AuthModalMode) => {
    setMode(nextMode);
    setError(null);
    setNotice(null);
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (!email.trim() || !password) {
      setError("Please enter both email and password.");
      return;
    }

    setIsSubmitting(true);
    try {
      await login({ email: email.trim(), password });
      onClose();
      navigate(redirectTo || "/dashboard", { replace: true });
    } catch (err) {
      setError(extractApiError(err, "Unable to sign in. Please check your credentials."));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (fullName.trim().length < 2) {
      setError("Full name must be at least 2 characters.");
      return;
    }
    if (!email.trim()) {
      setError("Email address is required.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/\d/.test(password)) {
      setError("Password must include uppercase, lowercase, and at least one digit.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setIsSubmitting(true);
    try {
      await register({
        full_name: fullName.trim(),
        email: email.trim(),
        password,
      });
      setMode("login");
      setPassword("");
      setConfirmPassword("");
      setNotice("Account created successfully. Please sign in to continue.");
    } catch (err) {
      setError(extractApiError(err, "Registration failed."));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDevDemoLogin = async () => {
    if (!import.meta.env.DEV) return;
    setError(null);
    setNotice(null);
    setIsSubmitting(true);
    try {
      await login({ email: "e2e_admin@example.com", password: "AdminPassword123!" });
      onClose();
      navigate(redirectTo || "/dashboard", { replace: true });
    } catch (err) {
      setError(extractApiError(err, "Demo login failed. Ensure local backend is running."));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1f1b16]/45 px-4 py-6 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-[#1f1b16]/12 bg-[#fdfbf7] p-6 shadow-[0_24px_60px_rgba(31,27,22,0.18)] sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-medium text-[#0f5c54]">
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#0f5c54] text-[11px] font-medium text-white">
                ED
              </span>
              <span>ExpertDesk AI</span>
            </div>
            <h2
              id="auth-modal-title"
              className="font-display mt-2.5 text-2xl font-medium tracking-[-0.015em] text-[#1f1b16]"
            >
              {mode === "login" ? "Sign in to workspace" : "Create employee account"}
            </h2>
            <p className="mt-1 text-sm text-[#5e554a]">
              {mode === "login"
                ? "Authenticate to access claims, verification runs, and reviews."
                : "New accounts are provisioned with Claims Processor access."}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close authentication modal"
            className="rounded-lg p-1.5 text-[#7b7266] hover:bg-[#efe9df] hover:text-[#1f1b16]"
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="mt-5 grid grid-cols-2 rounded-lg border border-[#1f1b16]/10 bg-[#efe9df]/70 p-1 text-sm font-medium">
          <button
            type="button"
            onClick={() => switchMode("login")}
            className={`rounded-md py-1.5 ${
              mode === "login"
                ? "bg-[#fdfbf7] text-[#1f1b16] shadow-xs"
                : "text-[#5e554a] hover:text-[#1f1b16]"
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => switchMode("register")}
            className={`rounded-md py-1.5 ${
              mode === "register"
                ? "bg-[#fdfbf7] text-[#1f1b16] shadow-xs"
                : "text-[#5e554a] hover:text-[#1f1b16]"
            }`}
          >
            Register
          </button>
        </div>

        {error && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
            {error}
          </div>
        )}

        {notice && (
          <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-900">
            {notice}
          </div>
        )}

        {mode === "login" ? (
          <form onSubmit={handleLogin} className="mt-5 space-y-4">
            <div>
              <label htmlFor="modal-email" className="block text-sm font-medium text-[#1f1b16]">
                Email address
              </label>
              <input
                id="modal-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="employee@example.com"
                className="mt-1.5 block h-10 w-full rounded-lg border border-[#1f1b16]/15 bg-white px-3 text-sm text-[#1f1b16] placeholder:text-[#7b7266] focus:border-[#0f5c54] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="modal-password" className="block text-sm font-medium text-[#1f1b16]">
                Password
              </label>
              <input
                id="modal-password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="mt-1.5 block h-10 w-full rounded-lg border border-[#1f1b16]/15 bg-white px-3 text-sm text-[#1f1b16] placeholder:text-[#7b7266] focus:border-[#0f5c54] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="flex h-10 w-full items-center justify-center rounded-lg bg-[#0f5c54] px-4 text-sm font-medium text-white hover:bg-[#0b4842] disabled:opacity-50"
            >
              {isSubmitting ? "Signing in..." : "Sign In"}
            </button>

            {import.meta.env.DEV && (
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleDevDemoLogin}
                className="flex h-9 w-full items-center justify-center rounded-lg border border-[#1f1b16]/15 bg-[#f7f4ee] px-4 text-xs font-medium text-[#5e554a] hover:bg-[#efe9df] hover:text-[#1f1b16] disabled:opacity-50"
              >
                1-Click Demo Sign-In (Dev Only)
              </button>
            )}
          </form>
        ) : (
          <form onSubmit={handleRegister} className="mt-5 space-y-3.5">
            <div>
              <label htmlFor="modal-fullName" className="block text-sm font-medium text-[#1f1b16]">
                Full name
              </label>
              <input
                id="modal-fullName"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Priya Sharma"
                className="mt-1 block h-10 w-full rounded-lg border border-[#1f1b16]/15 bg-white px-3 text-sm text-[#1f1b16] placeholder:text-[#7b7266] focus:border-[#0f5c54] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="modal-reg-email" className="block text-sm font-medium text-[#1f1b16]">
                Work email
              </label>
              <input
                id="modal-reg-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="priya@example.com"
                className="mt-1 block h-10 w-full rounded-lg border border-[#1f1b16]/15 bg-white px-3 text-sm text-[#1f1b16] placeholder:text-[#7b7266] focus:border-[#0f5c54] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="modal-reg-password" className="block text-sm font-medium text-[#1f1b16]">
                Password
              </label>
              <input
                id="modal-reg-password"
                type="password"
                autoComplete="new-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min 8 chars, upper, lower & digit"
                className="mt-1 block h-10 w-full rounded-lg border border-[#1f1b16]/15 bg-white px-3 text-sm text-[#1f1b16] placeholder:text-[#7b7266] focus:border-[#0f5c54] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="modal-reg-confirm"
                className="block text-sm font-medium text-[#1f1b16]"
              >
                Confirm password
              </label>
              <input
                id="modal-reg-confirm"
                type="password"
                autoComplete="new-password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                className="mt-1 block h-10 w-full rounded-lg border border-[#1f1b16]/15 bg-white px-3 text-sm text-[#1f1b16] placeholder:text-[#7b7266] focus:border-[#0f5c54] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="flex h-10 w-full items-center justify-center rounded-lg bg-[#0f5c54] px-4 text-sm font-medium text-white hover:bg-[#0b4842] disabled:opacity-50"
            >
              {isSubmitting ? "Creating account..." : "Create Account"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
