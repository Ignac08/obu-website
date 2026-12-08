import type { APIRoute } from "astro";
import { NOINDEX } from "../lib/site";

// NOINDEX=true (netlify.toml) tells search engines to stay out; false = live on obedienceunleashed.com.
export const GET: APIRoute = () =>
  new Response(
    NOINDEX
      ? "User-agent: *\nDisallow: /\n"
      : "User-agent: *\nDisallow: /admin/\nDisallow: /thank-you/\n\nSitemap: https://obedienceunleashed.com/sitemap-index.xml\n",
    { headers: { "Content-Type": "text/plain" } },
  );
