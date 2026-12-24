import { defineConfig, lazyPlugins } from "vite-plus";
import vue from "@vitejs/plugin-vue";
import tailwindcss from "@tailwindcss/vite";
import path from "node:path";
import vueDevTools from "vite-plugin-vue-devtools";

// El inspector de Vue DevTools instrumenta cada componente y añade su propio
// overlay: en desarrollo se nota al navegar. Se activa a demanda con
// VITE_DEVTOOLS=1 (por ejemplo: `VITE_DEVTOOLS=1 bun run dev`).
const conDevTools = process.env.VITE_DEVTOOLS === "1";

export default defineConfig({
  fmt: {},
  lint: {
    jsPlugins: [{ name: "vite-plus", specifier: "vite-plus/oxlint-plugin" }],
    rules: { "vite-plus/prefer-vite-plus-imports": "error" },
    options: { typeAware: true, typeCheck: true },
  },
  plugins: lazyPlugins(() => [
    tailwindcss(),
    vue(),
    ...(conDevTools ? [vueDevTools()] : []),
  ]),
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
  build: {
    // El runtime (vue, router, pinia) cambia mucho menos que el código de la
    // app: en su propio chunk sobrevive a los despliegues en la caché del
    // navegador en vez de volver a bajarse con cada build.
    rolldownOptions: {
      output: {
        advancedChunks: {
          groups: [
            {
              name: "vendor-vue",
              test: /[\\/]node_modules[\\/](vue|@vue|vue-router|pinia)[\\/]/,
            },
          ],
        },
      },
    },
  },
});
