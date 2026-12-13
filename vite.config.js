import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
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
