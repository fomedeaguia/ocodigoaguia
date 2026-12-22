import { createFileRoute, Link } from "@tanstack/react-router";
import { CodigoAguiaLanding } from "@/components/landing/CodigoAguiaLanding";
import { formatDate } from "@/data/blog";
import { SITE_URL, SITE_NAME, DEFAULT_OG_IMAGE, canonicalSlug, getLatestPosts } from "@/lib/seo";

const HOME_URL = SITE_URL + "/";
const TITLE = "O Código Águia: mente, disciplina e construção no digital";
const DESCRIPTION =
  "Você acorda decidido. Às 9h, já negociou consigo três vezes. O Código Águia é o caminho em 3 partes para sair do piloto automático: mente, disciplina e construção no digital. R$29,90, garantia de 7 dias.";

export const Route = createFileRoute("/")({
  component: HomePage,
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "O Código Águia: mente, disciplina e construção no digital" },
      {
        property: "og:description",
        content: "12 capítulos em 3 partes, mente, disciplina e riqueza no digital, checklist do dia e plano se, então. Sem promessa de renda rápida.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: HOME_URL },
      { property: "og:site_name", content: SITE_NAME },
      { property: "og:locale", content: "pt_BR" },
      { property: "og:image", content: DEFAULT_OG_IMAGE },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: TITLE },
      { name: "twitter:description", content: DESCRIPTION },
      { name: "twitter:image", content: DEFAULT_OG_IMAGE },
    ],
    links: [{ rel: "canonical", href: HOME_URL }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "WebSite",
          name: SITE_NAME,
          url: HOME_URL,
          inLanguage: "pt-BR",
          publisher: { "@type": "Organization", name: SITE_NAME, url: HOME_URL },
        }),
      },
    ],
  }),
});

function HomePage() {
  const latest = getLatestPosts(3);
  return (
    <>
      <CodigoAguiaLanding />
      <section aria-label="Artigos recentes do blog" className="bg-background px-6 py-20">
        <div className="mx-auto max-w-5xl">
          <p className="text-xs uppercase tracking-[0.35em] text-gold">Blog</p>
          <h2 className="mt-4 font-display text-3xl md:text-4xl text-foreground">
            Artigos recentes para voar alto
          </h2>
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {latest.map((post) => (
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
                    className="mb-4 max-h-40 w-full rounded-lg object-cover"
                  />
                )}
                <p className="text-[10px] uppercase tracking-[0.25em] text-gold">{post.category}</p>
                <h3 className="mt-3 font-display text-xl text-foreground group-hover:text-gold transition-colors">
                  {post.title}
                </h3>
                <p className="mt-2 text-sm text-muted-foreground">{post.excerpt}</p>
                <p className="mt-4 text-xs text-muted-foreground">{formatDate(post.date)}</p>
              </Link>
            ))}
          </div>
          <Link to="/blog" className="mt-10 inline-block text-sm text-gold hover:underline">
            Ver todos os artigos do blog →
          </Link>
        </div>
      </section>
    </>
  );
}
