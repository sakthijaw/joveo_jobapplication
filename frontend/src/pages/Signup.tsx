import { Wordmark } from "@/components/brand/Wordmark";
import { LatticeFallbackSvg } from "@/components/three/LatticeFallbackSvg";
import { useAuth } from "@/hooks/useAuth";
import { ApiClientError } from "@/lib/api";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";

export default function Signup() {
  const { user, signup, loginDemo } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (user) navigate("/app", { replace: true });
  }, [user, navigate]);

  const pwValid = password.length >= 10 && /[A-Za-z]/.test(password) && /\d/.test(password);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError("Please enter your name.");
      return;
    }
    if (!pwValid) {
      setError("Password must be at least 10 characters and include a letter and a digit.");
      return;
    }
    setBusy(true);
    try {
      await signup(name.trim(), email.trim(), password);
      navigate("/app", { replace: true });
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not create account.");
    } finally {
      setBusy(false);
    }
  };

  const onDemo = async () => {
    setError(null);
    setBusy(true);
    try {
      await loginDemo();
      navigate("/app/new", { replace: true });
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Demo login unavailable.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-bg">
      <div className="hidden lg:flex flex-col justify-between p-12 border-r border-line bg-surface">
        <Link to="/"><Wordmark /></Link>
        <div className="max-w-md mx-auto text-center">
          <LatticeFallbackSvg className="w-full mb-8" />
          <p className="text-xl font-medium text-ink">Every hiring insight, source-audited.</p>
          <p className="text-sm text-ink-2 mt-2">
            Start scouting roles in seconds—no email verification needed.
          </p>
        </div>
        <p className="micro-label text-ink-3">SAVI SCOUT · TALENT INTELLIGENCE</p>
      </div>

      <div className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-md rounded-xl border border-line bg-surface p-8 shadow-2">
          <div className="lg:hidden mb-6">
            <Link to="/"><Wordmark /></Link>
          </div>
          <p className="micro-label text-ink-3 mb-2">CREATE ACCOUNT</p>
          <h1 className="text-2xl font-semibold text-ink mb-6">Start scouting with SaVi</h1>

          {error && (
            <div role="alert" className="mb-4 rounded-md border border-danger/30 bg-[#FFF1EC] px-3.5 py-2.5 text-sm text-danger">
              {error}
            </div>
          )}

          <form onSubmit={onSubmit} className="space-y-4">
            <div>
              <label htmlFor="signup-name" className="block text-xs font-medium text-ink-2 mb-1.5">
                Full name
              </label>
              <input
                id="signup-name"
                type="text"
                maxLength={60}
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="w-full rounded-md border border-line bg-surface-2 px-3.5 py-2.5 text-sm text-ink"
              />
            </div>

            <div>
              <label htmlFor="signup-email" className="block text-xs font-medium text-ink-2 mb-1.5">
                Work or personal email
              </label>
              <input
                id="signup-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full rounded-md border border-line bg-surface-2 px-3.5 py-2.5 text-sm text-ink"
              />
            </div>

            <div>
              <label htmlFor="signup-password" className="block text-xs font-medium text-ink-2 mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  id="signup-password"
                  type={showPw ? "text" : "password"}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="w-full rounded-md border border-line bg-surface-2 px-3.5 py-2.5 pr-10 text-sm text-ink"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((s) => !s)}
                  aria-label={showPw ? "Hide password" : "Show password"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-3 hover:text-ink"
                >
                  {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <p className={`mt-1.5 text-xs ${pwValid ? "text-verified" : "text-ink-3"}`}>
                At least 10 characters with one letter and one digit.
              </p>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 rounded-pill bg-accent text-white text-sm font-medium hover:bg-accent-hover disabled:opacity-60 inline-flex items-center justify-center gap-2 transition-colors"
            >
              {busy && <Loader2 className="w-4 h-4 animate-spin" />}
              Create account
            </button>
          </form>

          <div className="my-5 flex items-center gap-3 text-xs text-ink-3">
            <div className="h-px flex-1 bg-line" />
            <span>or</span>
            <div className="h-px flex-1 bg-line" />
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={onDemo}
            className="w-full py-2.5 rounded-pill border border-line-strong text-sm font-medium text-ink hover:bg-surface-2 disabled:opacity-60 transition-colors"
          >
            Try the demo
          </button>

          <p className="mt-6 text-center text-sm text-ink-2">
            Already have an account?{" "}
            <Link to="/login" className="text-accent font-medium hover:underline">
              Log in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
