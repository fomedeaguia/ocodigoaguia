# Padrão de artigo do blog O Código Águia

Padrão aprovado pelo Fome em 01/jan/2027, a partir da amostra de segmentação do artigo pilar de disciplina, com a regra anti repetição e o banco de temas de dor ordenados pelo Fome em 02/jan/2027, focado na dor sempre. Vale para artigo novo do gerador automático e para expansão de artigo antigo em lotes. A trava verificável vive em `.github/scripts/generate_post.py`, nas funções `auditar_post` e `auditar_anti_repeticao`, e reprova artigo fora deste padrão nos itens que dá para medir.

## Regra anti repetição

- **Tema pausado:** artigo novo de visão, atenção, liberdade, ambiente ou silêncio como tema principal está pausado até os pilares práticos existirem. Reativar qualquer um desses temas só com ordem do Fome depois que os pilares práticos estiverem no ar.
- **Focado na dor sempre:** pelo menos 6 de cada 10 artigos novos são de dor prática pesquisável, mirando 10 de 10 enquanto houver tema livre no banco de temas de dor abaixo. São os assuntos que a pessoa digita no Google quando trava. Tema novo fora do banco não entra na seleção do gerador sem ordem do Fome.
- **Teto de águia no título:** no máximo 2 de cada 10 títulos com águia e no máximo 1 de cada 10 começando com A Águia. Águia no título é exceção dentro do teto, nunca o padrão. A metáfora pode aparecer no corpo quando ajuda a enxergar.
- **Título nasce da busca:** na maioria das vezes pergunta ou começando com como, com as palavras que a pessoa procura. Dor direta sem pergunta e sem como é minoria. Título com até 70 caracteres.
- **Nada de título gêmeo:** título que compartilha metade ou mais das palavras fortes do título menor dos dois com artigo já publicado, com pelo menos 3 palavras compartilhadas além de águia, reprova, e título curto com 2 palavras além de águia e 75% ou mais do título menor compartilhado também reprova. Título novo longo não dilui o gêmeo contendo o título antigo inteiro. Palavra forte é palavra de conteúdo do título, fora artigo, preposição, pronome e forma de pergunta como como e quando. Plural, forma derivada e sinônimo comum caem na mesma palavra canônica antes da comparação, então trocar sinônimo do mesmo título não passa: precisa dor, situação ou promessa de leitura diferente.
- **Nada de texto gêmeo:** corpo com similaridade de vocabulário TF-IDF de 0,35 ou mais com o corpo de qualquer artigo já publicado reprova, mesmo com título novo. Título trocado sobre o mesmo texto é gêmeo igual.
- **Tema saturado não repete:** tema que já aparece em 15 ou mais artigos no blog reprova, contando qualquer menção ao tema no título, não só o tema principal classificado, e sem contar tags e categoria, que inflam a contagem e bloqueariam tema prático necessário. O próximo artigo aprofunda dor específica com menos artigos publicados.
- A trava lê título, slug, data, categoria, tags e corpo de todos os artigos existentes de `src/data/blog.ts`, incluindo os redirecionados, que continuam na fonte. Post novo entra no topo de `staticPosts`, então a janela de cota é os 9 artigos mais recentes mais o artigo novo, fechando 10. Artigo prático sempre passa na cota de 6 em 10, mesmo com histórico fraco, para a cota subir sem travar a publicação. Artigo não prático só passa se a janela resultante mantiver pelo menos 6 práticos em 10. Os tetos de águia no título e de A Águia no começo valem na mesma janela. A seleção de tema, inclusive a lista de reserva quando o período não tem tema livre, passa pela mesma trava de tema pausado e saturado. Sem tema livre, o gerador não publica naquele dia.
- **Lote manual de expansão passa pela mesma trava, antes de expandir.** Quem produz o lote roda a trava de gêmeo em cada candidato contra o blog inteiro: título gêmeo ou similaridade de corpo de 0,35 ou mais com outro artigo tira o candidato do lote, e o destino dele é fusão com redirect para o pilar, não expansão. Título novo dado a artigo expandido também passa pela trava de título gêmeo, tema pausado e tema saturado. Corpo expandido é conferido contra os outros artigos, excluindo ele mesmo, e similaridade de 0,35 ou mais com outro reprova a expansão até o ângulo mudar de verdade ou o artigo fundir.
- A seleção de tema do gerador já respeita a regra antes de gerar: fora tema pausado, fora tema com 15 ou mais artigos, pools de manhã, tarde e noite só com temas do banco de dor, mirando 10 de 10 de dor prática enquanto houver tema livre. A forma do título gira com pergunta ou como na maioria, e águia no título só é permitida no prompt dentro do teto, como exceção. Forma do título e giro de formato são regra de seleção e de prompt: a auditoria avisa título fora do padrão de busca, mas não reprova dor direta isolada, porque maioria só se mede na sequência.

