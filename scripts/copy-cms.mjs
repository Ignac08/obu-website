// Copies the site editor (Sveltia CMS) from node_modules into public/admin/cms/ before each build,
// so /admin loads it from our own site instead of a third-party CDN. The exact version and its
// checksum are pinned in package.json / package-lock.json; to upgrade, bump @sveltia/cms there.
import { cpSync, mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";

const dist = new URL("../node_modules/@sveltia/cms/dist/", import.meta.url).pathname;
const out = new URL("../public/admin/cms/", import.meta.url).pathname;

rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, "chunks"), { recursive: true });
cpSync(join(dist, "sveltia-cms.js"), join(out, "sveltia-cms.js"));
cpSync(join(dist, "chunks", "react-dom.js"), join(out, "chunks", "react-dom.js"));
console.log("Site editor copied to public/admin/cms/");
