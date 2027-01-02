import { createFileRoute, Link, notFound, redirect } from "@tanstack/react-router";
import { Nav } from "@/components/landing/Nav";
import { Footer } from "@/components/landing/Footer";
import { getPostBySlug, formatDate } from "@/data/blog";
import {
  SITE_URL,
  SITE_NAME,
  absoluteUrl,
  canonicalSlug,
  postUrl,
  getRelatedPosts,
  cleanArticleContent,
  ORGANIZATION,
} from "@/lib/seo";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

function ogImage(coverImage?: string): string {
  const url = absoluteUrl(coverImage);
  return url.includes("images.unsplash.com")
    ? url + (url.includes("?") ? "&" : "?") + "w=1200&h=630&fit=crop"
    : url;
}

export const Route = createFileRoute("/blog/$slug")({
  loader: ({ params }) => {
    // Slug antigo com "agua" no lugar de "aguia": 301 permanente para o slug corrigido.
    const canonical = canonicalSlug(params.slug);
    if (canonical !== params.slug) {
      throw redirect({ to: "/blog/$slug", params: { slug: canonical }, statusCode: 301 });
    }
    const post = getPostBySlug(params.slug);
    if (!post) throw notFound();
    return { post };
  },
  head: ({ loaderData }) => {
    if (!loaderData) return { meta: [{ title: "Artigo não encontrado | O Código Águia" }] };
    const { post } = loaderData;
    const canonicalUrl = postUrl(post.slug);
    const image = ogImage(post.coverImage);
    const published = post.date;
    const modified = post.updatedAt || post.date;
    const organization = ORGANIZATION;
    return {
      meta: [
        { title: `${post.title} | Blog O Código Águia` },
        { name: "description", content: post.excerpt },
        { name: "author", content: SITE_NAME },
        { property: "og:title", content: post.title },
        { property: "og:description", content: post.excerpt },
        { property: "og:type", content: "article" },
        { property: "og:url", content: canonicalUrl },
        { property: "og:site_name", content: SITE_NAME },
        { property: "og:locale", content: "pt_BR" },
        { property: "og:image", content: image },
        { property: "og:image:width", content: "1200" },
        { property: "og:image:height", content: "630" },
        { property: "og:image:alt", content: post.title },
        { property: "article:published_time", content: published },
        { property: "article:modified_time", content: modified },
        ...(post.category ? [{ property: "article:section", content: post.category }] : []),
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: post.title },
        { name: "twitter:description", content: post.excerpt },
        { name: "twitter:image", content: image },
      ],
      links: [{ rel: "canonical", href: canonicalUrl }],
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Article",
            headline: post.title,
            description: post.excerpt,
            image: { "@type": "ImageObject", url: image, width: 1200, height: 630 },
            author: organization,
            publisher: organization,
            datePublished: published,
            dateModified: modified,
            mainEntityOfPage: { "@type": "WebPage", "@id": canonicalUrl },
            url: canonicalUrl,
            inLanguage: "pt-BR",
            articleSection: post.category,
            keywords: (post.tags ?? []).join(", "),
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
              { "@type": "ListItem", position: 3, name: post.title, item: canonicalUrl },
            ],
          }),
        },
      ],
    };
  },
  component: BlogPostPage,
});

function OfferBlock({ category, variant }: { category?: string; variant: "meio" | "final" }) {
  const tema = category ? category.toLowerCase() : "disciplina e execução";
  if (variant === "meio") {
    return (
      <div className="not-prose my-14 rounded-2xl border border-gold/40 bg-card/60 p-8">
        <p className="text-xs uppercase tracking-[0.35em] text-gold">O Código Águia</p>
        <h2 className="mt-3 font-display text-2xl md:text-3xl text-foreground">
          Ler sobre {tema} não muda o seu dia. Aplicar, sim.
        </h2>
        <p className="mt-3 text-muted-foreground">
          Se você sabe o que precisa fazer, mas negocia consigo na hora de executar, o
          problema não é falta de informação. É falta de método para o dia comum. O
          Código Águia organiza isso em 153 páginas, em 12 capítulos sobre mente,
          disciplina e riqueza no digital, com checklist do dia e plano se-então para
          decidir antes do impulso.
        </p>
        <ul className="mt-5 space-y-2 text-sm text-foreground">
          <li>153 páginas, leitura direta e aplicável</li>
          <li>Checklist do dia para executar sem depender de motivação</li>
          <li>Plano se-então para os dias em que a vontade falta</li>
          <li>R$ 29,90, pagamento único no Pix, cartão ou boleto</li>
          <li>Garantia de 7 dias</li>
        </ul>
        <Link
          to="/"
          className="offer-cta mt-6 inline-flex min-h-[52px] items-center justify-center rounded-full bg-gold px-8 py-3.5 text-base font-bold text-background no-underline hover:opacity-90 transition"
          style={{ color: "var(--background)", textDecoration: "none" }}
        >
          Quero o Código Águia por R$ 29,90
        </Link>
      </div>
    );
  }
  return (
    <div className="my-14 rounded-2xl border border-gold/40 bg-card/60 p-8 text-center">
      <p className="text-xs uppercase tracking-[0.35em] text-gold">O Código Águia</p>
      <h2 className="mt-3 font-display text-3xl text-foreground">
        Você já entendeu o tema. Agora precisa de um método para viver isso.
      </h2>
      <p className="mt-3 text-muted-foreground max-w-xl mx-auto">
        Este artigo tratou de {tema}. O Código Águia aprofunda o caminho completo em
        153 páginas e 12 capítulos, mente, disciplina e riqueza no digital, com
        checklist do dia e plano se-então para transformar leitura em execução diária.
        Sem promessa milagrosa: método, ordem e constância.
      </p>
      <p className="mt-4 text-foreground font-semibold">
        R$ 29,90, pagamento único no Pix, cartão ou boleto. Garantia de 7 dias.
      </p>
      <Link
        to="/"
        className="offer-cta mt-6 inline-flex min-h-[52px] items-center justify-center rounded-full bg-gold px-8 py-3.5 text-base font-bold text-background no-underline hover:opacity-90 transition"
          style={{ color: "var(--background)", textDecoration: "none" }}
      >
        Quero o Código Águia por R$ 29,90
      </Link>
      <p className="mt-4 text-xs text-muted-foreground">
        Se não fizer sentido para você, a garantia de 7 dias cobre a decisão.
      </p>
    </div>
  );
}

