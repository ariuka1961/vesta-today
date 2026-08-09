import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // db/*.sql are read at runtime by the reset-demo-data action; make sure
  // they're included in the serverless bundle on Vercel.
  outputFileTracingIncludes: {
    "/": ["./db/*.sql"],
  },
};

export default nextConfig;
