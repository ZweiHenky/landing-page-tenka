import { defineConfig } from "astro/config"
import tailwindcss from "@tailwindcss/vite"
import react from "@astrojs/react"
import sitemap from "@astrojs/sitemap"

export default defineConfig({
  site: "https://tenka.studio",
  output: "static",
  vite: {
    plugins: [tailwindcss()],
  },
  integrations: [
    react(),
    sitemap({
      filter: (page) =>
        !page.includes("/404") &&
        !page.includes("/admin") &&
        !page.includes("/liga") &&
        !page.includes("/equipo") &&
        !page.includes("/arbitro") &&
        !page.includes("/aviso-de-privacidad") &&
        !page.includes("/terminos-y-condiciones"),
    }),
  ],
  build: {
    inlineStylesheets: "auto",
  },
})
