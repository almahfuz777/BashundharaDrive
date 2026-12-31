import { defineConfig } from "vite";
import { cpSync, readFileSync } from "node:fs";

// Only ship the active map. Older snapshots may still serve an open dev tab.
export default defineConfig({
  base: "./",
  build: { copyPublicDir: false },
  plugins: [
    {
      name: "active-map",
      apply: "build",
      writeBundle({ dir }) {
        const map = JSON.parse(readFileSync("public/map.json", "utf8"));
        cpSync("public/map.json", dir + "/map.json");
        cpSync("public/" + map.dir, dir + "/" + map.dir, { recursive: true });
      },
    },
  ],
});
