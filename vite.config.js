import { defineConfig } from 'vite';

export default defineConfig(({ mode }) => ({
  root: '.',
  publicDir: 'public',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: mode === 'development',
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('@supabase')) return 'vendor_supabase';
          if (id.includes('lucide')) return 'vendor_icons';
          if (id.includes('read-excel-file')) return 'vendor_xlsx';
          if (id.includes('katex') || id.includes('chart.js') || id.includes('qrcode')) return 'vendor_ui';
        },
      },
    },
  },
  server: {
    port: 5173,
    strictPort: true,
  },
}));
