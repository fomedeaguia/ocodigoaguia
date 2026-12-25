# Mapa de clusters SEO — 25/dez/2026

Auditoria: 256 artigos, 0 slug duplicado, 0 título duplicado, similaridade
máxima entre pares 0,316 (TF-IDF), nenhuma cópia quase duplicada textual.
O problema é intenção repetida com títulos parecidos, não texto copiado.
Decisão: manter os artigos, um pilar por intenção recebendo o primeiro link
contextual de cada artigo da categoria (CATEGORY_PILLARS em src/lib/seo.ts).

| Cluster / intenção | Artigos | Pilar | Redirecionados | Diferenciados | Mantidos |
|---|---|---|---|---|---|
| Foco, atenção, distração, silêncio | 61 | a-atencao-e-a-primeira-forma-de-liberdade | 0 | 0 | 61 |
| Escolha e decisão | 58 | a-escolha-que-define-voce | 0 | 0 | 58 |
| Disciplina contra motivação | 52 | disciplina-supera-motivacao | 1 | 0 | 51 |
| Prosperidade, dinheiro, abundância | 51 | aguia-e-o-dinheiro | 0 | 0 | 51 |
| Visão, futuro, tempo | 88 | a-atencao-e-a-primeira-forma-de-liberdade | 0 | 0 | 88 |
| Liberdade e identidade | 85 | liberdade-como-responsabilidade-de-escolha | 0 | 0 | 85 |
| Comparação e aprovação | 28 | a-aguia-e-a-armadilha-da-comparacao | 0 | 0 | 28 |
| Hábitos, rotina, ambiente | 29 | rotina-de-alta-performance | 0 | 0 | 29 |
| Medo, coragem, perfeccionismo | 37 | disciplina-supera-motivacao | 0 | 0 | 37 |
| Recomeço e resiliência | 36 | o-ciclo-da-renovacao-a-arte-de-recomecar-apos-o-fracasso | 0 | 0 | 36 |
| Procrastinação e adiamento | 13 | o-voo-que-voce-adiou-como-o-ambiente-decide-por-voce | 0 | 0 | 13 |
| Mentalidade de águia | 28 | mentalidade-de-aguia | 0 | 0 | 28 |

Clusters se sobrepõem (um artigo pode estar em mais de um), por isso a soma
passa de 256. Contagem por título, categoria e tags.

## Redirecionado (1)
- discipline-the-foundation-of-true-transformation (inglês, 28/set/2026,
  1.351 palavras) -> 301 para disciplina-supera-motivacao. Fora de sitemap,
  RSS, listagem e relacionados via REDIRECTED_SLUGS. Conteúdo preservado em
  src/data/blog.ts, nada apagado.

## Mantidos com slug longo/truncado (URL preservada, pode estar indexada)
- a-aguia-nao-se-perde-no-ceu-como-proteger-a-atencao-e-transformar-liberdade-em-d
- os-principios-de-prosperidade-da-aguia-licoes-de-visao-e-coragem-para-sua-vida-f
- a-aguia-e-a-adversidade-como-o-ambiente-molda-suas-decisoes-sem-voce-perceber
- a-aguia-fora-do-ninho-como-a-adversidade-expoe-a-realidade-de-suas-escolhas
Gerador automático agora corta slug em palavra inteira, máximo 70.

## Vazamento de prompt limpo (1 artigo)
- o-voo-que-voce-adiou-como-o-ambiente-decide-por-voce: removidos os
  parágrafos meta de contagem/revisão no fim do artigo. Sanitizador
  cleanArticleContent na exibição e trava na auditoria do gerador.