## Banco de temas de dor do gerador

Banco incluído por ordem do Fome em 02/jan/2027, focado na dor sempre, dentro do território do produto, mente, disciplina e riqueza no digital, sem promessa de resultado, dinheiro, cura ou diagnóstico. Cada tema vive em `BANCO_TEMAS_DOR` no gerador com buscas prováveis em português e descrições de dor, e o título nasce dessas buscas. Tema do banco que já estiver saturado no blog continua no banco, mas a trava de 15 ou mais artigos segura a seleção até fazer sentido.

- **Procrastinação:** como parar de procrastinar, por que eu procrastino tanto, como parar de deixar tudo para depois.
- **Constância:** como ter constância, como ser constante, como manter constância sem motivação.
- **Hábito:** como criar um hábito, como manter um hábito, como mudar hábitos ruins.
- **Rotina da manhã:** rotina da manhã produtiva, como montar rotina da manhã, o que fazer ao acordar.
- **Rotina da noite:** rotina da noite produtiva, o que fazer antes de dormir, como fechar o dia bem.
- **Celular e redes sociais:** como largar o celular, vício em celular como sair, como diminuir tempo de tela, celular roubando meu foco.
- **Sono e acordar cedo:** como acordar cedo, como dormir melhor, como acordar no horário, insônia o que fazer para dormir.
- **Dívida e organização do dinheiro:** como sair da dívida, como organizar as finanças, como controlar gastos, salário acaba antes do mês o que fazer. Sem promessa de renda.
- **Foco no trabalho:** como ter foco no trabalho, como se concentrar no trabalho, falta de foco no trabalho o que fazer.
- **Foco nos estudos:** como ter foco nos estudos, como estudar sem distração, como estudar todo dia.
- **Disciplina no treino:** como manter disciplina no treino, como não faltar na academia, falta de vontade de treinar o que fazer.
- **Preguiça e falta de vontade:** como vencer a preguiça, falta de vontade de fazer as coisas, sem ânimo para nada o que fazer.
- **Autossabotagem:** o que é autossabotagem, como parar de se sabotar, por que eu me saboto.
- **Comparação nas redes sociais:** como parar de se comparar, comparação nas redes sociais, por que me comparo com os outros.
- **Organização do dia e da semana:** como organizar o dia, como organizar a semana, como organizar a vida, como planejar o dia.
- **Começar do zero e recomeço prático:** como começar do zero, como recomeçar a vida, como voltar a começar depois de parar.
- **Dizer não e limites:** como aprender a dizer não, como dizer não sem culpa, como parar de agradar todo mundo.
- **Solidão e silêncio produtivo:** como lidar com a solidão, como aproveitar ficar sozinho, silêncio produtivo como usar. Sem repetir o cluster antigo de silêncio pausado: o ângulo é tempo sozinho para construir, não o discurso antigo.
- **Ansiedade leve do dia a dia:** ansiedade no dia a dia o que fazer, mente acelerada como acalmar, como diminuir a preocupação constante. Só comportamento e rotina, sem diagnóstico nem tratamento, e sem substituir ajuda profissional quando a pessoa precisar.
- **Renda no digital com pé no chão:** como começar a renda extra online, habilidade digital para começar do zero, renda no digital por onde começar. Habilidade, constância e execução, sem promessa de ganho.

Regras que continuam valendo com o banco novo: focado na dor sempre, pelo menos 6 de cada 10 de dor prática mirando 10 de 10 com tema livre, tema pausado e tema saturado reprovam, título gêmeo e corpo gêmeo reprovam, teto de águia no título, pergunta ou como na maioria dos títulos, formato girado, mínimo de 2.000 palavras, zero travessão e bloco antigo de venda fora do corpo. Os pools de manhã, tarde e noite do gerador só contêm temas do banco, e a lista de reserva também sai do banco passando pela mesma trava.

