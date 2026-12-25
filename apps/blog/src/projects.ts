export interface Project {
  name: string;
  source?: string;
  body: string[];
  links: { label: string; url: string }[];
}

export const projects: Project[] = [
  {
    name: "Query Doctor",
    source: "Partly open, and closed source",
    body: [
      "My work! We’re a small company trying to make it easier to help developers ship less database slop into production: slow queries, bad schema, etc.",
      "We meet developers where they are: catch/test stuff early via MCP, stop it from being merged into production via CI, then have production alerts.",
    ],
    links: [{ label: "See it here", url: "https://querydoctor.com" }],
  },
  {
    name: "Diablo 2 Armory",
    source: "Closed source",
    body: [
      "I have a big background of playing original Diablo 2 (yes I’m old!), and I’ve had this pretty ambitious idea for a while of building tools for the game, mainly around character planning and simulations. Lots of work around OCR of game items, discord integrations, being agent-friendly, etc.",
    ],
    links: [{ label: "See it here", url: "https://d2armory.com" }],
  },
  {
    name: "discordjs-test-kit",
    source: "Open source",
    body: [
      "A fake Discord for testing discord.js bots, so you stop mocking every discord.js call by hand. Your bot connects to it unchanged, and your tests act as members: run slash commands, click buttons, fill forms, then check what the bot replied. No token, no test server, no network. Built to be agent-friendly: a small API with one way to do each thing, and it ships a skill so coding agents can write the tests.",
    ],
    links: [
      { label: "npm", url: "https://www.npmjs.com/package/discordjs-test-kit" },
      {
        label: "GitHub",
        url: "https://github.com/veksen-enterprises/discordjs-test-kit",
      },
    ],
  },
  {
    name: "micro-img",
    source: "Open source",
    body: [
      "A library (React, for now, more planned), for serving smaller images based on container size, unlike other similar libraries that are based on screen size. An image used in a grid, rendered as 300px would only load its 300px variant. A server is provided to act as a proxy to compress/cache images, plus support for various providers.",
    ],
    links: [
      { label: "npm", url: "https://www.npmjs.com/package/micro-img" },
      { label: "GitHub", url: "https://github.com/veksen/micro-img" },
    ],
  },
  {
    name: "Hot coffee shops (near you!)",
    source: "Closed source",
    body: [
      "I like working from cafes, and Google Maps only gets me so far: I never know if a place is suitable for working before I start digging into every cafe near me and check the photos. So this is a hand-crafted (and partly automated) list of cafes around me. Convenient filters for what I need: dog-friendly, wi-fi, outlets, etc.",
    ],
    links: [],
  },
  {
    name: "Fueled by Donuts",
    body: [
      "My parent company where I run all of my experiments. It’s a part joke because I enjoy the occasional junk food, while I run (half) marathons.",
    ],
    links: [],
  },
];
