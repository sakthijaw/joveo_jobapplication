import { Wordmark } from "@/components/brand/Wordmark";
import { LatticeFallbackSvg } from "@/components/three/LatticeFallbackSvg";
import { useAuth } from "@/hooks/useAuth";
import { ApiClientError } from "@/lib/api";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

export default function Login() {
  const { user, login, loginDemo } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const nextUrl = params.get("next") || "/app";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (user) navigate(nextUrl, { replace: true });
  }, [user, navigate, nextUrl]);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError("Please enter both email and password.");
      return;
    }
    setBusy(true);
    try {
      await login(email.trim(), password);
      navigate(nextUrl, { replace: true });
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not log in. Please try again.");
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
            Two pauses keep you in charge; Python computes every figure.
          </p>
        </div>
        <p className="micro-label text-ink-3">SAVI SCOUT · TALENT INTELLIGENCE</p>
      </div>

      <div className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-md rounded-xl border border-line bg-surface p-8 shadow-2">
          <div className="lg:hidden mb-6">
            <Link to="/"><Wordmark /></Link>
          </div>
          <p className="micro-label text-ink-3 mb-2">WELCOME BACK</p>
          <h1 className="text-2xl font-semibold text-ink mb-6">Log in to SaVi Scout</h1>

          {error && (
            <div role="alert" className="mb-4 rounded-md border border-danger/30 bg-[#FFF1EC] px-3.5 py-2.5 text-sm text-danger">
              {error}
            </div>
          )}

          <form onSubmit={onSubmit} className="space-y-4">
            <div>
              <label htmlFor="login-email" className="block text-xs font-medium text-ink-2 mb-1.5">
                Email
              </label>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full rounded-md border border-line bg-surface-2 px-3.5 py-2.5 text-sm text-ink"
              />
            </div>

            <div>
              <label htmlFor="login-password" className="block text-xs font-medium text-ink-2 mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPw ? "text" : "password"}
                  autoComplete="current-password"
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
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 rounded-pill bg-accent text-white text-sm font-medium hover:bg-accent-hover disabled:opacity-60 inline-flex items-center justify-center gap-2 transition-colors"
            >
              {busy && <Loader2 className="w-4 h-4 animate-spin" />}
              Log in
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
            New to SaVi Scout?{" "}
            <Link to="/signup" className="text-accent font-medium hover:underline">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