## Tamanho

- Mínimo de 2.000 palavras de corpo, ideal entre 2.200 e 2.600.
- Artigo abaixo do mínimo não publica. No gerador, reprova e regenera.
- Tempo de leitura atualizado a cada expansão, calculado das palavras do corpo.

## Texto e segmentação

- Zero travessão, no corpo, no título e no resumo. No lugar, vírgula, ponto ou dois pontos.
- Texto nunca solto, mas também sem picotar. Parágrafos de 35 a 60 palavras, de 2 a 4 frases, no máximo 80 palavras por parágrafo, separados por linha em branco. Frase de impacto sozinha entra com parcimônia, não como padrão.
- De 5 a 8 subtítulos fortes `##` por artigo de 2.000 palavras, conforme o formato sorteado. Nenhum trecho acima de 450 palavras sem subtítulo. Subseção `###` só quando a seção tiver subdivisão real. Nunca `####`, nunca H1 no corpo.
- A leitura respira pelo desenho da página, não por excesso de subtítulo: corpo de 19 px com entrelinha de 1,75, respiro de 22 px entre parágrafos, H2 de 32 px com 60 px de espaço antes, H3 de 23 px com filete dourado. No celular, corpo de 17,5 px, entrelinha de 1,7 e margens laterais de 20 px. Esse desenho vive em `src/styles.css`, na classe `article-body`.
- O leitor bate o olho e sabe onde está. Subtítulo diz o que aquela parte resolve, não enfeita.
- Regra e passo a passo, quando o formato pede, em lista numerada. Erros comuns, quando o formato pede, em lista com marcadores ou subseções curtas.
- Português do Brasil com acentuação correta.

## Formato que gira

Formato gira a cada artigo. Nem todo artigo tem 8 H2, passo a passo, erros comuns e perguntas frequentes ao mesmo tempo, e nenhuma dessas seções é obrigatória sozinha. Todo artigo tem abertura curta com cena concreta, problema nomeado sem rodeio, virada, desenvolvimento, exemplo prático hipotético sem depoimento inventado e sem resultado prometido, e conclusão com próximo passo concreto. O miolo gira entre formatos como estes:

1. **História e sistema.** Cena, problema, virada, sistema explicado, exemplo prático, plano de hoje e conclusão, sem passo a passo numerado e sem erros comuns como seção.
2. **Passo a passo.** Cena curta, problema, passo a passo numerado aplicável, exemplo prático, próximo passo e conclusão, sem erros comuns e sem perguntas frequentes.
3. **Erros comuns.** Cena curta, problema, erros comuns com a correção de cada um, exemplo prático, resumo do caminho e conclusão, sem passo a passo numerado.
4. **Perguntas frequentes.** Cena curta, problema, sistema explicado, perguntas frequentes reais de busca daquele tema com respostas curtas e conclusão, sem passo a passo numerado e sem erros comuns. Pergunta genérica repetida de artigo para artigo não entra.
5. **Checklist e plano de 7 dias.** Cena curta, problema, checklist enxuto, plano de 7 dias dia a dia, exemplo prático e conclusão.
6. **Diagnóstico e regra se então.** Cena curta, diagnóstico com perguntas concretas, virada, regras se então para os travamentos, plano de hoje e conclusão.

O artigo precisa de pelo menos um elemento prático do formato: passo a passo, erros comuns, perguntas frequentes, checklist, plano de hoje, plano de 7 dias, diagnóstico, regra se então ou próximo passo nomeado.

## Links e oferta

- De 2 a 3 links internos contextuais para artigos relacionados e pilares, no formato `[texto](/blog/slug)`, sem linkar o próprio artigo e sem quebrar link existente.
- A oferta do ebook não vai no corpo do artigo. O template insere o bloco de oferta no meio do texto e o bloco forte no final, ligados ao tema, com 153 páginas, checklist do dia, plano se-então, R$ 29,90 e garantia de 7 dias.
- O bloco antigo de venda "O Ponto de Partida Está Aqui" está fora do conteúdo e fora do gerador. Se esse bloco ou qualquer chamada comercial aparecer no corpo, a auditoria reprova pelo nome.
- Slug, data, imagem e categoria não mudam em expansão de artigo antigo.

## O que a trava reprova

A auditoria do gerador reprova e regenera artigo com qualquer um destes itens:

