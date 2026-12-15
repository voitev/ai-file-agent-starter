import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // `next dev` starts on localhost, but the documented origin for this app
  // (and the one the agent allowlist uses) is http://127.0.0.1:3000. Without
  // this, Next 16 blocks the dev resources as cross-origin and the UI stays
  // stuck on "Loading configuration...". Development only; production builds
  // ignore it.
  allowedDevOrigins: ["127.0.0.1"],
};

export default nextConfig;
