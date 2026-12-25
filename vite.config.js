import { defineConfig } from 'vite';
export default defineConfig({ base: './', server: { port: 5190, strictPort: true, host: '127.0.0.1', watch: { ignored: ['**/raw/**', '**/catalog/**'] } }, build: { target: 'es2022', chunkSizeWarningLimit: 1500 } });
