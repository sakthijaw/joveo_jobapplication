import { Wordmark } from "@/components/brand/Wordmark";
import { useAuth } from "@/hooks/useAuth";
import { useBudget } from "@/hooks/useBudget";
import { cn } from "@/lib/format";
import { Menu, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";

const PUBLIC_LINKS = [
  { label: "Product", to: "/#product" },
  { label: "How it works", to: "/how-it-works" },
  { label: "Security", to: "/security" },
  { label: "About", to: "/about" },
];

const APP_LINKS = [
  { label: "Dashboard", to: "/app" },
  { label: "New scout", to: "/app/new" },
  { label: "History", to: "/app/history" },
];

export function PillNavbar({ variant = "public" }: { variant?: "public" | "app" }) {
  const { user, logout } = useAuth();
  const { data: budget } = useBudget();
  const location = useLocation();
  const navigate = useNavigate();

  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [hovered, setHovered] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    let lastY = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 24);
      if (mobileOpen || y < 200) {
        setHidden(false);
      } else if (y > lastY + 8) {
        setHidden(true);
      } else if (y < lastY - 8) {
        setHidden(false);
      }
      lastY = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [mobileOpen]);

  const links = variant === "app" ? APP_LINKS : PUBLIC_LINKS;

  const handleLogout = async () => {
    await logout();
    navigate("/");
  };

  return (
    <header
      className={cn(
        "no-print fixed left-1/2 top-4 z-50 -translate-x-1/2 transition-transform duration-300 ease-out",
        hidden && "-translate-y-[140%]",
      )}
      style={{ width: "min(960px, calc(100% - 32px))" }}
    >
      <nav
        aria-label="Primary navigation"
        className={cn(
          "flex items-center justify-between border border-line px-4 sm:px-5 transition-all duration-300",
          scrolled ? "h-[54px] shadow-3" : "h-[60px] shadow-2",
        )}
        style={{
          borderRadius: "var(--r-pill)",
          backgroundColor: scrolled ? "rgba(255,255,255,0.78)" : "rgba(255,255,255,0.62)",
          backdropFilter: scrolled ? "blur(20px) saturate(140%)" : "blur(14px) saturate(140%)",
        }}
      >
        <Link to={variant === "app" ? "/app" : "/"} className="shrink-0 focus-visible:outline-none">
          <Wordmark size="sm" />
        </Link>

        {/* Desktop links */}
        <div
          className="hidden md:flex items-center gap-1"
          onMouseLeave={() => setHovered(null)}
        >
          {links.map((item) => {
            const active =
              item.to === location.pathname ||
              (item.to === "/#product" && location.pathname === "/");
            const highlighted = hovered === item.to || (!hovered && active);
            return (
              <Link
                key={item.to}
                to={item.to}
                onMouseEnter={() => setHovered(item.to)}
                className={cn(
                  "relative px-3.5 py-1.5 text-sm font-medium rounded-pill transition-colors",
                  active ? "text-ink" : "text-ink-2 hover:text-ink",
                )}
              >
                {highlighted && (
                  <motion.span
                    layoutId="nav-pill-highlight"
                    transition={{ type: "spring", stiffness: 380, damping: 30 }}
                    className="absolute inset-0 rounded-pill bg-surface-2 -z-10"
                  />
                )}
                {item.label}
              </Link>
            );
          })}
        </div>

        {/* Right actions */}
        <div className="hidden md:flex items-center gap-2">
          {variant === "app" && user ? (
            <>
              {budget && (
                <span
                  className="micro-label px-2.5 py-1 rounded-pill border border-line bg-surface-2 text-ink-2 tabular-nums"
                  title={`Adzuna mode: ${budget.adzuna_mode}`}
                >
                  {budget.adzuna_mode === "live" ? "Live" : budget.adzuna_mode} {budget.calls_remaining}/{budget.calls_limit}
                </span>
              )}
              <Link
                to="/app/settings"
                className="px-3 py-1.5 text-sm font-medium text-ink-2 hover:text-ink rounded-pill hover:bg-surface-2 transition-colors"
              >
                {user.is_demo ? "Demo" : user.name.split(" ")[0]}
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="px-3 py-1.5 text-xs font-mono uppercase tracking-wider text-ink-3 hover:text-ink"
              >
                Log out
              </button>
            </>
          ) : user ? (
            <>
              <Link
                to="/app"
                className="px-4 py-1.5 text-sm font-medium text-ink-2 hover:text-ink transition-colors"
              >
                Dashboard
              </Link>
              <Link
                to="/app/new"
                className="px-4 py-1.5 text-sm font-medium rounded-pill bg-accent text-white hover:bg-accent-hover transition-colors shadow-1"
              >
                New scout
              </Link>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="px-3.5 py-1.5 text-sm font-medium text-ink-2 hover:text-ink transition-colors"
              >
                Log in
              </Link>
              <Link
                to="/signup"
                className="px-4 py-1.5 text-sm font-medium rounded-pill bg-accent text-white hover:bg-accent-hover transition-colors shadow-1"
              >
                Start scouting
              </Link>
            </>
          )}
        </div>

        {/* Mobile menu toggle */}
        <button
          type="button"
          aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen((o) => !o)}
          className="md:hidden p-2 rounded-pill text-ink hover:bg-surface-2 transition-colors"
        >
          {mobileOpen ? <X className="w-5 h-5" strokeWidth={1.5} /> : <Menu className="w-5 h-5" strokeWidth={1.5} />}
        </button>
      </nav>

      {/* Mobile sheet */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            className="mt-2 rounded-lg border border-line bg-surface p-4 shadow-3 md:hidden"
          >
            <div className="flex flex-col gap-1">
              {links.map((item, i) => (
                <motion.div
                  key={item.to}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.04 }}
                >
                  <Link
                    to={item.to}
                    onClick={() => setMobileOpen(false)}
                    className="block px-3 py-2.5 rounded-md text-sm font-medium text-ink hover:bg-surface-2"
                  >
                    {item.label}
                  </Link>
                </motion.div>
              ))}
              <div className="my-2 border-t border-line" />
              {user ? (
                <>
                  <Link
                    to="/app"
                    className="block px-3 py-2.5 rounded-md text-sm font-medium text-accent hover:bg-accent-tint"
                  >
                    Open Dashboard
                  </Link>
                  <Link
                    to="/app/settings"
                    className="block px-3 py-2.5 rounded-md text-sm font-medium text-ink-2 hover:bg-surface-2"
                  >
                    Settings & Memory
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="text-left px-3 py-2.5 rounded-md text-sm font-medium text-danger hover:bg-surface-2"
                  >
                    Log out
                  </button>
                </>
              ) : (
                <div className="flex gap-2 pt-1">
                  <Link
                    to="/login"
                    className="flex-1 text-center py-2.5 rounded-pill border border-line text-sm font-medium text-ink"
                  >
                    Log in
                  </Link>
                  <Link
                    to="/signup"
                    className="flex-1 text-center py-2.5 rounded-pill bg-accent text-white text-sm font-medium"
                  >
                    Start scouting
                  </Link>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
