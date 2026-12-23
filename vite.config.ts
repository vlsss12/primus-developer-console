import { defineConfig } from "vite";
import handler from "./api/network.ts";
export default defineConfig({
  plugins: [
    {
      name: "network",
      configureServer(s) {
        s.middlewares.use("/api/network", handler);
      },
      configurePreviewServer(s) {
        s.middlewares.use("/api/network", handler);
      },
    },
  ],
});
