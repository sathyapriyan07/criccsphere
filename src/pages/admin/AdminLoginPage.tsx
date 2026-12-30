import { useEffect, useState, type FormEvent } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { Eye, EyeOff, ShieldCheck } from "lucide-react";
import { z } from "zod";
import { useAdminAuth } from "./AdminAuth";

const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(1, "Enter your password"),
});

export function AdminLoginPage() {
  const { status, login, error } = useAdminAuth();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (status !== "authenticated") return;
    const target = (location.state as { from?: string } | null)?.from;
    window.location.replace(target?.startsWith("/admin/") ? target : "/admin/dashboard");
  }, [location.state, status]);

  if (status === "authenticated") {
    return <div className="grid min-h-screen place-items-center bg-[#0b1626] text-slate-200">Opening CricPulse Admin…</div>;
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message || "Check your sign-in details.");
      return;
    }
    setSubmitting(true);
    try {
      await login(parsed.data.email, parsed.data.password, remember);
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : "Sign in failed.");
    } finally {
      setSubmitting(false);
    }
  }

  const visibleError = formError || error;

  return (
    <main className="relative grid min-h-screen place-items-center overflow-hidden bg-[#0b1626] px-4 py-12 text-slate-100">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,rgba(3,115,183,0.18),transparent_55%)]" />
      <div className="relative z-10 w-full max-w-[440px]">
        <Link to="/" className="mb-8 flex items-center justify-center gap-3 text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 rounded">
          <span className="grid size-11 place-items-center rounded-xl bg-[#0373B7] text-white"><ShieldCheck className="size-6" /></span>
          <span className="text-left">
            <span className="block text-xl font-semibold tracking-tight">CricPulse</span>
            <span className="block text-xs text-slate-400">Administration</span>
          </span>
        </Link>

        <section className="rounded-2xl border border-white/10 bg-[#111e30] p-6 shadow-2xl shadow-black/20 sm:p-8">
          <p className="text-sm font-medium text-sky-300">Administrator access</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-white">Sign in to CricPulse Admin</h1>
          <p className="mt-2 text-sm leading-6 text-slate-400">Use the email and password for your authorized Supabase account.</p>

          <form onSubmit={onSubmit} className="mt-7 space-y-5" noValidate>
            <label className="block text-sm font-medium text-slate-200">
              Email address
              <input
                autoComplete="username"
                autoFocus
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="mt-2 h-11 w-full rounded-lg border border-slate-700 bg-[#0b1626] px-3 text-sm text-white outline-none placeholder:text-slate-600 focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
                placeholder="admin@example.com"
                required
              />
            </label>

            <label className="block text-sm font-medium text-slate-200">
              Password
              <span className="relative mt-2 block">
                <input
                  autoComplete="current-password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="h-11 w-full rounded-lg border border-slate-700 bg-[#0b1626] px-3 pr-11 text-sm text-white outline-none placeholder:text-slate-600 focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
                  placeholder="Enter your password"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((visible) => !visible)}
                  className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-r-lg text-slate-400 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </span>
            </label>

            <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-400">
              <input
                type="checkbox"
                checked={remember}
                onChange={(event) => setRemember(event.target.checked)}
                className="size-4 rounded border-slate-600 bg-[#0b1626] accent-sky-500"
              />
              Keep me signed in on this device
            </label>

            {visibleError && (
              <div role="alert" className="rounded-lg border border-rose-400/20 bg-rose-400/10 px-3 py-2.5 text-sm text-rose-200">
                {visibleError}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || status === "loading" || status === "unavailable"}
              className="inline-flex h-11 w-full items-center justify-center rounded-lg bg-[#0373B7] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#025E96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#111e30] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting || status === "loading" ? "Signing in…" : "Sign in"}
            </button>
          </form>
        </section>
        <p className="mt-6 text-center text-xs text-slate-500">Administrator accounts are provisioned through Supabase Auth</p>
      </div>
    </main>
  );
}