function BlogPostPage() {
  const { post } = Route.useLoaderData(); const related = getRelatedPosts(post, 4);
  const paragraphs = cleanArticleContent(post.content).split(/\n\s*\n/);
  const splitAt = Math.max(2, Math.floor(paragraphs.length / 3));
  const offerAt = Math.max(splitAt + 1, Math.floor((paragraphs.length * 3) / 5));
  const firstPart = paragraphs.slice(0, splitAt).join("\n\n");
  const middlePart = paragraphs.slice(splitAt, offerAt).join("\n\n");
  const restPart = paragraphs.slice(offerAt).join("\n\n");
  const contextual = related.slice(0, 3);
  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Nav />
      <main className="flex-1 max-w-3xl mx-auto px-5 sm:px-6 pt-32 pb-24 w-full">
        <nav aria-label="breadcrumb" className="text-xs text-muted-foreground mb-8">
          <Link to="/" className="hover:text-gold">Início</Link>
          <span className="mx-2">›</span>
          <Link to="/blog" className="hover:text-gold">Blog</Link>
          {post.category && (
            <>
              <span className="mx-2">›</span>
              <Link to="/blog" search={{ categoria: post.category }} className="hover:text-gold">
                {post.category}
              </Link>
            </>
          )}
        </nav>
        <p className="text-xs uppercase tracking-[0.35em] text-gold">{post.category}</p>
        <h1 className="mt-4 font-display text-4xl md:text-5xl text-foreground leading-tight">
          {post.title}
        </h1>
        <p className="mt-5 text-lg text-muted-foreground">{post.excerpt}</p>
        <div className="mt-6 flex items-center gap-4 text-xs uppercase tracking-[0.25em] text-muted-foreground">
          <span>{SITE_NAME}</span>
          <time dateTime={post.date}>{formatDate(post.date)}</time>
          <span>{post.readingTime} min de leitura</span>
        </div>
        {post.coverImage && (
          <img
            src={post.coverImage}
            alt={post.title}
            width={1200}
            height={630}
            className="mt-10 w-full rounded-xl object-cover max-h-[420px]"
          />
        )}
        <article className="article-body mt-12">
          <ReactMarkdown remarkPlugins={[remarkGfm]}>{firstPart}</ReactMarkdown>
          {contextual.length > 0 && (
            <aside className="not-prose my-14 rounded-xl border border-gold/30 bg-card/40 p-6">
              <p className="text-xs uppercase tracking-[0.3em] text-gold">Continue lendo</p>
              <ul className="mt-4 space-y-3">
                {contextual.map((rel) => (
                  <li key={rel.slug}>
                    <Link
                      to="/blog/$slug"
                      params={{ slug: canonicalSlug(rel.slug) }}
                      className="text-foreground hover:text-gold font-display text-lg"
                    >
                      {rel.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </aside>
          )}
          <ReactMarkdown remarkPlugins={[remarkGfm]}>{middlePart}</ReactMarkdown>
          <OfferBlock category={post.category} variant="meio" />
          <ReactMarkdown remarkPlugins={[remarkGfm]}>{restPart}</ReactMarkdown>
        </article>
        <OfferBlock category={post.category} variant="final" />
        {related.length > 0 && (
          <section className="mt-16" aria-label="Artigos relacionados">
            <h2 className="font-display text-3xl text-foreground">Artigos relacionados</h2>
            <div className="mt-6 grid gap-6 md:grid-cols-2">
              {related.map((rel) => (
                <Link
                  key={rel.slug}
                  to="/blog/$slug"
                  params={{ slug: canonicalSlug(rel.slug) }}
                  className="group rounded-xl border border-border/60 bg-card/40 p-6 transition hover:border-gold/60"
                >
                  {rel.coverImage && (
                    <img
                      src={rel.coverImage}
                      alt={rel.title}
                      loading="lazy"
                      className="w-full rounded-lg object-cover max-h-40 mb-4"
                    />
                  )}
                  <p className="text-[10px] uppercase tracking-[0.25em] text-gold">{rel.category}</p>
                  <h3 className="mt-3 font-display text-xl text-foreground group-hover:text-gold transition-colors">
                    {rel.title}
                  </h3>
                  <p className="mt-2 text-sm text-muted-foreground">{rel.excerpt}</p>
                  <p className="mt-4 text-xs text-muted-foreground">{formatDate(rel.date)}</p>
                </Link>
              ))}
            </div>
          </section>
        )}
        <div className="mt-12">
          <Link to="/blog" className="text-sm text-gold hover:underline">
            ← Voltar para o blog
          </Link>
        </div>
      </main>
      <Footer />
    </div>
  );
}
