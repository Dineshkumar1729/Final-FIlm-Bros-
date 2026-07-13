import type { Metadata } from "next";

export const metadata: Metadata = {
  title: {
    template: "%s | Film Bros",
    default: "Sign In | Film Bros",
  },
};

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-dvh bg-[--background] flex items-center justify-center p-4">
      {/* Background mesh gradient */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div
          className="absolute -top-64 -left-64 w-[600px] h-[600px] rounded-full opacity-20 blur-3xl"
          style={{ background: "radial-gradient(circle, oklch(0.55 0.22 264) 0%, transparent 70%)" }}
        />
        <div
          className="absolute -bottom-64 -right-64 w-[500px] h-[500px] rounded-full opacity-10 blur-3xl"
          style={{ background: "radial-gradient(circle, oklch(0.65 0.25 27) 0%, transparent 70%)" }}
        />
      </div>

      {/* Card */}
      <div className="relative z-10 w-full max-w-md">{children}</div>
    </div>
  );
}
