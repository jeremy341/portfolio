// Builds the guest book's admin pages, and only what they need, into server/web/. The server serves
// that folder (server/site.mjs with DIST=server/web), without putting the rest of the site there.
//   npm run admin:build
import { execSync } from "node:child_process";
import { cpSync, rmSync } from "node:fs";

const out = ".admin-build";
execSync(`npx astro build --outDir ${out}`, { stdio: "inherit", env: { ...process.env, ADMIN_PAGE: "1", PUBLIC_VISITORS_API: "" } });
rmSync("server/web", { recursive: true, force: true });
for (const name of ["admin", "figure", "_astro", "lego", "sfx", "favicon.svg"]) cpSync(`${out}/${name}`, `server/web/${name}`, { recursive: true });
rmSync(out, { recursive: true, force: true });
console.log("Admin pages are in server/web/");
