import { useState } from "react";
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

  const handleLogout = async () => {
    await logout();
    navigate("/", { replace: true });
  };

  const desktopNavClass = ({ isActive }: { isActive: boolean }) =>
    `text-sm font-medium transition-colors ${
      isActive
        ? "text-[#162e26] font-semibold"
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
        {user?.role === "ADMIN" && (
          <NavLink to="/users" className={cls} onClick={() => setMobileOpen(false)}>
            Users
          </NavLink>
        )}
      </>
    );
  };

  return (
    <div className="min-h-screen bg-[#f7f4ee] text-[#1f1b16]">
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
            {user && (
              <span className="hidden px-2 text-xs font-medium text-[#5e554a] lg:inline">
                {user.full_name}
              </span>
            )}

            <button
              type="button"
              onClick={handleLogout}
              className="h-9 rounded-full bg-[#0f5c54] px-4 text-sm font-medium text-white transition-colors hover:bg-[#0b4842]"
            >
              Sign out
            </button>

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
            <nav className="space-y-1">{renderLinks("mobile")}</nav>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <Outlet />
      </main>
    </div>
  );
}
