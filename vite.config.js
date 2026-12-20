import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const { PORT = '4000' } = loadEnv(mode, process.cwd(), '');
  const apiTarget = `http://127.0.0.1:${PORT}`;

  return {
    root: 'client',
    plugins: [react()],
    server: {
      proxy: {
        '/api': apiTarget,
        '/socket.io': { target: apiTarget, ws: true },
      },
    },
  };
});
