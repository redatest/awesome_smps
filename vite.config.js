import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Chemins relatifs : le dossier dist fonctionne aussi dans un sous-dossier
export default defineConfig({ base: "./", plugins: [react()] });
