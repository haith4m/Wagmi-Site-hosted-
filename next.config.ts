import type { NextConfig } from "next";
import path from "path";

const storageUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL)
  : null;

const nextConfig: NextConfig = {
  /* config options here */
  turbopack: {
    // Explicitly pin the workspace root so Turbopack doesn't try to infer it
    // from a stray lockfile that may exist in a parent directory (e.g. the
    // user's home directory), which produces a noisy build-time warning.
    root: path.resolve(__dirname),
  },
  images: {
    remotePatterns: storageUrl
      ? [{
          protocol: storageUrl.protocol === "http:" ? "http" : "https",
          hostname: storageUrl.hostname,
          port: storageUrl.port || undefined,
          pathname: "/storage/v1/object/public/editorial-media/**",
        }, {
          protocol: storageUrl.protocol === "http:" ? "http" : "https",
          hostname: storageUrl.hostname,
          port: storageUrl.port || undefined,
          pathname: "/storage/v1/object/sign/member-avatars/**",
        }]
      : [],
  },
};

export default nextConfig;
