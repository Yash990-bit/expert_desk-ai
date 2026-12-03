import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { AuthModal, type AuthModalMode } from "../auth/AuthModal";
import { useAuth } from "../auth/AuthContext";

const FEATURES = [
  {
    title: "Intelligent Document Processing",
    description:
      "Parses multi-page motor policies, claim forms, repair estimates, invoices, and police reports via Docling with field-level provenance.",
  },
  {
    title: "Hybrid Evidence Retrieval",
    description:
      "Combines dense Qdrant vector search, BM25 lexical matching, Reciprocal Rank Fusion, and Cross-Encoder reranking with exact page citations.",
  },
  {
    title: "Deterministic Claims Verification",
    description:
      "Evaluates eight auditable Python rules covering policy validity, vehicle registration, incident dates, and invoice-to-claim consistency.",
  },
  {
    title: "Explainable AI Reports",
    description:
      "Generates structured verification reports grounded strictly in persisted evidence, with local Ollama narrative support and deterministic fallback.",
  },
  {
    title: "Human-in-the-Loop Review",
    description:
      "Pauses LangGraph execution in PostgreSQL whenever review is required, letting authorized reviewers inspect evidence and resume without repeating checks.",
  },
  {
    title: "Role-Based Access Control",
    description:
      "Enforces backend authorization and cross-user case isolation across Claims Processors, Senior Reviewers, and Administrators.",
  },
];

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Upload claim documents",
    detail: "Attach motor insurance policy schedules, claim forms, repair estimates, invoices, and police reports as PDFs.",
  },
  {
    step: "02",
    title: "Extract and structure document information",
    detail: "Docling parses tables and text into validated schemas with source document and page-number provenance.",
  },
  {
    step: "03",
    title: "Retrieve relevant evidence",
    detail: "Index chunks into Qdrant and BM25 to surface supporting clauses and exact identifiers.",
  },
  {
    step: "04",
    title: "Run deterministic verification",
    detail: "Execute all eight rules with strict precedence (NEEDS_REVIEW > FAIL > INSUFFICIENT_EVIDENCE > PASS).",
  },
  {
    step: "05",
    title: "Request human review when necessary",
    detail: "Route conflicts or missing documentation to Senior Reviewers with full audit trails.",
  },
  {
    step: "06",
    title: "Generate a grounded report",
    detail: "Produce a structured, exportable claim report linking every finding to its source evidence.",
  },
];

const STACK_ITEMS = [
  { name: "FastAPI + SQLAlchemy", role: "Typed REST APIs & transactional persistence" },
  { name: "PostgreSQL 16", role: "Cases, verification runs & LangGraph checkpoints" },
  { name: "Qdrant + BM25", role: "Hybrid dense/lexical retrieval & RRF reranking" },
  { name: "Docling + Pydantic", role: "Structured PDF extraction & schema validation" },
  { name: "LangGraph + Ollama", role: "Stateful orchestration & local narrative fallback" },
  { name: "React 19 + TypeScript", role: "Responsive claims workbench & report viewer" },
];

