import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";

// The policy pages are static files in public/<name>/index.html. In production nginx serves "/privacy/" from them;
// this does the same for the local dev and preview servers, which would otherwise show the app's 404 page.
const STATIC_PAGES = /^\/(privacy|terms|cookies|refunds|accessibility|contact)\/?(\?.*)?$/;
const staticPages = (): Plugin => {
  const rewrite = (req: { url?: string }, _res: unknown, next: () => void) => {
    const m = (req.url || '').match(STATIC_PAGES);
    if (m) req.url = `/${m[1]}/index.html${m[2] || ''}`;
    next();
  };
  return {
    name: 'static-pages',
    configureServer(server) { server.middlewares.use(rewrite); },
    configurePreviewServer(server) { server.middlewares.use(rewrite); },
  };
};

export default defineConfig(() => ({
  server: {
    host: "::",
    port: 8080,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:3002',
        changeOrigin: true,
      }
    }
  },
  plugins: [react(), staticPages()],
  build: {
    rollupOptions: {
      output: {
        // Shared libraries get their own files so the home page does not download the dashboard's code.
        manualChunks: {
          react: ['react', 'react-dom', 'react-router-dom'],
          charts: ['recharts'],
        },
      },
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
