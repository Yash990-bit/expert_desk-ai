import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { extractApiError } from "../../services/api";
import { BrandLogo } from "../../components/BrandLogo";
import { PasswordInput } from "../../components/PasswordInput";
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
  const { login, demoLogin, register } = useAuth();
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
      const normalizedEmail = email.trim();
      await register({
        full_name: fullName.trim(),
        email: normalizedEmail,
        password,
      });
      await login({
        email: normalizedEmail,
        password,
      });
      setPassword("");
      setConfirmPassword("");
      onClose();
      navigate(redirectTo || "/dashboard", { replace: true });
    } catch (err) {
      setError(extractApiError(err, "Registration failed."));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDemoLogin = async (role: "CLAIMS_PROCESSOR" | "SENIOR_REVIEWER") => {
    setError(null);
    setNotice(null);
    setIsSubmitting(true);
    try {
      await demoLogin(role);
      onClose();
      navigate(redirectTo || "/dashboard", { replace: true });
    } catch (err) {
      setError(extractApiError(err, "Demo sign-in failed. Please try again."));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-[#1f1b16]/45 px-4 py-6 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-[#1f1b16]/12 bg-[#fdfbf7] p-6 shadow-[0_24px_60px_rgba(31,27,22,0.18)] sm:p-8"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <BrandLogo size="sm" />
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
              <PasswordInput
                id="modal-password"
                autoComplete="current-password"
                required
                value={password}
                onChange={setPassword}
                placeholder="••••••••"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="flex h-10 w-full items-center justify-center rounded-lg bg-[#0f5c54] px-4 text-sm font-medium text-white hover:bg-[#0b4842] disabled:opacity-50"
            >
              {isSubmitting ? "Signing in..." : "Sign In"}
            </button>

            <div className="space-y-2 border-t border-[#1f1b16]/10 pt-3">
              <p className="text-center text-xs font-medium text-[#5e554a]">
                Quick Demo Workspace (1-click sign in)
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => void handleDemoLogin("CLAIMS_PROCESSOR")}
                  className="rounded-lg border border-[#1f1b16]/15 bg-white px-2.5 py-2 text-xs font-medium text-[#162e26] transition-colors hover:bg-[#f2ede3] disabled:opacity-50"
                >
                  Demo Processor
                </button>
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => void handleDemoLogin("SENIOR_REVIEWER")}
                  className="rounded-lg border border-[#0f5c54]/25 bg-[#f2f7f5] px-2.5 py-2 text-xs font-medium text-[#0f5c54] transition-colors hover:bg-[#e5f0ec] disabled:opacity-50"
                >
                  Demo Reviewer
                </button>
              </div>
            </div>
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
              <PasswordInput
                id="modal-reg-password"
                autoComplete="new-password"
                required
                value={password}
                onChange={setPassword}
                placeholder="Min 8 chars, upper, lower & digit"
              />
            </div>

            <div>
              <label
                htmlFor="modal-reg-confirm"
                className="block text-sm font-medium text-[#1f1b16]"
              >
                Confirm password
              </label>
              <PasswordInput
                id="modal-reg-confirm"
                autoComplete="new-password"
                required
                value={confirmPassword}
                onChange={setConfirmPassword}
                placeholder="••••••••"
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
