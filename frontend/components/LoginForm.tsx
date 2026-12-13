"use client";

import { useState, type FormEvent } from "react";
import { supabase } from "@/lib/supabase";

type AuthMode = "signin" | "signup";

export default function LoginForm() {
  const [mode, setMode] = useState<AuthMode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  function changeMode(nextMode: AuthMode) {
    setMode(nextMode);
    setError(null);
    setMessage(null);
    setPassword("");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;

    setLoading(true);
    setError(null);
    setMessage(null);

    try {
      if (mode === "signin") {
        const { error: authError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

        if (authError) throw authError;
      } else {
        if (password.length < 8) {
          throw new Error("Use at least 8 characters for your password.");
        }

        const { data, error: authError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
        });

        if (authError) throw authError;

        if (!data.session) {
          // Email confirmation is required.
          // Return the user to Sign In while preserving their email.
          setMode("signin");

          setMessage(
            "Account created! We've sent a verification link to your email. Confirm your email address, then sign in.",
          );
        } else {
          // Supabase issued a session immediately.
          // The parent page will display the authenticated workspace.
          setMessage("Account created successfully.");
        }
      }

      setPassword("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid min-h-dvh w-full grid-cols-1 overflow-hidden bg-white lg:grid-cols-[1.08fr_1fr]">
      {/* Left: DocMind branding */}
      <section className="relative isolate flex flex-col justify-between overflow-hidden bg-[#12152e] px-8 py-10 text-white sm:px-12 lg:px-16 lg:py-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-36 -top-48 h-[550px] w-[550px] rounded-full bg-[#6c4cf1]/40 blur-[100px]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-56 -right-40 h-[600px] w-[600px] rounded-full bg-[#5036d4]/40 blur-[110px]"
        />

        <div className="relative z-10">
          <div className="flex items-center gap-4">
            <div className="grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-[#9274ff] to-[#5133db] text-2xl font-bold shadow-lg shadow-violet-800/40">
              D
            </div>
            <div>
              <div className="text-2xl font-bold tracking-tight">DocMind</div>
              <div className="text-sm text-[#b7b5d8]">RAG Document AI</div>
            </div>
          </div>

          <h1 className="mt-14 max-w-[520px] text-[clamp(36px,4vw,52px)] font-bold leading-[1.12] tracking-tight">
            Ask your documents <span className="text-[#a28aff]">anything.</span>
          </h1>

          <p className="mt-5 max-w-[460px] text-base leading-7 text-[#cbc9e6]">
            Get grounded answers from your PDFs, backed by semantic retrieval
            and page-level sources.
          </p>
        </div>

        {/* Editable illustration — no external image */}
        <div
          aria-label="Illustration of PDF analysis with AI"
          role="img"
          className="relative z-10 mx-auto my-10 h-[270px] w-full max-w-[440px] sm:h-[310px]"
        >
          <div className="absolute inset-x-8 bottom-8 top-6 rounded-full border border-violet-400/30 blur-[1px]" />
          <div className="absolute left-[18%] top-[16%] h-52 w-52 rounded-full bg-violet-500/25 blur-3xl" />

          <div className="absolute left-[15%] top-[10%] h-[215px] w-[160px] -rotate-[14deg] rounded-2xl border border-[#a396ff]/50 bg-[#5e50c9] shadow-xl sm:h-[240px] sm:w-[180px]" />

          <div className="absolute left-[24%] top-[12%] h-[215px] w-[160px] -rotate-[5deg] rounded-2xl border border-[#c9baff] bg-gradient-to-br from-[#f2edff] via-[#baabff] to-[#7165df] p-5 shadow-[0_25px_60px_rgba(97,70,255,0.55)] sm:h-[240px] sm:w-[180px]">
            <div className="inline-flex rounded-lg bg-[#7660ee] px-3 py-2 text-sm font-bold text-white">
              PDF
            </div>
            <div className="mt-9 space-y-3">
              <div className="h-2 w-full rounded-full bg-violet-700/25" />
              <div className="h-2 w-4/5 rounded-full bg-violet-700/25" />
              <div className="h-2 w-full rounded-full bg-violet-700/25" />
              <div className="h-2 w-3/5 rounded-full bg-violet-700/25" />
            </div>
          </div>

          <div className="absolute right-[1%] top-[37%] rotate-[-5deg] rounded-full border border-violet-300/50 bg-[#29235e] px-5 py-4 text-xs font-semibold text-white shadow-[0_12px_35px_rgba(93,65,245,0.5)] sm:text-sm">
            <span className="mr-2 text-violet-300">✦</span>
            Summarize this document
          </div>

          <div className="absolute bottom-[6%] right-[5%] w-[57%] rotate-[-5deg] rounded-2xl border border-[#d8ccff] bg-gradient-to-br from-[#ede7ff] to-[#b2a2fc] p-5 shadow-[0_18px_40px_rgba(126,93,255,0.35)]">
            <div className="h-2 w-full rounded-full bg-[#8b76ed]/65" />
            <div className="mt-3 h-2 w-4/5 rounded-full bg-[#8b76ed]/50" />
            <div className="mt-3 h-2 w-3/5 rounded-full bg-[#8b76ed]/50" />
          </div>
        </div>

        <div className="relative z-10 grid grid-cols-3 gap-5">
          {[
            ["✧", "Grounded Answers", "Source-backed responses"],
            ["▤", "PDF Intelligence", "Explore your PDFs"],
            ["♢", "Private & Secure", "Owner-scoped access"],
          ].map(([symbol, title, description]) => (
            <div key={title}>
              <div className="mb-3 grid h-10 w-10 place-items-center rounded-xl bg-violet-500/20 text-xl text-violet-200">
                {symbol}
              </div>
              <div className="text-xs font-bold sm:text-sm">{title}</div>
              <div className="mt-1 text-[11px] leading-5 text-[#b0aed2]">
                {description}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Right: authentication */}
      <section className="flex flex-col justify-center bg-gradient-to-br from-white to-[#f8f7ff] px-8 py-12 sm:px-12 lg:px-14">
        <div className="mx-auto w-full max-w-[450px]">
          <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-[#704fea]">
            Document Intelligence
          </p>

          <h2 className="text-3xl font-bold tracking-tight text-[#16182b] sm:text-4xl">
            Welcome to DocMind
          </h2>

          <p className="mt-3 text-sm text-[#76798f]">
            Your private AI document workspace.
          </p>

          <div className="mt-10 grid grid-cols-2 rounded-xl border border-violet-100 bg-[#f0eeff] p-1">
            {(["signin", "signup"] as const).map((item) => (
              <button
                key={item}
                type="button"
                aria-pressed={mode === item}
                onClick={() => changeMode(item)}
                className={`rounded-lg py-3 text-sm font-bold transition ${
                  mode === item
                    ? "bg-gradient-to-r from-[#7454ef] to-[#5131d3] text-white shadow-sm"
                    : "text-[#393b56] hover:text-[#6543dc]"
                }`}
              >
                {item === "signin" ? "Sign In" : "Sign Up"}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="mt-9 space-y-6">
            <div>
              <label
                htmlFor="auth-email"
                className="mb-2 block text-sm font-semibold text-[#24243d]"
              >
                Email address
              </label>
              <input
                id="auth-email"
                type="email"
                required
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="w-full rounded-xl border border-[#dad8ed] bg-white px-4 py-3.5 text-sm text-[#24243d] outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-100"
              />
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="mb-2 block text-sm font-semibold text-[#24243d]"
              >
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                required
                minLength={mode === "signup" ? 8 : undefined}
                autoComplete={
                  mode === "signup" ? "new-password" : "current-password"
                }
                placeholder="Enter your password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="w-full rounded-xl border border-[#dad8ed] bg-white px-4 py-3.5 text-sm text-[#24243d] outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-100"
              />
            </div>

            {error && (
              <p
                role="alert"
                className="rounded-xl bg-red-50 p-3 text-sm text-red-700"
              >
                {error}
              </p>
            )}

            {message && (
              <div
                role="status"
                className="rounded-xl border border-violet-200 bg-violet-50 px-4 py-3"
              >
                <p className="text-sm font-semibold text-violet-900">
                  Check your email
                </p>
                <p className="mt-1 text-sm leading-6 text-violet-700">
                  {message}
                </p>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-gradient-to-r from-[#7454ef] to-[#3921a8] px-5 py-4 text-sm font-bold text-white shadow-lg shadow-violet-200 transition hover:brightness-110 disabled:opacity-60"
            >
              {loading
                ? "Please wait..."
                : mode === "signin"
                  ? "Sign In →"
                  : "Create Account →"}
            </button>
          </form>

          <p className="mt-9 text-center text-sm text-[#777891]">
            {mode === "signin" ? "New to DocMind?" : "Already have an account?"}{" "}
            <button
              type="button"
              onClick={() =>
                changeMode(mode === "signin" ? "signup" : "signin")
              }
              className="font-bold text-[#6244dc] hover:underline"
            >
              {mode === "signin" ? "Sign Up" : "Sign In"}
            </button>
          </p>
        </div>
      </section>
    </div>
  );
}
