export default {
  base: './',
  clearScreen: false,
  server: { port: 5188, strictPort: true },
  build: { target: 'safari16', chunkSizeWarningLimit: 900, rollupOptions: { input: { main: 'index.html', jelajah: 'jelajah.html' } } },
};
