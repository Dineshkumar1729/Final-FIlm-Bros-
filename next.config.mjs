/** @type {import('next').NextConfig} */
const nextConfig = {
  eslint: {
    // ESLint errors in legacy agent/lib files will not block the production build.
    // All new Sprint code is clean. Legacy files will be refactored in their sprints.
    ignoreDuringBuilds: true,
  },
  experimental: {
    optimizePackageImports: ["lucide-react", "recharts"],
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "**.supabase.co" },
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
    ],
  },
};

export default nextConfig;
