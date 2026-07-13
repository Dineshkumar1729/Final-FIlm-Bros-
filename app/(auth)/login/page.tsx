"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { Zap, Eye, EyeOff, ArrowRight, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail]       = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const supabase = createClient();
      const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
      if (signInError) throw signInError;
      router.push("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="glass-card p-8 animate-fade-in">
      {/* Logo */}
      <div className="flex items-center gap-3 mb-8">
        <div
          className="w-10 h-10 rounded-xl flex items-center justify-center"
          style={{ background: "var(--brand-gradient)" }}
        >
          <Zap className="w-5 h-5 text-white" />
        </div>
        <div>
          <h1 className="text-base font-black text-white leading-none">Film Bros</h1>
          <p className="text-[11px] text-[--muted-foreground] mt-0.5">Command Center</p>
        </div>
      </div>

      <div className="mb-6">
        <h2 className="text-xl font-bold text-white">Welcome back</h2>
        <p className="text-sm text-[--muted-foreground] mt-1">
          Sign in to your account to continue
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Email */}
        <div className="space-y-1.5">
          <label htmlFor="email" className="text-xs font-semibold text-[--muted-foreground] uppercase tracking-wider">
            Email
          </label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            placeholder="you@filmbros.ca"
            className={cn(
              "w-full h-10 rounded-lg px-3 text-sm",
              "bg-[--surface-2] border border-[--border]",
              "text-white placeholder:text-[--muted-foreground]",
              "focus:outline-none focus:ring-2 focus:ring-[--brand]/50 focus:border-[--brand]",
              "transition-colors",
            )}
          />
        </div>

        {/* Password */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label htmlFor="password" className="text-xs font-semibold text-[--muted-foreground] uppercase tracking-wider">
              Password
            </label>
            <Link
              href="/forgot-password"
              className="text-xs text-[--brand] hover:text-white transition-colors"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <input
              id="password"
              type={showPass ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              placeholder="••••••••"
              className={cn(
                "w-full h-10 rounded-lg px-3 pr-10 text-sm",
                "bg-[--surface-2] border border-[--border]",
                "text-white placeholder:text-[--muted-foreground]",
                "focus:outline-none focus:ring-2 focus:ring-[--brand]/50 focus:border-[--brand]",
                "transition-colors",
              )}
            />
            <button
              type="button"
              onClick={() => setShowPass(!showPass)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[--muted-foreground] hover:text-white transition-colors"
            >
              {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Error */}
        {error && (
          <div className="p-3 rounded-lg bg-[--hot-dim] border border-[oklch(0.65_0.25_27_/_0.3)] text-xs text-[--hot]">
            {error}
          </div>
        )}

        {/* Submit */}
        <button
          type="submit"
          disabled={loading}
          className={cn(
            "w-full h-10 rounded-lg text-sm font-bold text-white",
            "flex items-center justify-center gap-2",
            "transition-all duration-200",
            loading
              ? "opacity-60 cursor-not-allowed bg-[--brand]"
              : "bg-[--brand] hover:opacity-90 active:scale-[0.98]",
          )}
          style={{ background: !loading ? "var(--brand-gradient)" : undefined }}
        >
          {loading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <>
              Sign In
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>
      </form>

      <p className="text-center text-xs text-[--muted-foreground] mt-6">
        Need access?{" "}
        <Link href="/signup" className="text-[--brand] hover:text-white transition-colors font-medium">
          Request an account
        </Link>
      </p>
    </div>
  );
}
