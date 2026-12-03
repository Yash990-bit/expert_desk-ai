import { useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../features/auth/AuthContext";

function NavIcon({ path }: { path: string }) {
  return (
    <svg
      className="h-4 w-4 shrink-0"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={path} />
    </svg>
  );
}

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

  const navClass = ({ isActive }: { isActive: boolean }) =>
    `flex h-9 items-center gap-2.5 rounded-lg px-3 text-sm font-medium ${
      isActive
        ? "bg-[#0f5c54] text-white"
        : "text-[#5e554a] hover:bg-[#efe9df] hover:text-[#1f1b16]"
    }`;

  const navItems = (
    <nav className="space-y-1">
      <NavLink
        to="/"
        end
        className={navClass}
        onClick={() => setMobileOpen(false)}
      >
        <NavIcon path="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9.5z" />
        <span>Home</span>
      </NavLink>
      <NavLink
        to="/dashboard"
        className={navClass}
        onClick={() => setMobileOpen(false)}
      >
        <NavIcon path="M3 13h8V3H3v10zm0 8h8v-6H3v6zm10 0h8V11h-8v10zm0-18v6h8V3h-8z" />
        <span>Dashboard</span>
      </NavLink>
      <NavLink
        to="/cases"
        end
        className={navClass}
        onClick={() => setMobileOpen(false)}
      >
        <NavIcon path="M4 6h16M4 12h16M4 18h10" />
        <span>Cases</span>
      </NavLink>
      <NavLink
        to="/cases/new"
        className={navClass}
        onClick={() => setMobileOpen(false)}
      >
        <NavIcon path="M12 5v14M5 12h14" />
        <span>New case</span>
      </NavLink>
      {user?.role === "ADMIN" && (
        <NavLink
          to="/users"
          className={navClass}
          onClick={() => setMobileOpen(false)}
        >
          <NavIcon path="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm13 10v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
          <span>Users</span>
        </NavLink>
      )}
    </nav>
  );

  return (
    <div className="min-h-screen bg-[#f7f4ee] text-[#1f1b16] lg:flex">
      {/* Desktop Warm Ledger Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:justify-between lg:border-r lg:border-[#1f1b16]/10 lg:bg-[#fdfbf7] lg:p-5 print:hidden">
        <div className="space-y-8">
          <Link to="/" className="flex items-center gap-3 px-2 py-1">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0f5c54] text-xs font-medium text-white">
              ED
            </span>
            <div className="leading-tight">
              <div className="text-[15px] font-medium tracking-tight text-[#1f1b16]">
                ExpertDesk AI
              </div>
              <div className="text-[11px] text-[#7b7266]">Motor claims desk</div>
            </div>
          </Link>

          <div className="space-y-2">
            <div className="px-3 text-xs font-medium text-[#7b7266]">Workspace</div>
            {navItems}
          </div>
        </div>

        <div className="space-y-3 border-t border-[#1f1b16]/10 pt-4">
          {user && (
            <div className="rounded-lg bg-[#efe9df]/70 px-3 py-2.5">
              <p className="truncate text-sm font-medium text-[#1f1b16]">{user.full_name}</p>
              <p className="text-xs text-[#5e554a]">
                {ROLE_LABEL[user.role] ?? user.role}
              </p>
            </div>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="flex h-9 w-full items-center justify-center rounded-lg border border-[#1f1b16]/15 bg-[#fdfbf7] px-3 text-sm font-medium text-[#1f1b16] hover:bg-[#efe9df]"
          >
            Sign out
          </button>
        </div>
      </aside>

      {/* Mobile Header */}
      <header className="border-b border-[#1f1b16]/10 bg-[#fdfbf7] lg:hidden print:hidden">
        <div className="flex h-14 items-center justify-between px-4">
          <Link to="/" className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[#0f5c54] text-xs font-medium text-white">
              ED
            </span>
            <span className="text-sm font-medium text-[#1f1b16]">ExpertDesk AI</span>
          </Link>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              className="rounded-lg border border-[#1f1b16]/15 px-3 py-1.5 text-xs font-medium text-[#1f1b16]"
            >
              {mobileOpen ? "Close" : "Menu"}
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-lg border border-[#1f1b16]/15 px-3 py-1.5 text-xs font-medium text-[#1f1b16]"
            >
              Sign out
            </button>
          </div>
        </div>
        {mobileOpen && <div className="border-t border-[#1f1b16]/10 p-3">{navItems}</div>}
      </header>

      {/* Main Fluid Content */}
      <main className="min-w-0 flex-1 px-6 py-8 lg:px-10">
        <div className="mx-auto max-w-[1360px]">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
