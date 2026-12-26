import type { NextConfig } from "next";

const config: NextConfig = {
  // Loaded from node_modules at runtime: PGlite ships WASM that must not be bundled.
  serverExternalPackages: ["@electric-sql/pglite", "pg", "mammoth"],
};

export default config;
