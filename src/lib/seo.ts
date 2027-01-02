import { blogPosts, type BlogPost } from "@/data/blog";

// Host canônico sem www: todas as URLs absolutas de SEO partem daqui.
export const SITE_URL = "https://ocodigoaguia.com.br";
export const SITE_NAME = "O Código Águia";
// OG padrão no próprio domínio (rota /og-image.jpg, 1200x630, fallback
// SVG 200): nunca 404 por foto externa removida.
export const DEFAULT_OG_IMAGE = SITE_URL + "/og-image.jpg";
// Perfis oficiais da marca: sameAs liga o site as propriedades proprias
// (backlink legitimo de identidade, sem rede de links).
export const SOCIAL_PROFILES = [
  "https://www.instagram.com/fomedeaguia/",
  "https://www.tiktok.com/@fomedeaguia",
  "https://x.com/fomedeaguia",
  "https://fomedeaguia.substack.com/",
  "https://github.com/fomedeaguia",
];
export const ORGANIZATION = {
  "@type": "Organization",
  name: SITE_NAME,
  url: SITE_URL + "/",
  logo: DEFAULT_OG_IMAGE,
  sameAs: SOCIAL_PROFILES,
};

export function absoluteUrl(pathOrUrl?: string | null): string {
  if (!pathOrUrl) return DEFAULT_OG_IMAGE;
  if (/^https?:\/\//.test(pathOrUrl)) return pathOrUrl;
  return SITE_URL + (pathOrUrl.startsWith("/") ? pathOrUrl : "/" + pathOrUrl);
}

// Slugs antigos renomeados e com "agua" no lugar de "aguia": a rota do artigo responde 301 para o slug corrigido.
export const LEGACY_SLUG_REDIRECTS: Record<string, string> = {
  "a-mentalidade-de-agua-atencao-como-chave-da-prosperidade":
    "a-mentalidade-de-aguia-atencao-como-chave-da-prosperidade",
  "discipline-the-foundation-of-the-eagle-mindset":
    "disciplina-a-base-da-transformacao-que-eleva-sua-visao",
  "a-liberdade-da-aguia-como-soltar-o-peso-do-passado":
    "visao-de-longo-prazo-a-liberdade-da-aguia",
  "o-poder-da-agua-como-proteger-sua-atencao": "foco-e-protecao-da-atencao-a-licao-da-aguia-na-adversidade",
  "a-agua-que-nunca-bate-pela-praia": "a-aguia-que-nunca-bate-pela-praia",
  "mentalidade-de-agua-prosperidade-na-adversidade":
    "mentalidade-de-aguia-prosperidade-na-adversidade",
  "a-agua-e-o-silencio-das-dificuldades": "a-aguia-e-o-silencio-das-dificuldades",
  "a-agua-da-vida-liberdade-com-direcao": "a-aguia-da-vida-liberdade-com-direcao",
  "a-mentalidade-de-agua-o-poder-do-silencio-na-busca-do-foco":
    "a-mentalidade-de-aguia-o-poder-do-silencio-na-busca-do-foco",
  "visao-de-longo-prazo-a-protecao-da-mente-na-mentalidade-de-agua":
    "visao-de-longo-prazo-a-liberdade-da-aguia",
  // Artigo em inglês num blog pt-BR, mesma intenção do pilar de disciplina:
  // 301 para o pilar e fora de sitemap, RSS e listagens (mapa em
  // docs/seo-mapa-clusters-2026-12-25.md).
  "discipline-the-foundation-of-true-transformation": "disciplina-supera-motivacao",
  // Fusão de artigos gêmeos em 02/jan/2027: página fraca responde 301 para
  // o pilar da mesma intenção e sai de sitemap, RSS e listagens.
  "a-atencao-e-o-recurso-mais-valioso-da-sua-vida": "atencao-o-recurso-mais-valioso-da-vida",
  "atencao-o-recurso-mais-valioso-forjado-pela-adversidade":
    "atencao-o-recurso-mais-valioso-da-vida",
  "o-voo-sem-plateia-por-que-a-aguia-nao-pede-permissao-para-subir":
    "o-voo-solitario-por-que-a-aguia-nao-pede-permissao-para-subir",
  "o-poder-do-silencio-e-o-afastamento-do-ruido":
    "a-aguia-e-o-silencio-quando-o-ruido-cesa",
  // Segunda leva de fusão de gêmeos em 02/jan/2027: mesma intenção de
  // busca, página fraca responde 301 para o pilar e sai de sitemap, RSS
  // e listagens.
  "aguia-e-identidade-tornar-se-capaz-de-sustentar-uma-nova-realidade": "a-identidade-da-aguia-capacidade-de-sustentar-uma-nova-realidade",
  "sustentar-uma-nova-realidade-a-coragem-da-aguia-no-momento-decisivo": "a-identidade-da-aguia-capacidade-de-sustentar-uma-nova-realidade",
  "sustentar-uma-nova-realidade-a-jornada-da-aguia": "a-identidade-da-aguia-capacidade-de-sustentar-uma-nova-realidade",
  "a-aguia-e-o-tempo-como-sustentar-uma-nova-realidade": "a-identidade-da-aguia-capacidade-de-sustentar-uma-nova-realidade",
  "o-ambiente-escolhe-suas-decisoes-antes-de-voce": "o-ambiente-molda-suas-decisoes-antes-de-voce-perceber",
  "a-aguia-e-a-adversidade-como-o-ambiente-molda-suas-decisoes-sem-voce-perceber": "o-ambiente-molda-suas-decisoes-antes-de-voce-perceber",
  "como-o-ambiente-e-as-pessoas-moldam-nossas-decisoes": "o-ambiente-molda-suas-decisoes-antes-de-voce-perceber",
  "mentalities-de-aguia-ambientes-e-pessoas-que-moldam-decisoes": "o-ambiente-molda-suas-decisoes-antes-de-voce-perceber",
  "ambiente-pessoas-e-decisoes-a-visao-da-aguia": "o-ambiente-molda-suas-decisoes-antes-de-voce-perceber",
  "como-o-ambiente-e-as-pessoas-moldam-suas-escolhas-a-visao-da-aguia": "o-ambiente-molda-suas-decisoes-antes-de-voce-perceber",
  "a-arquitetura-invisivel-como-o-ambiente-esculpe-suas-decisoes": "o-ambiente-molda-suas-decisoes-antes-de-voce-perceber",
  "o-ninho-invisivel-como-o-ambiente-esculpe-a-disciplina-da-aguia": "o-ambiente-molda-suas-decisoes-antes-de-voce-perceber",
  "o-simbolo-da-aguia-como-o-ambiente-molda-a-nossa-mentalidade": "o-ambiente-molda-suas-decisoes-antes-de-voce-perceber",
  "coragem-para-agir-como-o-ambiente-molda-a-mentalidade-da-aguia": "o-ambiente-molda-suas-decisoes-antes-de-voce-perceber",
  "silencio-e-asa-a-coragem-de-agir-apesar-do-medo": "coragem-para-agir-apesar-do-medo-a-licao-da-aguia",
  "o-silencio-da-aguia-coragem-para-agir-apesar-do-medo": "coragem-para-agir-apesar-do-medo-a-licao-da-aguia",
  "a-tempestade-que-ensina-a-voar-tempo-e-visao-de-futuro": "a-tempestade-que-ensina-a-voar",
  "visao-de-longo-prazo-a-protecao-da-mente-na-mentalidade-de-aguia": "visao-de-longo-prazo-a-liberdade-da-aguia",
  "a-visao-de-longo-prazo-da-aguia-atencao-como-recurso-supremo": "visao-de-longo-prazo-a-liberdade-da-aguia",
  "foco-e-protecao-da-atencao-o-renascimento-da-mentalidade-de-aguia": "foco-e-protecao-da-atencao-a-licao-da-aguia-na-adversidade",
  "a-mente-da-aguia-foco-protecao-da-atencao-e-renovacao-na-adversidade": "foco-e-protecao-da-atencao-a-licao-da-aguia-na-adversidade",
  "a-aguia-que-decide-liberdade-como-responsabilidade": "liberdade-como-responsabilidade-de-escolha",
  "a-aguia-interior-liberdade-escolha-e-responsabilidade": "liberdade-como-responsabilidade-de-escolha",
  "o-voo-que-nao-pede-permissao-para-existir": "o-voo-solitario-por-que-a-aguia-nao-pede-permissao-para-subir",
  "aguia-e-adversidade-a-mentalidade-que-constroi-prosperidade": "mentalidade-de-aguia-prosperidade-na-adversidade",
  "aguia-ou-galinha-disciplina-que-transforma-visao-em-realidade": "esperar-ou-voar-a-disciplina-que-transforma-visao-em-lideranca",
  "a-visao-da-aguia-e-a-disciplina-que-transforma-sua-vida": "esperar-ou-voar-a-disciplina-que-transforma-visao-em-lideranca",
  "a-aguia-e-o-tempo-quando-a-autenticidade-supera-a-aprovacao-social": "a-aguia-e-o-espelho-aprovacao-social-ofusca-a-autenticidade",
  "liberdade-silente-a-aguia-e-a-autonomia-de-escolha": "liberdade-escolha-responsavel-e-autonomia",
  "o-poder-do-silencio-por-que-a-aguia-nao-vive-no-ruido": "a-mentalidade-de-aguia-o-poder-do-silencio-na-busca-do-foco",
  "quando-a-liberdade-vira-dispersao-a-licao-da-aguia": "a-liberdade-que-cansa-quando-voar-sem-destino-vira-dispersao",
  "a-aguia-e-a-clareza-nas-escolhas-decidir-hoje-para-o-amanha": "a-altura-da-escolha-decidir-hoje-pelo-amanha",
  "a-aguia-e-o-tempo-construindo-prosperidade-com-visao-de-futuro": "a-aguia-e-o-tempo-construindo-futuro-em-um-mundo-de-urgencias",
  "a-aguia-e-o-tempo-construindo-prosperidade-com-mente-estrategica": "a-aguia-e-o-tempo-construindo-futuro-em-um-mundo-de-urgencias",
  "gestao-do-tempo-e-visao-de-futuro-a-aguia-que-nao-espera-apontos": "a-aguia-e-o-tempo-construindo-futuro-em-um-mundo-de-urgencias",
  "escolhas-de-aguia-tempo-visao-e-o-futuro-que-voce-construi": "a-aguia-e-o-tempo-construindo-futuro-em-um-mundo-de-urgencias",
  "a-visao-da-aguia-proteger-a-atencao-para-construir-o-futuro": "a-aguia-e-o-tempo-construindo-futuro-em-um-mundo-de-urgencias",
  // Terceira leva de fusão de gêmeos em 02/jan/2027: mesma intenção de
  // busca, página fraca responde 301 para o pilar e sai de sitemap, RSS
  // e listagens.
  "a-mentalidade-de-aguia-e-a-turbulencia-do-excesso-de-informacao": "a-aguia-e-a-sindrome-da-informacao",
  "a-aguia-nao-escuta-o-ruido-proposito-em-tempos-de-excesso": "a-aguia-e-a-sindrome-da-informacao",
  "abundancia-mental-como-a-aguia-enxerga-alem-do-caos-da-informacao": "a-aguia-e-a-sindrome-da-informacao",
  "a-aguia-a-galinha-e-o-excesso-de-informacao": "a-aguia-e-a-sindrome-da-informacao",
  "aguia-e-o-excesso-de-informacao-a-escolha-de-enxergar": "a-aguia-e-a-sindrome-da-informacao",
  "a-aguia-nao-consome-informacao-ela-seleciona": "a-aguia-e-a-sindrome-da-informacao",
  "a-aguia-que-nao-pede-licenca-para-voar": "o-voo-solitario-por-que-a-aguia-nao-pede-permissao-para-subir",
  "a-aguia-e-a-aprovacao-construindo-abundancia-sem-pedir-licenca": "o-voo-solitario-por-que-a-aguia-nao-pede-permissao-para-subir",
  "o-poder-da-aguia-como-proteger-sua-atencao": "foco-e-protecao-da-atencao-a-licao-da-aguia-na-adversidade",
  "a-atencao-que-voce-nao-vende-o-voo-da-aguia-acima-do-ruido": "foco-e-protecao-da-atencao-a-licao-da-aguia-na-adversidade",
  "a-atencao-da-aguia-como-ver-o-futuro-hoje": "a-aguia-e-o-tempo-construindo-futuro-em-um-mundo-de-urgencias",
  "a-aguia-e-o-tempo-pare-de-reagir-e-comece-a-decidir": "a-aguia-e-o-tempo-construindo-futuro-em-um-mundo-de-urgencias",
  "a-aguia-e-o-tempo-voce-reage-ou-constroi": "a-aguia-e-o-tempo-construindo-futuro-em-um-mundo-de-urgencias",
  "a-aguia-nao-vive-o-agora-ela-constroi-o-amanha": "a-aguia-e-o-tempo-construindo-futuro-em-um-mundo-de-urgencias",
  "visao-de-aguia-como-o-tempo-esculpe-seu-futuro": "a-aguia-e-o-tempo-construindo-futuro-em-um-mundo-de-urgencias",
  "a-atencao-da-aguia-como-recomecar-quando-tudo-cai": "resiliencia-e-recomeco-a-aguia-nao-espera-o-vento",
  "a-aguia-e-a-prosperidade-o-recomeco-essencial": "resiliencia-e-recomeco-a-aguia-nao-espera-o-vento",
  "recomeco-tempo-e-visao-a-aguia": "resiliencia-e-recomeco-a-aguia-nao-espera-o-vento",
  "o-recomeco-comeca-quando-voce-decide-abandonar-quem-voce-era": "resiliencia-e-recomeco-a-aguia-nao-espera-o-vento",
  "do-desejo-vago-ao-objetivo-concreto-o-olhar-da-aguia": "da-nevoa-ao-cume-transformando-desejos-vagos-em-objetivos-concretos",
  "o-peso-da-visao-como-suas-escolhas-de-hoje-forjam-o-amanha": "a-altura-da-escolha-decidir-hoje-pelo-amanha",
  "o-peso-invisivel-das-escolhas-alheias": "o-ambiente-molda-suas-decisoes-antes-de-voce-perceber",
  "a-aguia-nao-espera-o-vento-perfeito": "coragem-para-agir-apesar-do-medo-a-licao-da-aguia",
  "aguia-e-atencao-a-vida-que-voce-nunca-questionou": "a-aguia-e-o-eco-da-aprovacao",
  "a-aguia-e-a-arte-de-escolher": "a-aguia-e-a-arte-de-escolher-a-abundancia",  "o-foco-da-aguia-disciplina-para-proteger-sua-atencao": "foco-e-protecao-da-atencao-a-licao-da-aguia-na-adversidade",
  "o-silencio-da-aguia-como-proteger-sua-atencao-e-enxergar-com-clareza": "foco-e-protecao-da-atencao-a-licao-da-aguia-na-adversidade",
  "a-atencao-define-o-que-voce-vai-construir": "foco-e-protecao-da-atencao-a-licao-da-aguia-na-adversidade",
  "atencao-como-recurso-inestimavel-a-metafora-da-aguia": "atencao-o-recurso-mais-valioso-da-vida",
};

// Slugs redirecionados para um pilar: não entram em sitemap, RSS, listagem
// nem relacionados. A URL antiga responde 301 na rota do artigo.
export const REDIRECTED_SLUGS = new Set([
  "discipline-the-foundation-of-true-transformation",
  "a-atencao-e-o-recurso-mais-valioso-da-sua-vida",
  "atencao-o-recurso-mais-valioso-forjado-pela-adversidade",
  "o-voo-sem-plateia-por-que-a-aguia-nao-pede-permissao-para-subir",
  "o-poder-do-silencio-e-o-afastamento-do-ruido",
  "aguia-e-identidade-tornar-se-capaz-de-sustentar-uma-nova-realidade",
  "sustentar-uma-nova-realidade-a-coragem-da-aguia-no-momento-decisivo",
  "sustentar-uma-nova-realidade-a-jornada-da-aguia",
  "a-aguia-e-o-tempo-como-sustentar-uma-nova-realidade",
  "o-ambiente-escolhe-suas-decisoes-antes-de-voce",
  "a-aguia-e-a-adversidade-como-o-ambiente-molda-suas-decisoes-sem-voce-perceber",
  "como-o-ambiente-e-as-pessoas-moldam-nossas-decisoes",
  "mentalities-de-aguia-ambientes-e-pessoas-que-moldam-decisoes",
  "ambiente-pessoas-e-decisoes-a-visao-da-aguia",
  "como-o-ambiente-e-as-pessoas-moldam-suas-escolhas-a-visao-da-aguia",
  "a-arquitetura-invisivel-como-o-ambiente-esculpe-suas-decisoes",
  "o-ninho-invisivel-como-o-ambiente-esculpe-a-disciplina-da-aguia",
  "o-simbolo-da-aguia-como-o-ambiente-molda-a-nossa-mentalidade",
  "coragem-para-agir-como-o-ambiente-molda-a-mentalidade-da-aguia",
  "silencio-e-asa-a-coragem-de-agir-apesar-do-medo",
  "o-silencio-da-aguia-coragem-para-agir-apesar-do-medo",
  "a-tempestade-que-ensina-a-voar-tempo-e-visao-de-futuro",
  "visao-de-longo-prazo-a-protecao-da-mente-na-mentalidade-de-aguia",
  "a-visao-de-longo-prazo-da-aguia-atencao-como-recurso-supremo",
  "foco-e-protecao-da-atencao-o-renascimento-da-mentalidade-de-aguia",
  "a-mente-da-aguia-foco-protecao-da-atencao-e-renovacao-na-adversidade",
  "a-aguia-que-decide-liberdade-como-responsabilidade",
  "a-aguia-interior-liberdade-escolha-e-responsabilidade",
  "o-voo-que-nao-pede-permissao-para-existir",
  "aguia-e-adversidade-a-mentalidade-que-constroi-prosperidade",
  "aguia-ou-galinha-disciplina-que-transforma-visao-em-realidade",
  "a-visao-da-aguia-e-a-disciplina-que-transforma-sua-vida",
  "a-aguia-e-o-tempo-quando-a-autenticidade-supera-a-aprovacao-social",
  "liberdade-silente-a-aguia-e-a-autonomia-de-escolha",
  "o-poder-do-silencio-por-que-a-aguia-nao-vive-no-ruido",
  "quando-a-liberdade-vira-dispersao-a-licao-da-aguia",
  "a-aguia-e-a-clareza-nas-escolhas-decidir-hoje-para-o-amanha",
  "a-aguia-e-o-tempo-construindo-prosperidade-com-visao-de-futuro",
  "a-aguia-e-o-tempo-construindo-prosperidade-com-mente-estrategica",
  "gestao-do-tempo-e-visao-de-futuro-a-aguia-que-nao-espera-apontos",
  "escolhas-de-aguia-tempo-visao-e-o-futuro-que-voce-construi",
  "a-visao-da-aguia-proteger-a-atencao-para-construir-o-futuro",
  "a-mentalidade-de-aguia-e-a-turbulencia-do-excesso-de-informacao",
  "a-aguia-nao-escuta-o-ruido-proposito-em-tempos-de-excesso",
  "abundancia-mental-como-a-aguia-enxerga-alem-do-caos-da-informacao",
  "a-aguia-a-galinha-e-o-excesso-de-informacao",
  "aguia-e-o-excesso-de-informacao-a-escolha-de-enxergar",
  "a-aguia-nao-consome-informacao-ela-seleciona",
  "a-aguia-que-nao-pede-licenca-para-voar",
  "a-aguia-e-a-aprovacao-construindo-abundancia-sem-pedir-licenca",
  "o-poder-da-aguia-como-proteger-sua-atencao",
  "a-atencao-que-voce-nao-vende-o-voo-da-aguia-acima-do-ruido",
  "a-atencao-da-aguia-como-ver-o-futuro-hoje",
  "a-aguia-e-o-tempo-pare-de-reagir-e-comece-a-decidir",
  "a-aguia-e-o-tempo-voce-reage-ou-constroi",
  "a-aguia-nao-vive-o-agora-ela-constroi-o-amanha",
  "visao-de-aguia-como-o-tempo-esculpe-seu-futuro",
  "a-atencao-da-aguia-como-recomecar-quando-tudo-cai",
  "a-aguia-e-a-prosperidade-o-recomeco-essencial",
  "recomeco-tempo-e-visao-a-aguia",
  "o-recomeco-comeca-quando-voce-decide-abandonar-quem-voce-era",
  "do-desejo-vago-ao-objetivo-concreto-o-olhar-da-aguia",
  "o-peso-da-visao-como-suas-escolhas-de-hoje-forjam-o-amanha",
  "o-peso-invisivel-das-escolhas-alheias",
  "a-aguia-nao-espera-o-vento-perfeito",
  "aguia-e-atencao-a-vida-que-voce-nunca-questionou",
  "a-aguia-e-a-arte-de-escolher",
  "o-foco-da-aguia-disciplina-para-proteger-sua-atencao",
  "o-silencio-da-aguia-como-proteger-sua-atencao-e-enxergar-com-clareza",
  "a-atencao-define-o-que-voce-vai-construir",
  "atencao-como-recurso-inestimavel-a-metafora-da-aguia",
]);

export function isIndexablePost(post: BlogPost): boolean {
  return !REDIRECTED_SLUGS.has(post.slug);
}

// Pilar por categoria: primeiro link contextual de cada artigo aponta para
// o artigo pilar da intenção, não para os primeiros posts.
export const CATEGORY_PILLARS: Record<string, string> = {
  "Mentalidade de Águia": "mentalidade-de-aguia",
  Mentalidade: "mentalidade-de-aguia",
  Disciplina: "disciplina-supera-motivacao",
  "Coragem e Ação": "disciplina-supera-motivacao",
  "Visão e Propósito": "a-atencao-e-a-primeira-forma-de-liberdade",
  Filosofia: "a-escolha-que-define-voce",
  "Liberdade e Identidade": "liberdade-como-responsabilidade-de-escolha",
  Prosperidade: "aguia-e-o-dinheiro",
  Financas: "aguia-e-o-dinheiro",
  Negocios: "primeiros-passos-era-digital",
  Transformação: "o-ciclo-da-renovacao-a-arte-de-recomecar-apos-o-fracasso",
  Autoconhecimento: "a-aguia-e-a-armadilha-da-comparacao",
  Liderança: "a-aguia-decide-lideranca-e-responsabilidade-pelas-proprias-escolhas",
  Rotina: "rotina-de-alta-performance",
  "Nível de Vida": "aguia-e-o-dinheiro",
};

// Sanitizador de vazamento de prompt: remove parágrafos meta de geração que
// escaparem da fonte (contagem de palavras, instrução de revisão, ordem
// interna). Vale na exibição do artigo; a fonte também é limpa.
const PROMPT_LEAK_PATTERNS = [
  /preciso (refinar|reescrever|revisar|entregar|gerar)/i,
  /vou (reescrever|gerar|apresentar|harmonizar|refinar|adicionar mais)/i,
  /texto final tenha \d+ palavras/i,
  /contagem de palavras/i,
  /entregar somente (o )?artigo/i,
  /como resposta não pode explicar/i,
  /seccoes with|no ###/i,
  /não posso usar .*\? pode\. não bullets/i,
  /deixe-me contar/i,
  /limite mínimo \d+/i,
  /mínimo de \d+ seções/i,
  /palavra-chave|público-alvo|tom de voz do artigo/i,
  /anti[- ]?ia|detector de ia/i,
];

export function cleanArticleContent(content: string): string {
  return content
    .split(/\n\s*\n/)
    .filter((paragraph) => !PROMPT_LEAK_PATTERNS.some((re) => re.test(paragraph)))
    .join("\n\n");
}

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

function titleWords(title: string): string[] {
  return title
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 3 && !STOPWORDS.has(w));
}

