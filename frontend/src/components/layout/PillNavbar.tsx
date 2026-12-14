import { Wordmark } from "@/components/brand/Wordmark";
import { useAuth } from "@/hooks/useAuth";
import { useBudget } from "@/hooks/useBudget";
import { Menu, X } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
const publicLinks = [["Product", "/#product"], ["How it works", "/how-it-works"], ["Use cases", "/use-cases"], ["Trust", "/trust"], ["FAQ", "/#faq"]];
const appLinks = [["Home", "/app"], ["New scout", "/app/new"], ["Briefs", "/app/briefs"]];
function LowBudget() { const { data } = useBudget(); return data && data.calls_remaining <= 5 ? <span className="chip">{data.calls_remaining} live searches left</span> : null; }
export function PillNavbar({ variant = "public" }: { variant?: "public" | "app" }) {
  const { user, logout } = useAuth(); const location = useLocation(); const navigate = useNavigate();
  const [mobile, setMobile] = useState(false); const [avatar, setAvatar] = useState(false); const [scrolled, setScrolled] = useState(false); const [hidden, setHidden] = useState(false); const [hover, setHover] = useState("");
  const sheet = useRef<HTMLDivElement>(null); const menuButton = useRef<HTMLButtonElement>(null);
  const links = variant === "app" ? appLinks : publicLinks;
  useEffect(() => { setMobile(false); setAvatar(false); }, [location]);
  useEffect(() => { let last = scrollY; const scroll = () => { const y = scrollY; setScrolled(y > 24); if (!mobile && y > 200 && Math.abs(y-last) > 3) setHidden(y > last); else if (y < 200) setHidden(false); last = y; }; addEventListener("scroll", scroll, { passive: true }); return () => removeEventListener("scroll", scroll); }, [mobile]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape" && (mobile || avatar)) { setMobile(false); setAvatar(false); menuButton.current?.focus(); } if (e.key === "Tab" && mobile && sheet.current) { const items = sheet.current.querySelectorAll<HTMLElement>("a,button"); const first = items[0], last = items[items.length - 1]; if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); } } };
    addEventListener("keydown", key); if (mobile) sheet.current?.querySelector<HTMLElement>("a")?.focus(); return () => removeEventListener("keydown", key);
  }, [mobile, avatar]);
  return <header className={`nav-wrap ${scrolled ? "scrolled" : ""} ${hidden && !mobile ? "hidden-nav" : ""}`}>
    <nav className="pill-nav" aria-label="Primary navigation"><Link to={variant === "app" ? "/app" : "/"} aria-label="SaVi Scout home"><Wordmark/></Link>
      <div className="nav-links" onMouseLeave={() => setHover("")}>{links.map(([label,to]) => <Link key={label} to={to} className={`nav-link ${location.pathname === to ? "active" : ""}`} onMouseEnter={() => setHover(label)}>{hover === label && <motion.span className="nav-highlight" layoutId="nav-highlight" transition={{ duration:.25 }}/>}<span>{label}</span></Link>)}</div>
      <div className="nav-actions desktop-only">{variant === "app" ? <><LowBudget/><div className="avatar-menu"><button className="avatar-button" aria-label="Account menu" aria-expanded={avatar} onClick={() => setAvatar(!avatar)}>{user?.name.split(" ").map(s => s[0]).slice(0,2).join("")}</button>{avatar && <div className="avatar-dropdown"><Link to="/app/settings">Settings</Link><button onClick={async () => { await logout(); navigate("/"); }}>Log out</button></div>}</div></> : <><Link to="/login" className="nav-login">Log in</Link><Link to="/signup" className="btn btn-primary btn-small"><span className="dot"/>Start free</Link></>}</div>
      <button ref={menuButton} className="mobile-toggle" aria-label={mobile ? "Close menu" : "Open menu"} aria-expanded={mobile} aria-controls="mobile-menu" onClick={() => { setMobile(!mobile); setHidden(false); }}>{mobile ? <X size={20}/> : <Menu size={20}/>}</button>
    </nav>
    {mobile && <div ref={sheet} className="mobile-sheet" id="mobile-menu" role="dialog" aria-label="Navigation" aria-modal="true">{links.map(([label,to],i) => <motion.div initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} transition={{delay:i*.04}} key={label}><Link to={to}>{label}</Link></motion.div>)}{variant === "app" ? <><Link to="/app/settings">Settings</Link><button className="btn btn-quiet" onClick={async () => { await logout(); navigate("/"); }}>Log out</button></> : <><Link to="/login">Log in</Link><Link to="/signup">Start free</Link></>}</div>}
  </header>;
}
