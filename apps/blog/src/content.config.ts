import { glob } from "astro/loaders";
import { defineCollection, z } from "astro:content";

const blog = defineCollection({
  // Load Markdown and MDX files in the `src/content/blog/` directory.
  loader: glob({ base: "./src/content/blog", pattern: "**/*.{md,mdx}" }),
  // Type-check frontmatter using a schema
  schema: z.object({
    title: z.string(),
    description: z.string(),
    tags: z.array(z.string()),
    // Transform string to Date object
    pubDate: z.coerce.date(),
    /** Left out of the built site; still shown by `astro dev` */
    draft: z.boolean().default(false),
    updatedDate: z.coerce.date().optional(),
    heroImage: z.string().optional(),
  }),
});

const papers = defineCollection({
  loader: glob({ base: "./src/content/papers", pattern: "**/*.md" }),
  schema: z.object({
    title: z.string(),
    summary: z.string(),
    level: z.string(),
    order: z.number(),
    pubDate: z.coerce.date(),
  }),
});

export const collections = { blog, papers };
