import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');

  return {
    plugins: [react(), tailwindcss()],
    define: {
      'import.meta.env.VITE_WHATSAPP_CLOUD_API_ACCESS_TOKEN': JSON.stringify(env.VITE_WHATSAPP_CLOUD_API_ACCESS_TOKEN),
      'import.meta.env.VITE_WHATSAPP_PHONE_NUMBER_ID': JSON.stringify(env.VITE_WHATSAPP_PHONE_NUMBER_ID),
      'import.meta.env.VITE_WHATSAPP_BUSINESS_ACCOUNT_ID': JSON.stringify(env.VITE_WHATSAPP_BUSINESS_ACCOUNT_ID),
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
    },
    build: {
      outDir: 'dist',
    },
  };
});
