"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { Zap, Eye, EyeOff, ArrowRight, Loader2, User, Mail, Phone, Lock } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function SignupPage() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    if (password !== confirmPassword) {
      setError("Passwords do not match");
      setLoading(false);
      return;
    }

    try {
      const supabase = createClient();

      // Check if this is the first user (auto-grant admin role)
      const { count } = await supabase
        .from("users")
        .select("*", { count: "exact", head: true });
      
      const isFirstUser = count === 0 || count === null;

      const { error: signUpError } = await supabase.auth.signUp({
        email,
        password,
        phone: phone || undefined,
        options: {
          data: {
            full_name: fullName,
            role: isFirstUser ? "admin" : "sales_rep",
            is_active: isFirstUser ? true : false,
          },
        },
      });

      if (signUpError) throw signUpError;
      
      if (isFirstUser) {
        // First user → admin, redirect to dashboard immediately
        const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
        if (signInError) throw signInError;
        router.push("/dashboard");
        return;
      }
      
      setSuccess(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign up failed");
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
          <h2 className="text-xl font-bold text-white">Request Submitted</h2>
          <p className="text-sm text-[--muted-foreground]">
            Your registration request has been received. To ensure security, an administrator must approve your account before you can log in.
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
            <h2 className="text-xl font-bold text-white">Request Access</h2>
            <p className="text-sm text-[--muted-foreground] mt-1">
              Create a request for a team member account
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Full Name */}
            <div className="space-y-1.5">
              <label htmlFor="fullName" className="text-xs font-semibold text-[--muted-foreground] uppercase tracking-wider block">
                Full Name
              </label>
              <div className="relative">
                <input
                  id="fullName"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                  placeholder="John Doe"
                  className={cn(
                    "w-full h-10 rounded-lg pl-10 pr-3 text-sm",
                    "bg-[--surface-2] border border-[--border]",
                    "text-white placeholder:text-[--muted-foreground]",
                    "focus:outline-none focus:ring-2 focus:ring-[--brand]/50 focus:border-[--brand]",
                    "transition-colors",
                  )}
                />
                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[--muted-foreground]" />
              </div>
            </div>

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

            {/* Phone (Optional) */}
            <div className="space-y-1.5">
              <label htmlFor="phone" className="text-xs font-semibold text-[--muted-foreground] uppercase tracking-wider block">
                Phone Number
              </label>
              <div className="relative">
                <input
                  id="phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+1 (555) 000-0000"
                  className={cn(
                    "w-full h-10 rounded-lg pl-10 pr-3 text-sm",
                    "bg-[--surface-2] border border-[--border]",
                    "text-white placeholder:text-[--muted-foreground]",
                    "focus:outline-none focus:ring-2 focus:ring-[--brand]/50 focus:border-[--brand]",
                    "transition-colors",
                  )}
                />
                <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[--muted-foreground]" />
              </div>
            </div>

            {/* Password */}
            <div className="space-y-1.5">
              <label htmlFor="password" className="text-xs font-semibold text-[--muted-foreground] uppercase tracking-wider block">
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPass ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  placeholder="••••••••"
                  className={cn(
                    "w-full h-10 rounded-lg pl-10 pr-10 text-sm",
                    "bg-[--surface-2] border border-[--border]",
                    "text-white placeholder:text-[--muted-foreground]",
                    "focus:outline-none focus:ring-2 focus:ring-[--brand]/50 focus:border-[--brand]",
                    "transition-colors",
                  )}
                />
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[--muted-foreground]" />
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[--muted-foreground] hover:text-white transition-colors"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Confirm Password */}
            <div className="space-y-1.5">
              <label htmlFor="confirmPassword" className="text-xs font-semibold text-[--muted-foreground] uppercase tracking-wider block">
                Confirm Password
              </label>
              <div className="relative">
                <input
                  id="confirmPassword"
                  type={showPass ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  placeholder="••••••••"
                  className={cn(
                    "w-full h-10 rounded-lg pl-10 pr-10 text-sm",
                    "bg-[--surface-2] border border-[--border]",
                    "text-white placeholder:text-[--muted-foreground]",
                    "focus:outline-none focus:ring-2 focus:ring-[--brand]/50 focus:border-[--brand]",
                    "transition-colors",
                  )}
                />
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[--muted-foreground]" />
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
                  Register Account
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          <p className="text-center text-xs text-[--muted-foreground] mt-6">
            Already have an account?{" "}
            <Link href="/login" className="text-[--brand] hover:text-white transition-colors font-medium">
              Sign In
            </Link>
          </p>
        </>
      )}
    </div>
  );
}
