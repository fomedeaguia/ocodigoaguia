import { blogPosts, type BlogPost } from "@/data/blog";

// Host canônico sem www: todas as URLs absolutas de SEO partem daqui.
export const SITE_URL = "https://ocodigoaguia.com.br";
export const SITE_NAME = "O Código Águia";
export const DEFAULT_OG_IMAGE =
  "https://images.unsplash.com/photo-1611689342806-0863700ce1e4?auto=format&fit=crop&w=1200&h=630&q=80";

export function absoluteUrl(pathOrUrl?: string | null): string {
  if (!pathOrUrl) return DEFAULT_OG_IMAGE;
  if (/^https?:\/\//.test(pathOrUrl)) return pathOrUrl;
  return SITE_URL + (pathOrUrl.startsWith("/") ? pathOrUrl : "/" + pathOrUrl);
}

// Slugs antigos com "agua" no lugar de "aguia": a rota do artigo responde 301 para o slug corrigido.
export const LEGACY_SLUG_REDIRECTS: Record<string, string> = {
  "a-mentalidade-de-agua-atencao-como-chave-da-prosperidade":
    "a-mentalidade-de-aguia-atencao-como-chave-da-prosperidade",
  "o-poder-da-agua-como-proteger-sua-atencao": "o-poder-da-aguia-como-proteger-sua-atencao",
  "a-agua-que-nunca-bate-pela-praia": "a-aguia-que-nunca-bate-pela-praia",
  "mentalidade-de-agua-prosperidade-na-adversidade":
    "mentalidade-de-aguia-prosperidade-na-adversidade",
  "a-agua-e-o-silencio-das-dificuldades": "a-aguia-e-o-silencio-das-dificuldades",
  "a-agua-da-vida-liberdade-com-direcao": "a-aguia-da-vida-liberdade-com-direcao",
  "a-mentalidade-de-agua-o-poder-do-silencio-na-busca-do-foco":
    "a-mentalidade-de-aguia-o-poder-do-silencio-na-busca-do-foco",
  "visao-de-longo-prazo-a-protecao-da-mente-na-mentalidade-de-agua":
    "visao-de-longo-prazo-a-protecao-da-mente-na-mentalidade-de-aguia",
};

export function canonicalSlug(slug: string): string {
  return LEGACY_SLUG_REDIRECTS[slug] ?? slug.replace(/agua/g, "aguia");
}

export function postUrl(slug: string): string {
  return SITE_URL + "/blog/" + canonicalSlug(slug);
}

const STOPWORDS = new Set([
  "para", "como", "que", "uma", "com", "sem", "dos", "das", "por", "pelo", "pela", "mais",
  "sobre", "entre", "quando", "onde", "seu", "sua", "seus", "suas", "não", "nao", "você",
  "voce", "isso", "esse", "essa", "este", "esta", "de", "da", "do", "em", "no", "na", "ao",
  "os", "as", "um", "e", "o", "a",
]);

function titleWords(title: string): Set<string> {
  return new Set(
    title
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length > 3 && !STOPWORDS.has(w)),
  );
}

// Posts relacionados por categoria, tags e palavras do título: 3 a 5 links internos por artigo.
export function getRelatedPosts(post: BlogPost, limit = 4): BlogPost[] {
  const words = titleWords(post.title);
  const tags = new Set((post.tags ?? []).map((t) => t.toLowerCase()));
  const scored = blogPosts
    .filter((p) => p.slug !== post.slug)
    .map((p) => {
      let score = 0;
      if (p.category && post.category && p.category === post.category) score += 3;
      for (const t of p.tags ?? []) if (tags.has(t.toLowerCase())) score += 2;
      for (const w of titleWords(p.title)) if (words.has(w)) score += 1;
      return { p, score };
    })
    .sort((a, b) => b.score - a.score || (b.p.date || "").localeCompare(a.p.date || ""));
  const related = scored
    .filter((s) => s.score > 0)
    .slice(0, limit)
    .map((s) => s.p);
  if (related.length < 3) {
    for (const s of scored) {
      if (related.length >= Math.min(limit, 3)) break;
      if (!related.includes(s.p)) related.push(s.p);
    }
  }
  return related.slice(0, limit);
}

export function getLatestPosts(limit = 3): BlogPost[] {
  return [...blogPosts]
    .sort((a, b) => (b.date || "").localeCompare(a.date || ""))
    .slice(0, limit);
}

export const blogCategories: string[] = Array.from(
  new Set(blogPosts.map((p) => p.category).filter((c): c is string => Boolean(c))),
).sort((a, b) => a.localeCompare(b, "pt-BR"));
