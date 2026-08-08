/** @type {import('next').NextConfig} */
const nextConfig = {
  // A production build must not overwrite the dev server's cache; sharing one
  // directory corrupts Turbopack's transforms in place.
  distDir: process.env.NODE_ENV === "production" ? ".next-build" : ".next",
  reactStrictMode: true,
  poweredByHeader: false,
  images: {
    remotePatterns: [
      { protocol: "http", hostname: "localhost" },
      { protocol: "http", hostname: "minio" }
    ],
    formats: ["image/avif", "image/webp"]
  },
  serverExternalPackages: ["postgres", "sharp"],
  // Filter, sort and pagination links are composed at runtime, so route literals
  // cannot be checked statically; typedRoutes rejects every one of them.
  typedRoutes: false,
  // The browser reaches the dev server through the nginx gateway, so its Host is
  // never plain localhost. Without these, Next answers 403 to every /_next
  // asset in development and nothing hydrates.
  allowedDevOrigins: ["gateway", "node", "*.localhost", "127.0.0.1"],
  experimental: {
    // Server Actions are origin-checked separately from static assets. Behind the
    // nginx gateway the Origin is never the canonical host, so without this every
    // action is rejected and forms silently do nothing.
    serverActions: {
      allowedOrigins: ["gateway", "node:3000", "localhost:8080", "market.localhost"]
    }
  }
};

export default nextConfig;
