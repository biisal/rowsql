import fs from "node:fs";
import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react-swc";
import { defineConfig, type Plugin } from "vite";

function emitRootInstallScript(): Plugin {
  const installScriptPath = path.resolve(__dirname, "../install");

  return {
    name: "emit-root-install-script",
    configureServer(server) {
      server.middlewares.use("/install", (req, res, next) => {
        if (req.url !== "/" && req.url !== "") {
          next();
          return;
        }
        res.statusCode = 200;
        res.setHeader("Content-Type", "text/plain; charset=utf-8");
        res.end(fs.readFileSync(installScriptPath));
      });
    },
    generateBundle() {
      this.emitFile({
        type: "asset",
        fileName: "install",
        source: fs.readFileSync(installScriptPath),
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), emitRootInstallScript()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
