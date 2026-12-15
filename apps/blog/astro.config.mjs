// @ts-check
import { defineConfig } from 'astro/config';
import node from "@astrojs/node";
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import react from '@astrojs/react';

// https://astro.build/config
export default defineConfig({
	site: 'https://sirois.xyz',
	integrations: [mdx(), sitemap(), react()],
	output: "static",
	adapter: node({ mode: "standalone" })
});
