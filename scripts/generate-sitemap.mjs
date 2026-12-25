/**
 * Generates public/sitemap.xml from src/data/blog.ts
 * Run manually: node scripts/generate-sitemap.mjs
 * Also triggered automatically by GitHub Actions on every push that changes blog.ts
 *
 * SEO: host canônico sem www, slugs canônicos (agua -> aguia) e lastmod real
 * por post; home e blog usam a data do artigo mais recente, nunca a data do dia.
 * Slugs redirecionados para um pilar (REDIRECTED_SLUGS em src/lib/seo.ts)
 * ficam fora, igual à rota dinâmica src/routes/sitemap[.]xml.ts: se este
 * arquivo estático voltar a sombrear a rota, o conteúdo é o mesmo.
 */
import { readFileSync, writeFileSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const BASE_URL = "https://ocodigoaguia.com.br";

const blogSrc = readFileSync(resolve(__dirname, "../src/data/blog.ts"), "utf-8");
const seoSrc = readFileSync(resolve(__dirname, "../src/lib/seo.ts"), "utf-8");

// Mesma fonte da rota dinâmica: REDIRECTED_SLUGS e LEGACY_SLUG_REDIRECTS
// de src/lib/seo.ts, sem duplicar a lista aqui.
function parseRedirectedSlugs(src) {
  const block = src.match(/REDIRECTED_SLUGS\s*=\s*new Set\(\[([\s\S]*?)\]\)/);
  if (!block) throw new Error("REDIRECTED_SLUGS não encontrado em src/lib/seo.ts");
  return new Set([...block[1].matchAll(/["']([^"']+)["']/g)].map((m) => m[1]));
}

function parseLegacyRedirects(src) {
  const block = src.match(/LEGACY_SLUG_REDIRECTS[^=]*=\s*\{([\s\S]*?)\n\};/);
  if (!block) throw new Error("LEGACY_SLUG_REDIRECTS não encontrado em src/lib/seo.ts");
  const map = {};
  for (const m of block[1].matchAll(/["']([^"']+)["']\s*:\s*\n?\s*["']([^"']+)["']/g)) {
    map[m[1]] = m[2];
  }
  return map;
}

const REDIRECTED_SLUGS = parseRedirectedSlugs(seoSrc);
const LEGACY_SLUG_REDIRECTS = parseLegacyRedirects(seoSrc);

function canonicalSlug(slug) {
  return LEGACY_SLUG_REDIRECTS[slug] ?? slug.replace(/agua/g, "aguia");
}

const slugMatches = [...blogSrc.matchAll(/slug:\s*["']([^"']+)["']/g)];
const dateMatches = [...blogSrc.matchAll(/date:\s*["'](\d{4}-\d{2}-\d{2})["']/g)];

if (slugMatches.length !== dateMatches.length) {
  console.warn(
    `Warning: found ${slugMatches.length} slugs but ${dateMatches.length} dates — pairing by index`,
  );
}

const seen = new Set();
const posts = slugMatches
  .map((m, i) => ({ rawSlug: m[1], date: dateMatches[i] ? dateMatches[i][1] : undefined }))
  .filter((post) => !REDIRECTED_SLUGS.has(post.rawSlug))
  .map((post) => ({ slug: canonicalSlug(post.rawSlug), date: post.date }))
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
