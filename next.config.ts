import type { NextConfig } from "next";

const config: NextConfig = {
  output: "export",
  trailingSlash: true, // writes team/index.html, which every static host understands
  turbopack: { root: import.meta.dirname },
};

export default config;
