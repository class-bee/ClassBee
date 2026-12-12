import { viteSingleFile } from "vite-plugin-singlefile";
import tailwindcss from "@tailwindcss/vite";
export default {
  plugins: [tailwindcss(), viteSingleFile()],
  esbuild: { jsx: "automatic" },
};