- Menos de 2.000 palavras de corpo.
- Travessão em título, resumo ou corpo.
- Menos de 5 ou mais de 8 seções principais `##`.
- Trecho acima de 450 palavras sem subtítulo.
- Parágrafo acima de 80 palavras ou com mais de 4 frases, fora de lista.
- Nenhum elemento prático do formato sorteado.
- Tema principal pausado: visão, atenção, liberdade, ambiente ou silêncio.
- Título gêmeo de artigo existente: metade ou mais das palavras fortes do título menor compartilhadas, com pelo menos 3 além de águia, plural e sinônimo normalizados.
- Texto gêmeo de artigo existente: similaridade de corpo TF-IDF de 0,35 ou mais com qualquer artigo publicado, redirecionado inclusive.
- Tema com 15 ou mais artigos já publicados, contando qualquer menção no título.
- Artigo não prático quebrando a cota de pelo menos 6 práticos em cada 10. Na seleção, pool e reserva só têm tema do banco de dor, mirando 10 de 10 com tema livre.
- Título com águia acima do teto de 2 em cada 10, ou começando com A Águia acima do teto de 1 em cada 10.
- Título fora da regra buscável e clicável: comprimento fora de 28 a 62 caracteres, sem palavra de dor nas primeiras 8 palavras, intenção de busca pouco clara, clickbait ou promessa proibida, excesso de palavra-chave, número ou marcador ausente no corpo, resumo igual ao título ou sem reforçar a dor.
- H1 no corpo, `####`, subtítulo vazio ou subtítulo seguido de outro subtítulo sem texto.
- Placeholder, vazamento de instrução de geração, chamada comercial no corpo ou o bloco antigo de venda "O Ponto de Partida Está Aqui".

Passo a passo ausente não reprova. Erros comuns ausente não reprova. Perguntas frequentes ausente não reprova. Exemplo prático, cena concreta e qualidade do texto são conferência editorial de quem produz o lote, porque máquina não mede isso direito.

## Título buscável e clicável

Regra ordenada pelo Fome em 02/jan/2027, focado na dor sempre, a partir da documentação do Google sobre link de título. Como o Google lê título, em linguagem simples: o título que aparece no resultado é montado automaticamente de várias fontes, o elemento title da página, o título visual principal, o H1, a og:title e outros textos da página. O Google pede título descritivo e conciso, distinto em cada página, sem excesso de palavra-chave, sem texto repetido ou padronizado, com marca curta e título principal claro. Não há limite oficial de tamanho, mas o Google corta o título para caber na largura do aparelho. Título vago, repetido, desatualizado ou que não reflete o conteúdo pode ser reescrito pelo Google com outro texto da página. O título do resultado é muitas vezes a informação principal que a pessoa usa para decidir o clique, então título bom é o que nomeia a dor de quem busca e promete só o que o texto entrega.

- **Título nasce da busca provável do tema.** Palavra de dor nas primeiras 8 palavras, quando natural, para a pessoa reconhecer a própria dor antes do corte da tela: procrastinação, constância, hábito, celular, sono, dívida, treino, rotina e as outras dores do tema.
- **Intenção clara.** Como, por que, o que fazer, erro, plano, checklist, guia, passo a passo, sinais ou pergunta honesta. Quem lê sabe o que vai encontrar.
- **Especificidade concreta.** Situação, prazo ou número só quando o texto entrega de verdade. Checklist, plano de 7 dias e passo a passo no título precisam existir no corpo.
- **Curiosidade honesta, sem clickbait.** Nada de segredo, truque, milagre, garantido, nunca mais, dinheiro fácil ou rápido, cura, exclamação ou caixa alta. Sem promessa de resultado, dinheiro, cura ou prazo de transformação.
- **Comprimento alvo de 28 a 62 caracteres, ideal de 38 a 58.** A página do blog acrescenta a marca ao title, e o Google corta para caber no celular. Dor no começo, marca curta no fim quando couber, nunca ocupando o lugar da dor.
- **Um título por intenção.** A trava de gêmeo continua valendo, título repetido ou padronizado reprova.
- **Marca águia fora do título na maioria das vezes,** dentro do teto de 2 em cada 10. Águia entra no corpo e na assinatura, não precisa estar no título para a página ser da marca.
- **Título corresponde ao corpo.** H1 e title coerentes, subtítulo e resumo reforçando a mesma dor com outras palavras, sem repetir o título palavra por palavra. Resumo igual ao título reprova.
- A checagem objetiva vive em `auditar_titulo_buscavel`, chamada por `auditar_post`: comprimento, palavra de dor presente e cedo, intenção clara, promessa proibida, clickbait óbvio, excesso de palavra-chave, número e marcador conferidos no corpo e resumo reforçando a dor. Título fora disso reprova com motivo e regenera.