const relatedCache = new Map<string, BlogPost[]>();

// Posts relacionados por categoria, tags e palavras do título: 3 a 5 links internos por artigo.
// Candidatos limitados à mesma categoria (SSR leve no Worker) e resultado memoizado por slug.
export function getRelatedPosts(post: BlogPost, limit = 4): BlogPost[] {
  const cached = relatedCache.get(post.slug);
  if (cached) return cached.slice(0, limit);
  const words = new Set(titleWords(post.title));
  const tags = new Set((post.tags ?? []).map((t) => t.toLowerCase()));
  const indexable = blogPosts.filter(isIndexablePost);
  const sameCategory = indexable.filter((p) => p.slug !== post.slug && p.category === post.category);
  const pool = sameCategory.length >= limit ? sameCategory : indexable.filter((p) => p.slug !== post.slug);
  const scored = pool
    .map((p) => {
      let score = p.category === post.category ? 3 : 0;
      for (const t of p.tags ?? []) if (tags.has(t.toLowerCase())) score += 2;
      for (const w of titleWords(p.title)) if (words.has(w)) score += 1;
      return { p, score };
    })
    .sort((a, b) => b.score - a.score || (b.p.date || "").localeCompare(a.p.date || ""));
  const ranked = scored.map((s) => s.p);
  const pillarSlug = CATEGORY_PILLARS[post.category];
  const pillar = pillarSlug && pillarSlug !== post.slug
    ? indexable.find((p) => p.slug === pillarSlug)
    : undefined;
  const related = (pillar
    ? [pillar, ...ranked.filter((p) => p.slug !== pillar.slug)]
    : ranked
  ).slice(0, Math.max(limit, 4));
  relatedCache.set(post.slug, related);
  return related.slice(0, limit);
}

export function getLatestPosts(limit = 3): BlogPost[] {
  return blogPosts
    .filter(isIndexablePost)
    .sort((a, b) => (b.date || "").localeCompare(a.date || ""))
    .slice(0, limit);
}

export const blogCategories: string[] = Array.from(
  new Set(blogPosts.map((p) => p.category).filter((c): c is string => Boolean(c))),
).sort((a, b) => a.localeCompare(b, "pt-BR"));
