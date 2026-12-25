import { createFileRoute } from "@tanstack/react-router";
import { blogPosts } from "@/data/blog";
import { canonicalSlug, isIndexablePost, SITE_NAME, SITE_URL } from "@/lib/seo";

// Feed RSS 2.0 dinâmico do blog, no mesmo padrão da rota do sitemap:
// gerado a partir de src/data/blog.ts a cada requisição, então um post
// novo entra no feed automaticamente após o deploy, sem arquivo estático.
// Pensado para a publicação automática de Pins no Pinterest: cada item
// traz título, descrição curta, link canônico absoluto (sem www), data
// RFC 822 e imagem grande vertical (1000x1500, proporção 2:3) em
// media:content, media:thumbnail, enclosure e no content:encoded.
// Capas que não respondem (ex.: foto removida do Unsplash) são trocadas
// pela imagem reserva, para o Pinterest não descartar o item.

const FEED_URL = `${SITE_URL}/rss.xml`;
const BLOG_URL = `${SITE_URL}/blog`;
const MAX_ITEMS = 30;
const FALLBACK_IMAGE =
  "https://images.unsplash.com/photo-1499750310107-5fef28a66643";
const FALLBACK_URL = `${FALLBACK_IMAGE}?auto=format&fit=crop&w=1000&h=1500&q=80`;

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function shortDescription(value: string): string {
  const text = value.replace(/\s+/g, " ").trim();
  return text.length > 280 ? `${text.slice(0, 277).trimEnd()}...` : text;
}

// Imagem grande adequada para o Pinterest: nas capas do Unsplash pede
// 1000x1500 (2:3) via parâmetros da CDN; caminhos relativos viram URL
// absoluta no domínio canônico.
function pinterestImage(coverImage?: string): string {
  const source = coverImage?.trim() ? coverImage.trim() : FALLBACK_IMAGE;
  try {
    const url = new URL(source, `${SITE_URL}/`);
    if (url.hostname === "images.unsplash.com") {
      url.searchParams.set("auto", "format");
      url.searchParams.set("fit", "crop");
      url.searchParams.set("w", "1000");
      url.searchParams.set("h", "1500");
      url.searchParams.set("q", "80");
    }
    return url.toString();
  } catch {
    return FALLBACK_URL;
  }
}

async function resolveImage(coverImage?: string): Promise<string> {
  const image = pinterestImage(coverImage);
  if (image === FALLBACK_URL) return image;
  try {
    const response = await fetch(image, { method: "HEAD" });
    return response.ok ? image : FALLBACK_URL;
  } catch {
    return FALLBACK_URL;
  }
}

function imageMimeType(url: string): string {
  const path = url.split("?")[0].toLowerCase();
  if (path.endsWith(".png")) return "image/png";
  if (path.endsWith(".webp")) return "image/webp";
  if (path.endsWith(".gif")) return "image/gif";
  return "image/jpeg";
}

function pubDate(date: string): string {
  const parsed = new Date(`${date}T12:00:00Z`);
  return Number.isNaN(parsed.getTime())
    ? new Date().toUTCString()
    : parsed.toUTCString();
}

export const Route = createFileRoute("/rss.xml")({
  server: {
    handlers: {
      GET: async () => {
        const seen = new Set<string>();
        const posts = blogPosts.filter(isIndexablePost)
          .sort((a, b) => b.date.localeCompare(a.date))
          .filter((post) => {
            const slug = canonicalSlug(post.slug);
            if (seen.has(slug)) return false;
            seen.add(slug);
            return true;
          })
          .slice(0, MAX_ITEMS);
        const images = await Promise.all(
          posts.map((post) => resolveImage(post.coverImage)),
        );
        const lastBuildDate = posts[0]
          ? pubDate(posts[0].date)
          : new Date().toUTCString();

        const items = posts
          .map((post, index) => {
            const link = `${SITE_URL}/blog/${canonicalSlug(post.slug)}`;
            const description = shortDescription(post.excerpt);
            const image = images[index];
            const categories = [post.category, ...(post.tags ?? [])]
              .filter(Boolean)
              .map((category) => `      <category>${escapeXml(category)}</category>`)
              .join("\n");
            const content =
              `<p><a href="${escapeXml(link)}">` +
              `<img src="${escapeXml(image)}" alt="${escapeXml(post.title)}" width="1000" height="1500" />` +
              `</a></p><p>${escapeXml(description)}</p>`;
            return [
              "    <item>",
              `      <title>${escapeXml(post.title)}</title>`,
              `      <link>${escapeXml(link)}</link>`,
              `      <guid isPermaLink="true">${escapeXml(link)}</guid>`,
              `      <pubDate>${pubDate(post.date)}</pubDate>`,
              `      <description>${escapeXml(description)}</description>`,
              categories,
              `      <media:content url="${escapeXml(image)}" medium="image" type="${imageMimeType(image)}" width="1000" height="1500" />`,
              `      <media:thumbnail url="${escapeXml(image)}" width="1000" height="1500" />`,
              `      <enclosure url="${escapeXml(image)}" type="${imageMimeType(image)}" length="0" />`,
              `      <content:encoded><![CDATA[${content}]]></content:encoded>`,
              "    </item>",
            ]
              .filter(Boolean)
              .join("\n");
          })
          .join("\n");

        const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:media="http://search.yahoo.com/mrss/">
  <channel>
    <title>${escapeXml(SITE_NAME)} — Blog</title>
    <link>${BLOG_URL}</link>
    <description>Mentalidade, disciplina e riqueza na era digital: artigos recentes do blog ${escapeXml(SITE_NAME)}.</description>
    <language>pt-BR</language>
    <atom:link href="${FEED_URL}" rel="self" type="application/rss+xml" />
    <lastBuildDate>${lastBuildDate}</lastBuildDate>
    <image>
      <url>${SITE_URL}/og-image.jpg</url>
      <title>${escapeXml(SITE_NAME)} — Blog</title>
      <link>${BLOG_URL}</link>
    </image>
${items}
  </channel>
</rss>
`;

        return new Response(xml, {
          headers: {
            "content-type": "application/rss+xml; charset=utf-8",
            "cache-control": "public, max-age=3600, s-maxage=3600",
          },
        });
      },
    },
  },
});
