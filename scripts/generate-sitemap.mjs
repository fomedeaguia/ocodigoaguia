/**
 * Generates public/sitemap.xml from src/data/blog.ts
 * Run manually: node scripts/generate-sitemap.mjs
 * Also triggered automatically by GitHub Actions on every push that changes blog.ts
 *
 * SEO: host canônico sem www, slugs canônicos (agua -> aguia) e lastmod real
 * por post; home e blog usam a data do artigo mais recente, nunca a data do dia.
 */
import { readFileSync, writeFileSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const BASE_URL = "https://ocodigoaguia.com.br";

const blogSrc = readFileSync(resolve(__dirname, "../src/data/blog.ts"), "utf-8");

const slugMatches = [...blogSrc.matchAll(/slug:\s*["']([^"']+)["']/g)];
const dateMatches = [...blogSrc.matchAll(/date:\s*["'](\d{4}-\d{2}-\d{2})["']/g)];

if (slugMatches.length !== dateMatches.length) {
  console.warn(
    `Warning: found ${slugMatches.length} slugs but ${dateMatches.length} dates — pairing by index`,
  );
}

const seen = new Set();
const posts = slugMatches
  .map((m, i) => ({
    slug: m[1].replace(/agua/g, "aguia"),
    date: dateMatches[i] ? dateMatches[i][1] : undefined,
  }))
  .filter((post) => {
    if (seen.has(post.slug)) return false;
    seen.add(post.slug);
    return true;
  })
  .sort((a, b) => (b.date || "").localeCompare(a.date || ""));

const latestPostDate = posts[0]?.date;

function urlEntry(loc, lastmod, changefreq, priority) {
  const lastmodTag = lastmod ? `\n    <lastmod>${lastmod}</lastmod>` : "";
  return `  <url>\n    <loc>${loc}</loc>${lastmodTag}\n    <changefreq>${changefreq}</changefreq>\n    <priority>${priority}</priority>\n  </url>`;
}

const entries = [
  urlEntry(`${BASE_URL}/`, latestPostDate, "weekly", "1.0"),
  urlEntry(`${BASE_URL}/blog`, latestPostDate, "daily", "0.9"),
  ...posts.map((post) => urlEntry(`${BASE_URL}/blog/${post.slug}`, post.date, "monthly", "0.8")),
];

const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join("\n")}\n</urlset>\n`;

const outPath = resolve(__dirname, "../public/sitemap.xml");
writeFileSync(outPath, xml, "utf-8");
console.log(`Sitemap written: ${outPath} (${entries.length} URLs)`);
