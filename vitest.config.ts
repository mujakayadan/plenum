import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: { tsconfigPaths: true },
  test: {
    environment: "jsdom",
    globals: true,
    env: { PLENUM_DATABASE_URL: "", PLENUM_REQUIRE_IDENTITY: "", PLENUM_IDENTITY_FILE: "" },
    include: ["**/*.test.{ts,tsx}"],
    exclude: ["node_modules", ".next"],
  },
});