Exemplos, título de marca antigo contra título buscável e clicável novo:

| Tema | Ruim, marca genérica | Bom, dor buscável |
|---|---|---|
| Procrastinação | A Águia Não Espera Sentir Vontade de Voar | Como parar de procrastinar mesmo sabendo o que fazer |
| Constância | A Mentalidade de Águia e a Busca pela Direção Interior | Como ter constância quando a motivação some |
| Celular | A Águia e o Silêncio das Dificuldades | Celular roubando seu foco? 5 ajustes para hoje |
| Sono | A Águia que Precisa Pousar para Voar | Como dormir melhor sem tela até a hora de deitar |
| Dívida | Águia e o Dinheiro: a Prosperidade do Recomeço | Como começar a sair da dívida com pouco dinheiro |
| Treino | A Coragem de Subir: Foco que Transforma | Como manter disciplina no treino nos dias sem vontade |

Fontes da pesquisa: documentação do Google sobre como influenciar links de título, https://developers.google.com/search/docs/appearance/title-link?hl=pt-br, e documentação do Google sobre snippets e meta description, que pede descrição única, específica e fiel à página. Faixa de caracteres, dor no começo e exemplos são prática nossa a partir dessa documentação e do corte no celular, não número oficial do Google. Sem promessa de posição, clique ou venda.

## Artigo novo otimizado sem exceção, fechamento de brechas em 02/jan/2027

Ordem do Fome: novos artigos todos otimizados, títulos de dor pesquisáveis e nada de artigo duplicável gêmeo. Auditoria do gerador fechou as brechas abaixo, todas reprovação com regeneração em todo ciclo, inclusive reserva e fallback:

- **Links internos garantidos:** todo artigo novo sai com pelo menos 2 links contextuais para pilares indexáveis do tema. O gerador seleciona 2 a 3 pilares validados na fonte, existe, não está redirecionado e tem corpo completo, entrega os links prontos no prompt e a auditoria reprova link para página redirecionada, link quebrado, link para o próprio artigo ou menos de 2 links válidos. A lista de redirecionados é lida de `src/lib/seo.ts`, fonte única.
- **Slug conferido:** slug novo que colide com slug existente ou com slug redirecionado reprova na auditoria e regenera. Sem título de dor não nasce artigo: o título de marca de reserva saiu do código, título vazio reprova.
- **Resumo com dor:** resumo entre 80 e 165 caracteres, com palavra de dor pesquisável, reforçando a dor do título com outras palavras, sem clickbait. Resumo genérico, igual ao título ou sem dor reprova.
- **Corpo completo:** mínimo de 2.000 palavras, teto de 3.000, ideal de 2.200 a 2.600. Exemplo prático hipotético nomeado e passo executável hoje sem comprar são obrigatórios em todo formato. Promessa de resultado, dinheiro ou cura e depoimento ou aluno citado reprovam também no corpo. Perguntas frequentes só com 3 a 5 perguntas reais.
- **Número no título:** qualquer número prometido no título precisa existir no corpo, igual a prazo, checklist, plano de 7 dias e passo a passo.
- **Tema saturado pelo título:** a trava de 15 ou mais artigos vale para o tema selecionado e para o tema que o título realmente anuncia. Título que desvia para tema saturado reprova mesmo se a seleção era de dor livre.
- **Trava antigêmeo em todo caminho:** título gêmeo reprova, corpo com similaridade TF-IDF de 0,35 ou mais reprova mesmo com título novo, plural e sinônimo normalizados, tema pausado e saturado reprovam, pool, reserva e fallback só com tema do banco de dor livre, sem tema livre o gerador não publica naquele dia. Auditoria roda em todo ciclo de regeneração, até 15 ciclos, e falha de checagem nunca vira publicação mesmo assim. Limite honesto: nenhuma trava garante zero gêmeo para sempre, garantia absoluta seria promessa falsa. O que existe é trava automática testada contra o blog inteiro, incluindo redirecionados.