export function LandingPage({ defaultAuthMode }: { defaultAuthMode?: AuthModalMode }) {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [modalOpen, setModalOpen] = useState(Boolean(defaultAuthMode));
  const [modalMode, setModalMode] = useState<AuthModalMode>(defaultAuthMode ?? "login");
  const [redirectTo, setRedirectTo] = useState("/dashboard");

  useEffect(() => {
    const authParam = searchParams.get("auth");
    const nextParam = searchParams.get("next");
    if (!isAuthenticated && (authParam === "login" || authParam === "register")) {
      setModalMode(authParam);
      setRedirectTo(nextParam && nextParam.startsWith("/") ? nextParam : "/dashboard");
      setModalOpen(true);
    } else if (!isAuthenticated && defaultAuthMode) {
      setModalMode(defaultAuthMode);
      setModalOpen(true);
    }
  }, [searchParams, isAuthenticated, defaultAuthMode]);

  const handleCloseModal = () => {
    setModalOpen(false);
    if (searchParams.has("auth") || searchParams.has("next")) {
      setSearchParams({}, { replace: true });
    }
  };

  const handleProtectedAction = (destination: string, mode: AuthModalMode = "login") => {
    if (isAuthenticated) {
      navigate(destination);
      return;
    }
    setModalMode(mode);
    setRedirectTo(destination);
    setModalOpen(true);
  };

  const openAuthModal = (mode: AuthModalMode, destination = "/dashboard") => {
    setModalMode(mode);
    setRedirectTo(destination);
    setModalOpen(true);
  };

  return (
    <div id="top" className="min-h-screen bg-white text-slate-900">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <a href="#top" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0b1f3a] text-xs font-semibold text-white">
              ED
            </span>
            <span className="text-base font-semibold tracking-tight text-[#0b1f3a]">
              ExpertDesk AI
            </span>
          </a>

          <nav className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex">
            <a href="#top" className="hover:text-[#0b1f3a]">
              Home
            </a>
            <a href="#features" className="hover:text-[#0b1f3a]">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-[#0b1f3a]">
              How It Works
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            {isAuthenticated ? (
              <button
                type="button"
                onClick={() => navigate("/dashboard")}
                className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800"
              >
                Open Dashboard
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => openAuthModal("login", "/dashboard")}
                  className="rounded-lg px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => openAuthModal("register", "/dashboard")}
                  className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800"
                >
                  Get Started
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="border-b border-slate-200 bg-slate-50/70">
        <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:py-24">
          <div className="space-y-6 lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-medium text-blue-800">
              Motor Insurance Claims Decision Support
            </div>

            <h1 className="text-4xl font-semibold tracking-tight text-[#0b1f3a] sm:text-5xl">
              Intelligent Claims. Verified Decisions.
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
              An AI-powered insurance claims intelligence platform that transforms documents into
              traceable evidence, deterministic verification, and explainable review workflows.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => handleProtectedAction("/dashboard", "register")}
                className="rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-800"
              >
                Get Started
              </button>
              <a
                href="#features"
                className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                Explore Features
              </a>
            </div>

            {/* Quick Protected Workspace Shortcuts */}
            <div className="flex flex-wrap items-center gap-4 pt-2 text-xs font-medium text-slate-600">
              <span>Jump to workspace:</span>
              <button
                type="button"
                onClick={() => handleProtectedAction("/cases/new", "login")}
                className="text-blue-700 hover:underline"
              >
                New Case
              </button>
              <button
                type="button"
                onClick={() => handleProtectedAction("/cases", "login")}
                className="text-blue-700 hover:underline"
              >
                Upload Documents
              </button>
              <button
                type="button"
                onClick={() => handleProtectedAction("/dashboard", "login")}
                className="text-blue-700 hover:underline"
              >
                View Dashboard
              </button>
            </div>
          </div>

          {/* Right Product Preview Card */}
          <div className="lg:col-span-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <div className="font-mono text-xs font-semibold text-blue-700">
                    CLM-2026-0142 · KA01MN4455
                  </div>
                  <div className="text-sm font-medium text-slate-900">
                    Deterministic Verification &amp; Review Snapshot
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-600" />
                  Waiting for Review
                </span>
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                  <div>
                    <div className="font-medium text-slate-900">Policy Coverage Validity</div>
                    <div className="font-mono text-[11px] text-slate-500">
                      motor_policy.pdf · Page 2
                    </div>
                  </div>
                  <span className="rounded-md bg-emerald-100 px-2 py-0.5 font-mono font-semibold text-emerald-800">
                    PASS
                  </span>
                </div>

                <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                  <div>
                    <div className="font-medium text-slate-900">Vehicle Registration Consistency</div>
                    <div className="font-mono text-[11px] text-slate-500">
                      claim_form.pdf · Page 1
                    </div>
                  </div>
                  <span className="rounded-md bg-emerald-100 px-2 py-0.5 font-mono font-semibold text-emerald-800">
                    PASS
                  </span>
                </div>

                <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                  <div>
                    <div className="font-medium text-slate-900">Claim Amount vs Repair Invoice</div>
                    <div className="font-mono text-[11px] text-slate-500">
                      repair_invoice.pdf · Page 1
                    </div>
                  </div>
                  <span className="rounded-md bg-amber-100 px-2 py-0.5 font-mono font-semibold text-amber-800">
                    NEEDS_REVIEW
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
                <span>AI never auto-approves or rejects claims</span>
                <button
                  type="button"
                  onClick={() => handleProtectedAction("/cases/new", "login")}
                  className="font-medium text-blue-700 hover:underline"
                >
                  Start a Claim &rarr;
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
        <div className="max-w-2xl space-y-2">
          <h2 className="text-2xl font-semibold tracking-tight text-[#0b1f3a] sm:text-3xl">
            Built for auditable insurance operations
          </h2>
          <p className="text-sm text-slate-600 sm:text-base">
            Every capability in ExpertDesk AI is backed by persisted data, deterministic logic, and
            role-based access control.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feat) => (
            <div
              key={feat.title}
              className="rounded-xl border border-slate-200 bg-white p-6 transition-colors hover:border-blue-300"
            >
              <h3 className="text-base font-semibold text-[#0b1f3a]">{feat.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{feat.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How It Works Section */}
      <section id="how-it-works" className="border-y border-slate-200 bg-slate-50/70 py-16 lg:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl space-y-2">
            <h2 className="text-2xl font-semibold tracking-tight text-[#0b1f3a] sm:text-3xl">
              How It Works
            </h2>
            <p className="text-sm text-slate-600 sm:text-base">
              Six traceable stages from raw claim PDFs to human-reviewed verification reports.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {WORKFLOW_STEPS.map((item) => (
              <div
                key={item.step}
                className="rounded-xl border border-slate-200 bg-white p-5 space-y-2"
              >
                <div className="font-mono text-xs font-semibold text-blue-700">
                  Step {item.step}
                </div>
                <h3 className="text-base font-semibold text-[#0b1f3a]">{item.title}</h3>
                <p className="text-sm text-slate-600">{item.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Architecture & Security Highlights */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-2">
          <div className="space-y-4">
            <h2 className="text-2xl font-semibold tracking-tight text-[#0b1f3a]">
              Product Architecture &amp; Technology
            </h2>
            <p className="text-sm leading-relaxed text-slate-600">
              Designed with strict separation between document extraction, hybrid retrieval,
              deterministic verification, and stateful orchestration.
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {STACK_ITEMS.map((item) => (
                <div
                  key={item.name}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3"
                >
                  <div className="text-sm font-semibold text-[#0b1f3a]">{item.name}</div>
                  <div className="mt-0.5 text-xs text-slate-600">{item.role}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-[#0b1f3a] p-8 text-white space-y-5">
            <h2 className="text-2xl font-semibold tracking-tight">
              Security &amp; Reliability Highlights
            </h2>
            <ul className="space-y-3 text-sm text-slate-200">
              <li>• In-memory JWT sessions with Argon2id password hashing and backend RBAC.</li>
              <li>• Cross-user case, document, workflow, and report isolation enforced by API.</li>
              <li>• Deterministic 8-rule authority prevents LLM hallucination in claim outcomes.</li>
              <li>• PostgreSQL workflow snapshots preserve state across restarts and resumes.</li>
              <li>• Reproducible Phase 8 evaluation suite with 50/50 passing backend tests.</li>
            </ul>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => handleProtectedAction("/dashboard", "login")}
                className="rounded-lg bg-white px-4 py-2 text-sm font-semibold text-[#0b1f3a] hover:bg-slate-100"
              >
                Access Claims Workspace
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="border-t border-slate-200 bg-slate-50 py-14">
        <div className="mx-auto flex max-w-4xl flex-col items-center px-4 text-center sm:px-6 space-y-5">
          <h2 className="text-2xl font-semibold tracking-tight text-[#0b1f3a] sm:text-3xl">
            Ready to review claims with verifiable evidence?
          </h2>
          <p className="max-w-xl text-sm text-slate-600 sm:text-base">
            Sign in or create an employee account to upload motor claim documents, run deterministic
            verification, and inspect grounded reports.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => handleProtectedAction("/dashboard", "register")}
              className="rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-800"
            >
              Get Started
            </button>
            <button
              type="button"
              onClick={() => handleProtectedAction("/cases/new", "login")}
              className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              New Case
            </button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 text-xs text-slate-500 sm:px-6">
          <span>ExpertDesk AI — Explainable Motor Insurance Claims Decision Support</span>
          <span>Decision-support platform · Human review remains final authority</span>
        </div>
      </footer>

      <AuthModal
        isOpen={modalOpen}
        initialMode={modalMode}
        redirectTo={redirectTo}
        onClose={handleCloseModal}
      />
    </div>
  );
}
