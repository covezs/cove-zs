import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

function basePath(): string {
  const raw = process.env.BASE_PATH?.trim() || "/";
  if (raw === "/" || raw === "") return "/";
  const withLeading = raw.startsWith("/") ? raw : `/${raw}`;
  return withLeading.endsWith("/") ? withLeading : `${withLeading}/`;
}

export default defineConfig({
  base: basePath(),
  plugins: [react()],
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
