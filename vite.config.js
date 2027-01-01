import { defineConfig } from 'vite';
export default defineConfig({ base: './', server: { port: 5201, proxy: { '/room': { target: 'ws://localhost:5200', ws: true }, '/address': 'http://localhost:5200' } }, build: { target: 'es2022', chunkSizeWarningLimit: 4000 }, test: { include: ['tests/**/*.test.js'], testTimeout: 60000 } });
