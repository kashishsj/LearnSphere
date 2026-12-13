import { defineConfig, loadEnv } from 'vite';
import { resolve } from 'node:path';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    build: {
      rollupOptions: {
        input: {
          home: resolve(process.cwd(), 'index.html'),
          login: resolve(process.cwd(), 'login.html'),
          signup: resolve(process.cwd(), 'signup.html'),
          dashboard: resolve(process.cwd(), 'dashboard.html')
        }
      }
    },
    plugins: [{
      name: 'learnsphere-runtime-config',
      configureServer(server) {
        server.middlewares.use('/api/config', (_request, response) => {
          response.setHeader('Content-Type', 'application/json');
          response.setHeader('Cache-Control', 'no-store');
          response.end(JSON.stringify({
            supabaseUrl: env.SUPABASE_URL || '',
            supabaseAnonKey: env.SUPABASE_ANON_KEY || ''
          }));
        });
      }
    }]
  };
});
