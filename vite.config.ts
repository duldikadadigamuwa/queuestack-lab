import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [tailwindcss()],
  base: './',
  build: {
    // This client-only bundle does not need the libraries' React Server Components directives.
    rolldownOptions: { checks: { moduleLevelDirective: false } },
  },
})
