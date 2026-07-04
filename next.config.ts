import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The committed-JSON data layer is read with fs at request time; make
  // sure it ships inside the serverless bundle on Vercel.
  outputFileTracingIncludes: {
    "/**": ["./config/**", "./data/**"],
  },
  // Nothing may sit on the wall but the wall.
  devIndicators: false,
};

export default nextConfig;
