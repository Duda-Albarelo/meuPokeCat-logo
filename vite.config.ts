import { defineConfig } from 'vite';

// base './' faz o site funcionar dentro do endereço do GitHub Pages.
// outDir 'docs' gera a versão compilada na pasta que o GitHub Pages publica.
export default defineConfig({
  base: './',
  build: {
    outDir: 'docs',
    emptyOutDir: true,
  },
});
