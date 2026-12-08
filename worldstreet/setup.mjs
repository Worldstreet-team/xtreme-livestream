#!/usr/bin/env node
// wires an installed worldstreet foundation into a project. safe to run more than once
import { copyFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";

const root = process.cwd();
const say = (message) => console.log(`worldstreet: ${message}`);
const fail = (message) => {
  console.error(`worldstreet: ${message}`);
  process.exit(1);
};

const configPath = join(root, "components.json");
if (!existsSync(configPath)) fail("components.json not found. Run `npx shadcn@latest init` first.");
const config = JSON.parse(readFileSync(configPath, "utf8"));
const before = JSON.stringify(config);
// worldstreet components are built on radix. under a base-ui style the cli rewrites asChild and breaks them
if (String(config.style).startsWith("base")) {
  config.style = "new-york";
  say("switched components.json to the radix style (new-york)");
}
config.registries ??= {};
config.registries["@worldstreet"] ??= "https://raw.githubusercontent.com/Worldstreet-team/worldstreet-ds/main/public/r/{name}.json";
if (JSON.stringify(config) !== before) writeFileSync(configPath, `${JSON.stringify(config, null, 2)}\n`);
const cssPath = resolve(root, config.tailwind?.css ?? "app/globals.css");
if (!existsSync(cssPath)) fail(`global stylesheet not found at ${cssPath}`);

const styles = ["worldstreet/styles/index.css", "src/worldstreet/styles/index.css"].map((p) => resolve(root, p)).find(existsSync);
if (!styles) fail("worldstreet/styles/index.css not found. Add the foundation first.");

// removes whole top-level blocks that match, counting braces so nested rules stay together
function dropBlocks(css, head, test) {
  let out = css;
  for (let at = 0; ; ) {
    const match = head.exec(out.slice(at));
    if (!match) return out;
    const start = at + match.index;
    let depth = 0;
    let end = out.indexOf("{", start);
    for (; end < out.length; end++) {
      if (out[end] === "{") depth++;
      else if (out[end] === "}" && --depth === 0) break;
    }
    const block = out.slice(start, end + 1);
    if (test(block)) out = out.slice(0, start) + out.slice(end + 1);
    else at = end + 1;
  }
}

let css = readFileSync(cssPath, "utf8");
const original = css;

// a theme written by `shadcn init` would override worldstreet colors, because it comes after the import
css = dropBlocks(css, /^:root\s*\{/m, (b) => /--background\s*:/.test(b));
css = dropBlocks(css, /^\.dark\s*\{/m, (b) => /--background\s*:/.test(b));
css = dropBlocks(css, /^@theme\s+inline\s*\{/m, (b) => /--color-background\s*:|--radius-/.test(b));

// a half-transparent outline on every element would recolor the worldstreet focus ring
css = css.replace(/(@apply[^;]*?)\s+outline-ring\/50/g, "$1");

let path = relative(dirname(cssPath), styles).replaceAll("\\", "/");
if (!path.startsWith(".")) path = `./${path}`;
const line = `@import "${path}";`;
if (!css.includes("worldstreet/styles/index.css")) {
  const imports = [...css.matchAll(/^@import [^\n]*\n/gm)];
  if (!imports.length) css = `@import "tailwindcss";\n${line}\n${css}`;
  else {
    const last = imports[imports.length - 1];
    const at = last.index + last[0].length;
    css = `${css.slice(0, at)}${line}\n${css.slice(at)}`;
  }
}

css = css.replace(/\n{3,}/g, "\n\n");
if (css !== original) {
  if (!existsSync(`${cssPath}.before-worldstreet`)) copyFileSync(cssPath, `${cssPath}.before-worldstreet`);
  writeFileSync(cssPath, css);
  say(`updated ${relative(root, cssPath)} (previous version kept beside it)`);
} else say("stylesheet already set up");

// tell every agent that works here where the rules are
const agents = join(root, "AGENTS.md");
const marker = "<!-- worldstreet-design-system -->";
const note = `${marker}\n## UI: WorldStreet design system\n\nRead \`worldstreet/DESIGN.md\` before building or changing any UI. Content first, borderless, app-like by default. Use \`@worldstreet\` components and token classes only.\n\nFor what changed since this project last synced, compare \`worldstreet/CHANGELOG.md\` with https://raw.githubusercontent.com/Worldstreet-team/worldstreet-ds/main/CHANGELOG.md\n`;
const current = existsSync(agents) ? readFileSync(agents, "utf8") : "";
if (!current.includes(marker)) {
  writeFileSync(agents, current ? `${current.trimEnd()}\n\n${note}` : note);
  say("added the design system note to AGENTS.md");
}

say("done. Next steps:");
console.log(`
  1. Theme: light is the default. Put class="dark" on <html> for dark, or let next-themes switch it
     with defaultTheme="light".
  2. Fonts: Geist, Geist Mono and Manrope come with the styles. Remove other font setup that sets font-family.
  3. Tailwind's default colors, type sizes, radii, shadows and breakpoints are replaced by WorldStreet's.
     Existing classes such as bg-blue-500 or text-sm stop working and need migrating.
  4. Read worldstreet/DESIGN.md.
`);
