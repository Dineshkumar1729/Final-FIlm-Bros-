"use client";

import { useState } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { Zap, Mail, ArrowRight, Loader2, CheckCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const supabase = createClient();
      const origin = typeof window !== "undefined" ? window.location.origin : "";
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${origin}/reset-password`,
      });

      if (resetError) throw resetError;
      setSuccess(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Password reset failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="glass-card p-8 animate-fade-in w-full max-w-md">
      {/* Logo */}
      <div className="flex items-center gap-3 mb-6">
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

      {success ? (
        <div className="space-y-4 text-center py-4">
          <div className="flex justify-center text-[--brand] mb-2">
            <CheckCircle className="w-12 h-12" />
          </div>
          <h2 className="text-xl font-bold text-white">Reset Email Sent</h2>
          <p className="text-sm text-[--muted-foreground]">
            If an account exists for <strong>{email}</strong>, we have sent a secure password reset link to that inbox.
          </p>
          <div className="pt-4">
            <Link
              href="/login"
              className={cn(
                "inline-flex items-center justify-center h-10 px-6 rounded-lg text-sm font-bold text-white",
                "bg-[--brand] hover:opacity-90 active:scale-[0.98] transition-all",
              )}
              style={{ background: "var(--brand-gradient)" }}
            >
              Back to Login
            </Link>
          </div>
        </div>
      ) : (
        <>
          <div className="mb-6">
            <h2 className="text-xl font-bold text-white">Reset Password</h2>
            <p className="text-sm text-[--muted-foreground] mt-1">
              Enter your email to receive a recovery link
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Email */}
            <div className="space-y-1.5">
              <label htmlFor="email" className="text-xs font-semibold text-[--muted-foreground] uppercase tracking-wider block">
                Email Address
              </label>
              <div className="relative">
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  placeholder="you@filmbros.ca"
                  className={cn(
                    "w-full h-10 rounded-lg pl-10 pr-3 text-sm",
                    "bg-[--surface-2] border border-[--border]",
                    "text-white placeholder:text-[--muted-foreground]",
                    "focus:outline-none focus:ring-2 focus:ring-[--brand]/50 focus:border-[--brand]",
                    "transition-colors",
                  )}
                />
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[--muted-foreground]" />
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
                  Send Reset Link
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          <p className="text-center text-xs text-[--muted-foreground] mt-6">
            Remember your credentials?{" "}
            <Link href="/login" className="text-[--brand] hover:text-white transition-colors font-medium">
              Sign In
            </Link>
          </p>
        </>
      )}
    </div>
  );
}
