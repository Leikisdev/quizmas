import { cloudflare } from "@cloudflare/vite-plugin";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), cloudflare()],
  // Listen on the LAN too, so laptops and phones can test against `npm run dev`.
  server: { host: true },
});
