# Padrão de artigo do blog O Código Águia

Padrão aprovado pelo Fome em 01/jan/2027, a partir da amostra de segmentação do artigo pilar de disciplina. Vale para artigo novo do gerador automático e para expansão de artigo antigo em lotes. A trava verificável vive em `.github/scripts/generate_post.py`, na função `auditar_post`, e reprova artigo fora deste padrão nos itens que dá para medir.

## Tamanho

- Mínimo de 2.000 palavras de corpo, ideal entre 2.200 e 2.600.
- Artigo abaixo do mínimo não publica. No gerador, reprova e regenera.
- Tempo de leitura atualizado a cada expansão, calculado das palavras do corpo.

## Texto e segmentação

- Zero travessão, no corpo, no título e no resumo. No lugar, vírgula, ponto ou dois pontos.
- Texto nunca solto. Parágrafos curtos de 2 a 4 frases, muitas vezes 1 ou 2 frases de impacto, no máximo 110 palavras por parágrafo, separados por linha em branco.
- Subtítulo descritivo a cada 150 a 250 palavras no máximo. Seções principais com `##`, subseções com `###` onde o tema pede, mínimo de 4 subseções. Nunca `####`, nunca H1 no corpo.
- O leitor bate o olho e sabe onde está. Subtítulo diz o que aquela parte resolve, não enfeita.
- Regra e passo a passo em lista numerada. Erros comuns em lista com marcadores ou subseções curtas.
- Português do Brasil com acentuação correta.

## Desenho do artigo

1. **Abertura curta com cena concreta.** Duas ou três linhas de impacto, cena do cotidiano ligada ao tema, sem bloco solto e sem abertura genérica.
2. **Problema.** A dor real por trás do tema, nomeada sem rodeio.
3. **Virada.** A mudança de leitura que destrava o problema.
4. **Sistema ou aprofundamento.** O mecanismo explicado em seções e subseções, com a metáfora da águia quando ela ajuda a enxergar, nunca como enfeite.
5. **Exemplo prático.** Cena detalhada e ilustrativa, sem pessoa real, sem depoimento inventado, sem resultado prometido.
6. **Passo a passo numerado.** De 6 a 8 passos aplicáveis, cada um com o que fazer e por quê.
7. **Erros comuns.** De 4 a 5 erros reais do tema, com a correção de cada um.
8. **Perguntas frequentes, só quando o tema pede.** Entra apenas se houver pergunta real de busca ou objeção daquele tema: 3 a 5 perguntas específicas do artigo, cada uma como subtítulo `###` com resposta curta. Nunca pergunta genérica repetida de artigo para artigo. Sem FAQ, o artigo não é reprovado por isso.
9. **Fechamento.** Plano de hoje ou resumo do caminho, com próximo passo concreto. Conclusão memorável, sem promessa de resultado, renda ou prazo.

## Links e oferta

- De 2 a 3 links internos contextuais para artigos relacionados e pilares, no formato `[texto](/blog/slug)`, sem linkar o próprio artigo e sem quebrar link existente.
- A oferta do ebook não vai no corpo do artigo. O template insere o bloco de oferta no meio do texto e o bloco forte no final, ligados ao tema, com 153 páginas, checklist do dia, plano se-então, R$ 29,90 e garantia de 7 dias.
- Slug, data, imagem e categoria não mudam em expansão de artigo antigo.

## O que a trava reprova

A auditoria do gerador reprova e regenera artigo com qualquer um destes itens:

- Menos de 2.000 palavras de corpo.
- Travessão em título, resumo ou corpo.
- Menos de 7 seções principais `##` ou menos de 4 subseções `###`.
- Trecho acima de 250 palavras sem subtítulo.
- Parágrafo acima de 110 palavras ou com mais de 4 frases, fora de lista.
- Sem seção de passo a passo ou sem seção de erros comuns.
- H1 no corpo, `####`, subtítulo vazio ou subtítulo seguido de outro subtítulo sem texto.
- Placeholder, vazamento de instrução de geração ou chamada comercial no corpo.

FAQ ausente não reprova. Exemplo prático, cena concreta e qualidade do texto são conferência editorial de quem produz o lote, porque máquina não mede isso direito.
