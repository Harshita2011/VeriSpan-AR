import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

/**
 * Bridges js-aruco2's legacy `this.CV` / `this.AR` + `require('./cv')` files
 * into strict ESM for Vite 8 / Rolldown production builds and Vitest.
 */
function jsAruco2EsmBridge(): Plugin {
  return {
    name: "js-aruco2-esm-bridge",
    enforce: "pre",
    transform(code, id) {
      const normalized = id.replace(/\\/g, "/");
      if (normalized.endsWith("/js-aruco2/src/cv.js")) {
        const transformed = code.replace("this.CV = CV;", "");
        return { code: `${transformed}\nexport { CV };\n`, map: null };
      }
      if (normalized.endsWith("/js-aruco2/src/aruco.js")) {
        const transformed = code
          .replace("var CV = this.CV || require('./cv').CV;", 'import { CV } from "./cv.js";')
          .replace("this.AR = AR;", "");
        return { code: `${transformed}\nexport { AR };\nexport default { AR };\n`, map: null };
      }
      return null;
    }
  };
}

export default defineConfig({
  plugins: [jsAruco2EsmBridge(), react()],
  build: {
    chunkSizeWarningLimit: 560,
    rolldownOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("node_modules/three")) {
            return "vendor-three";
          }
          if (id.includes("node_modules/react")) {
            return "vendor-react";
          }
          return undefined;
        }
      }
    }
  },
  server: {
    host: "127.0.0.1",
    port: 5173
  }
});
