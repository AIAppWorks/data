import path from 'path';
import { fileURLToPath } from 'url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig(({ mode }) => ({
  plugins: [react()],
  base: mode === 'production' ? '/' : '/',
  define: {
    'import.meta.env.MODE': JSON.stringify(mode),
  },
  resolve: {
    alias: {
      // react-oauth2-pkce 使用 Node crypto，浏览器端用 polyfill 替代
      crypto: path.resolve(__dirname, 'src/crypto-polyfill.js'),
    },
  },
  server: {
    port: 8080,
    host: true,
    allowedHosts: ['www.datadeepinsight.com']
  },
}));
