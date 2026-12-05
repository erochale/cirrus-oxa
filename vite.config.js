import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
// base relativa: funciona en GitHub Pages (usuario.github.io/repositorio/) y en cualquier dominio.
export default defineConfig({ base: './', plugins: [react()] });
