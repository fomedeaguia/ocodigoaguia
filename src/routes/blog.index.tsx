import { createFileRoute, Link } from "@tanstack/react-router";
import { Nav } from "@/components/landing/Nav";
import { Footer } from "@/components/landing/Footer";
import { blogPosts, formatDate } from "@/data/blog";
import { SITE_URL, SITE_NAME, DEFAULT_OG_IMAGE, canonicalSlug, blogCategories, isIndexablePost } from "@/lib/seo";

const PAGE_SIZE = 24;

type BlogSearch = { pagina?: number; categoria?: string };

function blogCanonical(search: BlogSearch): string {
  const params = new URLSearchParams();
  if (search.categoria) params.set("categoria", search.categoria);
  if (search.pagina && search.pagina > 1) params.set("pagina", String(search.pagina));
  const query = params.toString();
  return SITE_URL + "/blog" + (query ? "?" + query : "");
}

export const Route = createFileRoute("/blog/")({
  validateSearch: (search: Record<string, unknown>): BlogSearch => ({
    pagina: Number(search.pagina) > 1 ? Math.floor(Number(search.pagina)) : undefined,
    categoria: typeof search.categoria === "string" && search.categoria ? search.categoria : undefined,
  }),
  head: ({ match }) => {
    const search = (match.search ?? {}) as BlogSearch;
    const canonicalUrl = blogCanonical(search);
    const title = search.categoria
      ? `${search.categoria} — Blog O Código Águia`
      : "Blog — O Código Águia | Mentalidade, Disciplina e Riqueza";
    const description =
      "Artigos sobre mentalidade de águia, disciplina, rotina de alta performance e riqueza na era digital.";
    return {
      meta: [
        { title },
        ...(search.categoria
          ? [{ name: "robots", content: "noindex, follow" }]
          : []),
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { property: "og:url", content: canonicalUrl },
        { property: "og:site_name", content: SITE_NAME },
        { property: "og:locale", content: "pt_BR" },
        { property: "og:image", content: DEFAULT_OG_IMAGE },
        { property: "og:image:width", content: "1200" },
        { property: "og:image:height", content: "630" },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: title },
        { name: "twitter:description", content: description },
        { name: "twitter:image", content: DEFAULT_OG_IMAGE },
      ],
      links: [{ rel: "canonical", href: canonicalUrl }],
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "CollectionPage",
            name: title,
            description,
            url: canonicalUrl,
            inLanguage: "pt-BR",
            isPartOf: { "@type": "WebSite", name: SITE_NAME, url: SITE_URL + "/" },
          }),
        },
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "Início", item: SITE_URL + "/" },
              { "@type": "ListItem", position: 2, name: "Blog", item: SITE_URL + "/blog" },
            ],
          }),
        },
      ],
    };
  },
  component: BlogIndex,
});

