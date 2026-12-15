import { defineConfig } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import { cloudflare } from "@cloudflare/vite-plugin";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import tsConfigPaths from "vite-tsconfig-paths";
import path from "node:path";

export default defineConfig({
  plugins: [
    tsConfigPaths({ projects: ["./tsconfig.json"] }),
    tailwindcss(),
    cloudflare({ viteEnvironment: { name: "ssr" } }),
    tanstackStart({
      srcDirectory: "./src",
      router: {
        routesDirectory: "./routes",
      },
      server: {
        entry: "./src/server.ts",
      },
    }),
    viteReact(),
  ],
  build: {
    target: "es2022",
    cssMinify: "esbuild",
    modulePreload: { polyfill: false },
    reportCompressedSize: false,
  },
  resolve: {
    alias: { "@": path.resolve(__dirname, "./src") },
  },
});
