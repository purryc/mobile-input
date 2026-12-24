import {webSearchDev} from "./packages/input-controls/scripts/web-search-dev";
import { workbuddyDemoMiddleware } from "./scripts/workbuddy-demo-service";
import { defineConfig, loadEnv } from "vite";
import { cp, mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
const require = createRequire(import.meta.url);
const controlsAssets = resolve(dirname(require.resolve("@mobile-input/controls")), "../public");
const output = resolve("artifacts/workbuddy-demo/dist");
// Read server configuration only. No VITE_ variable contains a credential.
const serverKeys = ["OPENAI_API_KEY", "WORKBUDDY_OPENAI_KEY_SHA256", "WORKBUDDY_OPENAI_KEY_FILE"];
const local = loadEnv("development", process.cwd(), serverKeys);
for (const k of serverKeys)
  if (local[k] !== undefined) process.env[k] ??= local[k];
let building = false;
export default defineConfig({
  root: "apps/web",
  resolve: {dedupe: ["react", "react-dom", "lucide-react"]},
  define: { __WORKBUDDY_OFFLINE__: JSON.stringify(process.env.WORKBUDDY_OFFLINE === "1") },
  base: "./",
  server: { host: "127.0.0.1", port: 5198, strictPort: true },
  preview: { host: "127.0.0.1", port: 5198, strictPort: true },
  build: {
    outDir: output,
    emptyOutDir: true,
    copyPublicDir: false,
    rollupOptions: { input: [resolve("apps/web/workbuddy-demo.html"),resolve("apps/web/widget-library.html")] },
  },
  plugins: [
    {
      name: "standalone-workbuddy-entry",
      configResolved(config) {
        building = config.command === "build";
      },
      configureServer(server) {
        // Serve the installed version directly. Multiple dev servers can share this checkout.
        server.middlewares.use((req, _res, next) => {
          const parsed = new URL(req.url ?? "/", "http://localhost");
          const prefix = "/input-controls/";
          if (parsed.pathname.startsWith(prefix)) {
            req.url = "/@fs" + controlsAssets + "/" + parsed.pathname.slice(prefix.length) + parsed.search;
          }
          next();
        });
        server.middlewares.use(webSearchDev);
        server.middlewares.use(workbuddyDemoMiddleware);
        server.middlewares.use((req, _res, next) => {
          if (req.url === "/" || req.url?.startsWith("/?"))
            req.url = "/workbuddy-demo.html" + req.url.slice(1);
          next();
        });
      },
      configurePreviewServer(server) {
        server.middlewares.use(workbuddyDemoMiddleware);
        server.middlewares.use((req, _res, next) => {
          if (req.url === "/" || req.url?.startsWith("/?"))
            req.url = "/workbuddy-demo.html" + req.url.slice(1);
          next();
        });
      },
      async closeBundle() {
        if (!building) return;
        await cp(
          resolve(output, "workbuddy-demo.html"),
          resolve(output, "index.html"),
        );
        await cp(controlsAssets, resolve(output, "input-controls"), {recursive: true});
        for (const path of [
          "assets/xiaoyi-work",
          "assets/figma/sentence-parameters",
          "assets/figma/presentation/noto-sans-sc-400.woff2",
          "assets/figma/presentation/noto-sans-sc-500.woff2",
          "reference-assets/workbuddy-widgets",
        ]) {
          const target = resolve(output, path);
          await mkdir(resolve(target, ".."), { recursive: true });
          await cp(resolve("apps/web/public", path), target, {
            recursive: true,
          });
        }
      },
    },
  ],
});
