import { createFileRoute } from "@tanstack/react-router";
import { blogPosts } from "@/data/blog";
import { SITE_URL, canonicalSlug, isIndexablePost } from "@/lib/seo";

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function lastmodOf(date?: string): string | undefined {
  if (!date) return undefined;
  const day = date.slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : undefined;
}

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        const seen = new Set<string>();
        const postPages = blogPosts
          .filter(isIndexablePost)
          .map((post) => ({
            url: "/blog/" + canonicalSlug(post.slug),
            priority: "0.8",
            changefreq: "monthly",
            lastmod: lastmodOf(post.updatedAt || post.date),
          }))
          .filter((page) => {
            if (seen.has(page.url)) return false;
            seen.add(page.url);
            return true;
          })
          .sort((a, b) => (b.lastmod || "").localeCompare(a.lastmod || ""));
        // lastmod real da home e do blog: data do artigo mais recente, nunca a data do dia.
        const latestPostDate = postPages[0]?.lastmod;
        const staticPages = [
          { url: "/", priority: "1.0", changefreq: "weekly", lastmod: latestPostDate },
          { url: "/blog", priority: "0.9", changefreq: "daily", lastmod: latestPostDate },
        ];
        const urlEntries = [...staticPages, ...postPages]
          .map((page) => {
            const lastmodTag = page.lastmod ? `\n    <lastmod>${page.lastmod}</lastmod>` : "";
            return `  <url>\n    <loc>${escapeXml(SITE_URL + page.url)}</loc>${lastmodTag}\n    <changefreq>${page.changefreq}</changefreq>\n    <priority>${page.priority}</priority>\n  </url>`;
          })
          .join("\n");
        const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urlEntries}\n</urlset>\n`;
        return new Response(xml, {
          headers: {
            "Content-Type": "application/xml; charset=utf-8",
            "Cache-Control": "public, max-age=3600",
          },
        });
      },
    },
  },
});