function BlogIndex() {
  const { pagina, categoria } = Route.useSearch();
  const sorted = blogPosts.filter(isIndexablePost).sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  const filtered = categoria ? sorted.filter((p) => p.category === categoria) : sorted;
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const page = Math.min(pagina ?? 1, totalPages);
  const posts = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const pageNumbers = Array.from({ length: totalPages }, (_, i) => i + 1).filter(
    (n) => n === 1 || n === totalPages || Math.abs(n - page) <= 2,
  );
  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Nav />
      <main className="flex-1 max-w-5xl mx-auto px-6 pt-32 pb-24 w-full">
        <p className="text-xs uppercase tracking-[0.35em] text-gold">Blog</p>
        <h1 className="mt-4 font-display text-4xl md:text-5xl text-foreground">
          {categoria ?? "Conteúdo para quem decidiu voar alto"}
        </h1>
        <p className="mt-4 max-w-2xl text-muted-foreground">
          Mentalidade, disciplina, estratégia e execução — artigos práticos para transformar visão em
          resultado.
        </p>
        {!categoria && page === 1 && (
          <nav aria-label="Artigos pilares" className="mt-8 flex flex-wrap gap-2">
            {[
              ["Mentalidade de Águia", "mentalidade-de-aguia"],
              ["Disciplina supera motivação", "disciplina-supera-motivacao"],
              ["Rotina de alta performance", "rotina-de-alta-performance"],
              ["Águia e o dinheiro", "aguia-e-o-dinheiro"],
            ].map(([label, slug]) => (
              <Link
                key={slug}
                to="/blog/$slug"
                params={{ slug }}
                className="rounded-full border border-gold/50 px-4 py-1.5 text-xs uppercase tracking-[0.2em] text-gold transition hover:border-gold"
              >
                {label}
              </Link>
            ))}
          </nav>
        )}
        <nav aria-label="Categorias do blog" className="mt-8 flex flex-wrap gap-2">
          <Link
            to="/blog"
            search={{}}
            className={`rounded-full border px-4 py-1.5 text-xs uppercase tracking-[0.2em] transition ${
              !categoria ? "border-gold text-gold" : "border-border/60 text-muted-foreground hover:border-gold/60"
            }`}
          >
            Todos
          </Link>
          {blogCategories.map((cat) => (
            <Link
              key={cat}
              to="/blog"
              search={{ categoria: cat }}
              className={`rounded-full border px-4 py-1.5 text-xs uppercase tracking-[0.2em] transition ${
                categoria === cat
                  ? "border-gold text-gold"
                  : "border-border/60 text-muted-foreground hover:border-gold/60"
              }`}
            >
              {cat}
            </Link>
          ))}
        </nav>
        <div className="mt-14 grid gap-6 md:grid-cols-2">
          {posts.map((post) => (
            <Link
              key={post.slug}
              to="/blog/$slug"
              params={{ slug: canonicalSlug(post.slug) }}
              className="group rounded-xl border border-border/60 bg-card/40 p-6 transition hover:border-gold/60"
            >
              {post.coverImage && (
                <img
                  src={post.coverImage}
                  alt={post.title}
                  loading="lazy"
                  className="w-full rounded-lg object-cover max-h-40 mb-4"
                />
              )}
              <div className="flex items-center gap-3 text-[10px] uppercase tracking-[0.25em] text-gold">
                <span>{post.category}</span>
                <span className="text-muted-foreground">{post.readingTime} min</span>
              </div>
              <h2 className="mt-4 font-display text-2xl text-foreground group-hover:text-gold transition-colors">
                {post.title}
              </h2>
              <p className="mt-3 text-sm text-muted-foreground">{post.excerpt}</p>
              <p className="mt-5 text-xs text-muted-foreground">{formatDate(post.date)}</p>
            </Link>
          ))}
        </div>
        {posts.length === 0 && (
          <p className="mt-14 text-muted-foreground">Nenhum artigo nesta categoria ainda.</p>
        )}
        {totalPages > 1 && (
          <nav aria-label="Paginação do blog" className="mt-14 flex flex-wrap items-center gap-2">
            {page > 1 && (
              <Link
                to="/blog"
                search={{ categoria, pagina: page - 1 > 1 ? page - 1 : undefined }}
                className="rounded-full border border-border/60 px-4 py-2 text-sm text-muted-foreground hover:border-gold/60 hover:text-gold"
              >
                ← Anterior
              </Link>
            )}
            {pageNumbers.map((n, i) => (
              <span key={n} className="flex items-center gap-2">
                {i > 0 && pageNumbers[i - 1] < n - 1 && <span className="text-muted-foreground">…</span>}
                <Link
                  to="/blog"
                  search={{ categoria, pagina: n > 1 ? n : undefined }}
                  aria-current={n === page ? "page" : undefined}
                  className={`rounded-full border px-4 py-2 text-sm transition ${
                    n === page
                      ? "border-gold text-gold"
                      : "border-border/60 text-muted-foreground hover:border-gold/60 hover:text-gold"
                  }`}
                >
                  {n}
                </Link>
              </span>
            ))}
            {page < totalPages && (
              <Link
                to="/blog"
                search={{ categoria, pagina: page + 1 }}
                className="rounded-full border border-border/60 px-4 py-2 text-sm text-muted-foreground hover:border-gold/60 hover:text-gold"
              >
                Próxima →
              </Link>
            )}
          </nav>
        )}
      </main>
      <Footer />
    </div>
  );
}
