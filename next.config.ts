import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  distDir: 'dist',
  trailingSlash: true,
  reactStrictMode: true,
  sassOptions: {
    prependData: `
      @use "@/styles/_variables.scss" as *;
      @use "@/styles/_functions.scss" as *;
    `,
  },
};

export default nextConfig;
