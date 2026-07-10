import { defineConfig } from 'vite';

export default defineConfig({
  server: { port: Number(process.env.PORT) || 5199, strictPort: false },
  build: { target: 'es2022' },
});
