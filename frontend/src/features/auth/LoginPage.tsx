import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { extractApiError } from "../../services/api";
import { BrandLogo } from "../../components/BrandLogo";
import { PasswordInput } from "../../components/PasswordInput";
import { useAuth } from "./AuthContext";

export function LoginPage() {
  const { login, demoLogin } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from =
    (location.state as { from?: { pathname?: string } } | null)?.from?.pathname ||
    "/dashboard";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email.trim() || !password) {
      setError("Please enter both email and password.");
      return;
    }

    setIsSubmitting(true);
    try {
      await login({ email: email.trim(), password });
      navigate(from, { replace: true });
    } catch (err) {
      setError(extractApiError(err, "Unable to sign in. Please check your credentials."));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDemoLogin = async (role: "CLAIMS_PROCESSOR" | "SENIOR_REVIEWER") => {
    setError(null);
    setIsSubmitting(true);
    try {
      await demoLogin(role);
      navigate(from, { replace: true });
    } catch (err) {
      setError(extractApiError(err, "Unable to start demo session."));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f7f4ee] text-[#1f1b16] lg:grid lg:grid-cols-12">
      {/* Left Warm Editorial + Live Product Preview Column */}
      <div className="hidden lg:col-span-6 lg:flex lg:flex-col lg:justify-between lg:border-r lg:border-[#1f1b16]/10 lg:bg-[#fdfbf7] lg:p-12">
        <BrandLogo subtitle="Motor claims decision support" />

        <div className="max-w-lg space-y-8">
          <div className="space-y-3">
            <h1 className="font-display text-[36px] font-medium leading-[1.12] tracking-[-0.02em] text-[#1f1b16]">
              Evidence-grounded motor claims verification
            </h1>
            <p className="text-sm leading-relaxed text-[#5e554a]">
              Every claim is parsed from source PDFs, cross-checked across eight deterministic
              rules, and prepared for human reviewer sign-off with page-level citations.
            </p>
          </div>

          {/* Coded Product Moment: Verification Ledger Preview */}
          <div className="rounded-xl border border-[#1f1b16]/12 bg-[#f7f4ee] p-5 shadow-[0_8px_24px_rgba(31,27,22,0.05)] space-y-4">
            <div className="flex items-center justify-between border-b border-[#1f1b16]/10 pb-3">
              <div className="space-y-0.5">
                <div className="font-mono text-xs font-medium text-[#0f5c54] tabular-nums">
                  CLM-2026-0142 · KA01MN4455
                </div>
                <div className="text-xs text-[#5e554a]">Rear collision repair verification</div>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-900">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-600" />
                Needs review
              </span>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between rounded-lg bg-[#fdfbf7] px-3 py-2 border border-[#1f1b16]/8">
                <div>
                  <div className="font-medium text-[#1f1b16]">Policy coverage validity</div>
                  <div className="font-mono text-[11px] text-[#7b7266]">
                    motor_policy.pdf · p. 2
                  </div>
                </div>
                <span className="font-mono font-medium text-emerald-700">PASS</span>
              </div>

              <div className="flex items-center justify-between rounded-lg bg-[#fdfbf7] px-3 py-2 border border-[#1f1b16]/8">
                <div>
                  <div className="font-medium text-[#1f1b16]">Vehicle registration match</div>
                  <div className="font-mono text-[11px] text-[#7b7266]">
                    claim_form.pdf · p. 1
                  </div>
                </div>
                <span className="font-mono font-medium text-emerald-700">PASS</span>
              </div>

              <div className="flex items-center justify-between rounded-lg bg-[#fdfbf7] px-3 py-2 border border-[#1f1b16]/8">
                <div>
                  <div className="font-medium text-[#1f1b16]">Claimed vs repair invoice</div>
                  <div className="font-mono text-[11px] text-[#7b7266]">
                    repair_invoice.pdf · p. 1
                  </div>
                </div>
                <span className="font-mono font-medium text-amber-700">REVIEW</span>
              </div>
            </div>
          </div>
        </div>

        <p className="text-xs text-[#7b7266]">
          Decision-support platform. Automated checks never approve or reject claims.
        </p>
      </div>

      {/* Right Sign-in Column */}
      <div className="flex min-h-screen items-center justify-center px-6 py-12 lg:col-span-6">
        <div className="w-full max-w-sm space-y-6 rounded-2xl border border-[#1f1b16]/10 bg-[#fdfbf7] p-8 shadow-[0_8px_30px_rgba(31,27,22,0.04)]">
          <div className="space-y-1.5">
            <div className="mb-4 lg:hidden">
              <BrandLogo size="sm" />
            </div>
            <h2 className="font-display text-2xl font-medium tracking-[-0.015em] text-[#1f1b16]">
              Sign in
            </h2>
            <p className="text-sm text-[#5e554a]">
              Access your motor insurance claims workspace
            </p>
          </div>

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-[#1f1b16]">
                Email address
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1.5 block h-10 w-full rounded-lg border border-[#1f1b16]/15 bg-white px-3 text-sm text-[#1f1b16] placeholder:text-[#7b7266] focus:border-[#0f5c54] focus:outline-none"
                placeholder="employee@example.com"
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-[#1f1b16]">
                Password
              </label>
              <PasswordInput
                id="password"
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
              {isSubmitting ? "Signing in..." : "Sign in"}
            </button>
          </form>

          <div className="space-y-2 border-t border-[#1f1b16]/10 pt-4">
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

          <p className="text-center text-sm text-[#5e554a]">
            Need an employee account?{" "}
            <Link to="/register" className="font-medium text-[#0f5c54] hover:underline">
              Register
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
