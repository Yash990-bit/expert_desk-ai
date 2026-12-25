import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { BrandLogo } from "./BrandLogo";
import { useAuth } from "../features/auth/AuthContext";

const ROLE_LABEL: Record<string, string> = {
  ADMIN: "Administrator",
  SENIOR_REVIEWER: "Senior reviewer",
  CLAIMS_PROCESSOR: "Claims processor",
};

export function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  const handleLogout = async () => {
    setMenuOpen(false);
    await logout();
    navigate("/", { replace: true });
  };

  const desktopNavClass = ({ isActive }: { isActive: boolean }) =>
    `text-sm font-medium transition-colors ${
      isActive
        ? "font-semibold text-[#162e26]"
        : "text-[#5e554a] hover:text-[#1f1b16]"
    }`;

  const mobileNavClass = ({ isActive }: { isActive: boolean }) =>
    `flex h-9 items-center rounded-xl px-3 text-sm font-medium transition-colors ${
      isActive
        ? "bg-[#0f5c54] text-white"
        : "text-[#5e554a] hover:bg-[#efe9df] hover:text-[#1f1b16]"
    }`;

  const renderLinks = (variant: "desktop" | "mobile") => {
    const cls = variant === "desktop" ? desktopNavClass : mobileNavClass;
    return (
      <>
        <NavLink to="/" end className={cls} onClick={() => setMobileOpen(false)}>
          Home
        </NavLink>
        <NavLink to="/dashboard" className={cls} onClick={() => setMobileOpen(false)}>
          Dashboard
        </NavLink>
        <NavLink to="/cases" end className={cls} onClick={() => setMobileOpen(false)}>
          Cases
        </NavLink>
        <NavLink to="/cases/new" className={cls} onClick={() => setMobileOpen(false)}>
          New case
        </NavLink>
      </>
    );
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#f7f4ee] text-[#1f1b16]">
      {/* Top Floating Pill Navbar matching Home page */}
      <header className="sticky top-4 z-40 px-4 sm:px-6 print:hidden">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between rounded-full border border-[#1f1b16]/10 bg-white/95 px-2.5 pl-4 shadow-[0_8px_30px_rgba(31,27,22,0.06)] backdrop-blur-md">
          <Link to="/" className="flex shrink-0 items-center">
            <BrandLogo size="sm" />
          </Link>

          <nav className="hidden items-center gap-7 md:flex">
            {renderLinks("desktop")}
          </nav>

          <div className="flex items-center gap-2">
            {/* Desktop User Account Dropdown */}
            {user && (
              <div ref={menuRef} className="relative hidden md:block">
                <button
                  type="button"
                  onClick={() => setMenuOpen((prev) => !prev)}
                  aria-expanded={menuOpen}
                  aria-haspopup="menu"
                  className="inline-flex h-9 items-center gap-2 rounded-full bg-[#0f5c54] px-4 text-sm font-medium text-white transition-colors hover:bg-[#0b4842]"
                >
                  <span className="max-w-[140px] truncate">{user.full_name}</span>
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 16 16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    className={`h-3.5 w-3.5 transition-transform duration-150 ${
                      menuOpen ? "rotate-180" : ""
                    }`}
                  >
                    <path
                      d="M4 6l4 4 4-4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>

                {menuOpen && (
                  <div
                    role="menu"
                    className="animate-dropdown-in origin-top-right absolute right-0 mt-2.5 w-56 overflow-hidden rounded-2xl border border-[#1f1b16]/10 bg-white p-1.5 shadow-[0_14px_36px_rgba(31,27,22,0.12)]"
                  >
                    <div className="border-b border-[#1f1b16]/8 px-3 py-2.5">
                      <p className="truncate text-sm font-semibold text-[#162e26]">
                        {user.full_name}
                      </p>
                      <p className="text-xs text-[#7b7266]">
                        {ROLE_LABEL[user.role] ?? user.role}
                      </p>
                    </div>

                    <div className="py-1">
                      {user.role === "ADMIN" && (
                        <Link
                          to="/users"
                          role="menuitem"
                          onClick={() => setMenuOpen(false)}
                          className="flex items-center justify-between rounded-xl px-3 py-2 text-sm font-medium text-[#162e26] transition-colors hover:bg-[#f7f4ee]"
                        >
                          <span>Manage Users</span>
                          <span className="text-xs text-[#7b7266]">→</span>
                        </Link>
                      )}
                      <button
                        type="button"
                        role="menuitem"
                        onClick={handleLogout}
                        className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm font-medium text-[#9b2c25] transition-colors hover:bg-[#fdf2f2]"
                      >
                        <span>Sign out</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              className="inline-flex h-9 items-center rounded-full border border-[#1f1b16]/15 bg-[#f7f4ee] px-3.5 text-xs font-medium text-[#162e26] md:hidden"
            >
              {mobileOpen ? "Close" : "Menu"}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="mx-auto mt-2 max-w-6xl rounded-2xl border border-[#1f1b16]/10 bg-white p-3 shadow-[0_12px_30px_rgba(31,27,22,0.08)] md:hidden">
            {user && (
              <div className="mb-2 rounded-xl bg-[#f7f4ee] px-3 py-2">
                <p className="truncate text-sm font-medium text-[#162e26]">
                  {user.full_name}
                </p>
                <p className="text-xs text-[#5e554a]">
                  {ROLE_LABEL[user.role] ?? user.role}
                </p>
              </div>
            )}
            <nav className="space-y-1">
              {renderLinks("mobile")}
              {user?.role === "ADMIN" && (
                <NavLink
                  to="/users"
                  className={mobileNavClass}
                  onClick={() => setMobileOpen(false)}
                >
                  Manage Users
                </NavLink>
              )}
              <button
                type="button"
                onClick={handleLogout}
                className="flex h-9 w-full items-center rounded-xl px-3 text-left text-sm font-medium text-[#9b2c25] transition-colors hover:bg-[#fdf2f2]"
              >
                Sign out
              </button>
            </nav>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="animate-page-fade mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6 print:max-w-none print:px-0 print:py-0">
        <Outlet />
      </main>

      {/* Footer matching Home page */}
      <footer className="border-t border-[#1f1b16]/10 bg-[#f7f4ee] py-8 print:hidden">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 text-xs text-[#7b7266] sm:px-6">
          <span>
            ExpertDesk AI — Explainable Motor Insurance Claims Decision Support
          </span>
          <span>
            Decision-support platform · Human review remains final authority
          </span>
        </div>
      </footer>
    </div>
  );
}
