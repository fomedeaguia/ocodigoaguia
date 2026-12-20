# App Código Águia público, branch app/codigo-aguia

Rota do aluno: `/app`. Rota invisível do Kiwify: `POST /api/kiwify-webhook`.
O site de vendas, o blog, o preço e o checkout não mudam. O Worker só
intercepta `/app`, `/api/app/*` e `/api/kiwify-webhook` em `src/server.ts`.

## Acesso do aluno, e-mail da compra com confirmação

Ordem do Fome em 20/dez/2026: nada de código da Kiwify nem número do
pedido. O aluno entra com o e-mail usado na compra.

1. Aluno informa o e-mail da compra em `/app`.
2. Sistema confere compra ativa daquele e-mail no banco de alunos.
   E-mail sem compra ativa recebe a mesma resposta genérica, sem confirmar
   se o e-mail existe ou comprou.
3. Com compra ativa, sistema envia código de confirmação de 6 dígitos para
   o e-mail. Código vale 10 minutos, máximo de 5 tentativas, uso único.
4. Só depois da confirmação o app libera sessão de 30 dias. Reembolso,
   chargeback ou cancelamento revogam a compra e cortam a sessão.

Envio real ligado em 20/dez/2026: Resend com domínio
ocodigoaguia.com.br verificado, remetente app@ocodigoaguia.com.br,
segredo `RESEND_API_KEY` no Worker. Em prévia local,
`APP_EMAIL_DEBUG=1` mostra o código de teste na tela e declara que não
houve envio real. Nunca ligar `APP_EMAIL_DEBUG` em produção.

## O que já funciona

- Entrada só por e-mail da compra com código de confirmação no e-mail.
- Frase do dia como check-in, plano do dia com decisão, corte de foco,
  execução e hora obrigatórios, plano vazio não salva.
- Plano se, então com gatilho pessoal, os dois lados obrigatórios.
- Progresso com dias feitos e evolução Pombo até Águia-real.
- Livro completo com os 12 capítulos para aluno logado ativo, texto em
  armazenamento privado do Worker, nunca no repositório público.
- Tela Criador, só com sessão válida de fomedeaguia@gmail.com: campo de
  arquivo para importar o JSON privado `codigo-aguia-capitulos.json` em
  `POST /api/app/admin/book` com a sessão logada, sem exibir o texto.
  Aluno comum não vê a tela e a rota recusa a sessão dele.
- Webhook validando a assinatura oficial do Kiwify: HMAC-SHA1 sobre o corpo
  cru, parâmetro `signature` na query, chave igual ao token do webhook.
  Compra aprovada alimenta o banco de alunos por e-mail e pedido, reenvio
  não duplica, reembolso, chargeback e cancelamento revogam.
- Importação do banco de alunos pelo dono em `POST /api/app/admin/import`,
  com segredo do dono, para subir compradores antigos baixados do Kiwify
  por e-mail, nome, pedido e situação. Sem esse passo, comprador antigo
  não tem compra ativa no banco e não recebe código.

## Para ligar de verdade, nesta ordem


1. Criar o banco D1 na Cloudflare e ligar o binding `DB` no Worker.
   Sem D1, o app roda em memória efêmera, só para prévia.
2. Ligar o envio de e-mail: conta no Resend, domínio ocodigoaguia.com.br
   verificado, segredo `RESEND_API_KEY` e variável `APP_EMAIL_FROM` no
   Worker. Testar recebimento real antes de anunciar.
3. Guardar os demais segredos no Worker, nunca no código:
   `KIWIFY_WEBHOOK_TOKEN` com o mesmo token cadastrado no webhook do Kiwify
   e `APP_OWNER_SECRET` para importação e emissão manual.
4. Importar o banco de alunos baixado do Kiwify e testar em prévia com
   `scripts/test-app.mjs`.
5. Só com aprovação do Fome: publicar e cadastrar no Kiwify a URL
   `https://ocodigoaguia.com.br/api/kiwify-webhook`, eventos compra
   aprovada, compra reembolsada e chargeback, com token longo e aleatório.
   Na área de membros, deixar a instrução apontando para
   ocodigoaguia.com.br/app, entrar com o e-mail da compra.

## Teste local ou de prévia

```sh
# Worker local com código de teste na prévia, sem envio real:
npx wrangler dev --port 8787 \
  --var KIWIFY_WEBHOOK_TOKEN:token-de-teste \
  --var APP_OWNER_SECRET:segredo-de-teste \
  --var APP_EMAIL_DEBUG:1

APP_BASE=http://localhost:8787 \
KIWIFY_WEBHOOK_TOKEN=token-de-teste \
APP_OWNER_SECRET=segredo-de-teste \
node scripts/test-app.mjs
```

Status 20/dez/2026: D1 codigo-aguia-app ligado na previa, dominio verificado no Resend, segredos guardados no ambiente de previas e compradores pagos importados. Producao intocada.

Reteste do webhook na previa: no Testar Webhook da Kiwify, o campo token do
formulario precisa ser identico ao segredo KIWIFY_WEBHOOK_TOKEN do Worker,
porque o teste assina com o token preenchido no formulario. Token vazio ou
diferente gera assinatura que nao bate, resposta 401 e nenhum aluno criado.
Falha de assinatura agora fica registrada em app_events como
invalid_signature, sem criar aluno, para o diagnostico nao ficar invisivel.

Webhook de teste na previa estavel da branch, token alinhado ao painel da Kiwify.

Correcao 20/dez/2026: app_events pre-existente no D1 com colunas
divergentes fazia todo insert do webhook lancar excecao, resposta 500,
nenhum evento gravado nem invalid_signature, mesmo com token certo.
O Worker agora detecta a divergencia via PRAGMA e reconstrói a tabela
preservando linhas.

Correcao 20/dez/2026, assinatura: contrato oficial conferido na
documentacao atual da Kiwify, HMAC-SHA1 do corpo cru, signature na
query, token do formulario no Testar Webhook, e o vetor oficial bate
com a implementacao. Mesmo assim o teste na previa caiu em
invalid_signature com token identico, entao o emissor de teste assina
serializacao ou algoritmo diferente do corpo enviado. A validacao
agora le os bytes crus e aceita somente variantes assinadas com o
token: HMAC-SHA1 ou HMAC-SHA256 sobre bytes crus, texto sem espacos
nas pontas, JSON compacto re-serializado ou JSON formatado, signature
na query ou em header x-kiwify-signature. Assinatura ausente ou vazia
nunca passa e token errado recusa em qualquer formato. Falha grava
sigfail com o tamanho da assinatura recebida: s0 ausente, s40 SHA1
que nao bateu, s64 SHA256 que nao bateu.

Reteste exato na previa estavel, depois do build novo desta branch:
1. Na Kiwify, Testar Webhook, evento compra aprovada, campo token
   identico ao segredo KIWIFY_WEBHOOK_TOKEN da base de previas, sem
   aspas e sem espacos. Enviar uma vez.
2. Conferir app_events: order_approved novo e aluno de teste criado.
   Se cair sigfail novo, anotar o sufixo s0, s40 ou s64.
3. Testar Webhook compra reembolsada e depois chargeback, mesmo token.
   Conferir order_refunded e chargeback em app_events. Os dados de
   teste sao ficticios com ids aleatorios: se o order_id dos tres
   envios for diferente, revoked vem falso e isso nao e falha de
   assinatura, o evento gravado e a prova. Revogacao do mesmo pedido
   esta provada no teste local, 30 de 30.
Token do webhook reguardado na base de previas em 20/dez/2026 para reteste.

Layout 20/dez/2026: preto e dourado, botoes adesivos neo-brutalistas, barra inferior com Hoje, Desafio, Livro e Progresso, aves desenhadas em adesivo de Pombo ate Aguia-real. Navegacao livre entre abas mesmo sem plano do dia feito. Plano vazio continua nao salvando, na tela e no servidor.

Order bumps no app 20/dez/2026: Kit de Validacao Rapida R$7,90 e Planilha Financeira da Aguia R$9,90 entram pelo e-mail da compra e ficam marcados em app_entitlements, migracao 0003. Compra aprovada com bump libera o app e marca o bump, bump sozinho tambem entra. Reembolso do bump revoga so o bump, reembolso do principal revoga tudo. Aba Livro mostra Seus extras com o bump liberado. Conteudo dos bumps nao foi inventado nem copiado para o repositorio publico.

Reteste pelo navegador em 20/dez/2026 com segredo reguardado, excluido e recriado na base de previas.

Senha do app 20/dez/2026: no primeiro acesso, depois do codigo por e-mail, o aluno pode criar senha, sem travar quem pular. Depois entra com e-mail e senha, inclusive comprador de order bump. Senha guardada so com hash PBKDF2-HMAC-SHA256, salt por aluno e 100 mil iteracoes, em app_passwords, migracao 0004, nunca texto puro. Codigo por e-mail segue como recuperacao e permite trocar a senha. Sessao de senha so troca informando a senha atual. Erro de login tem mensagem generica, com trava apos 5 tentativas. Reembolso que revoga todo o acesso apaga senha, sessoes e codigo pendente do e-mail.

Conteudo e redes sociais 20/dez/2026, aprovados pelo Fome: botoes no
topo do app, sem mudar a barra inferior Hoje, Desafio, Livro e
Progresso. Conteudo junta Blog e Publicados. Blog le o RSS oficial
https://ocodigoaguia.com.br/rss.xml no servidor, lista titulo, data,
categoria, busca e resumo no app, com link para o artigo completo no
site. Publicados mostra Instagram, TikTok e YouTube com links
conferidos em 19 e 20/dez/2026, data quando confirmada, data nao
confirmada declarada quando nao, e ultima atualizacao. O dono atualiza
a lista em POST /api/app/admin/published com segredo do dono, gravando
em app_published_items, migracao 0005. Redes sociais com links
oficiais @fomedeaguia: Instagram, TikTok, YouTube, X e Substack.
Navegacao livre, sem plano do dia travando Conteudo ou redes.

Linguagem do aluno 20/dez/2026: nenhuma tela visivel ao aluno mostra
termo tecnico de compra. A aba Livro mostra Seus extras e Quem
comprou um extra entra pelo mesmo e-mail, mantendo os nomes Kit de
Validacao Rapida e Planilha Financeira da Aguia.

Comprar dentro do app 20/dez/2026: tela de entrada mostra Comprar
O Codigo Aguia, R$29,90, levando ao site oficial
ocodigoaguia.com.br, sem link novo inventado. Extra nao liberado
mostra botao de compra do extra pelo site oficial, Kit de Validacao
Rapida R$7,90 e Planilha Financeira da Aguia R$9,90. Quem ja tem
principal ou extra liberado nao ve cobranca repetida do que ja tem.
Principal nao liberado na aba Livro tambem mostra a compra.

Versao aprovada reproduzida 20/dez/2026, correcao do Fome: Blog,
Publicados, Redes sociais e Conta separados no topo, sem juntar em
Conteudo. Embaixo Hoje, Desafio, Livro e Progresso. Plano se, entao
dentro do Hoje, frase diaria como check-in, desafio de 7 dias,
capitulos, evolucao Pombo ate Aguia-real em adesivo. Conta com senha,
notificacoes com tres interruptores manuais, frase, plano e artigo,
hora escolhivel, permissao so ao salvar ligado, banner no Hoje,
aviso do aparelho com permissao e arquivo de calendario. Limite
declarado na tela: aviso com app fechado depende do app nas lojas.
Leitura completa entrou depois, so para aluno logado, sem copiar o
PDF para o repositorio publico. Somados depois: senha, extras sem termo tecnico, comprar
dentro do app e navegacao livre sem plano do dia.

Redes sociais 20/dez/2026: aba mostra sempre o ultimo post conferido
do Instagram, TikTok e YouTube do @fomedeaguia, com data quando
confirmada, link e ultima atualizacao. Sem item conferido da rede,
a API devolve post nulo e a tela mostra Indisponivel agora, nunca
post inventado nem zero fingido.

Leitura completa no app 20/dez/2026, aprovada pelo Fome: aba Livro
abre o capitulo e le dentro do app, so aluno logado ativo com
O Codigo Aguia, com marcacao de lido e anotacao por capitulo.
Texto completo nunca vai para o repositorio publico nem para rota
publica. Ele mora em app_book_chapters, armazenamento privado
ligado ao Worker, migracao 0006, servido em
GET /api/app/book/chapter so com sessao valida. Sem login responde
401, extra sozinho responde 403, reembolso corta sessao e leitura.
Importacao so pelo dono em POST /api/app/admin/book com segredo do
dono. Extrair do PDF dele fora do repo com
scripts/extract-book.py e importar com scripts/import-book.mjs,
JSON privado fora do repositorio, nunca commitar esse arquivo.

Correcao 20/dez/2026, livro e extras clicaveis: criador
fomedeaguia@gmail.com e aluno ativo importado da area de membros leem
o ebook dentro do app mesmo sem registro de compra por item, sem
botao de comprar o ebook dentro do app para quem ja tem acesso.
Comprar dentro do app, logado, e so extra nao liberado, Kit de
Validacao Rapida e Planilha Financeira da Aguia, clicavel para o
site oficial. Extra liberado tambem e clicavel, abre no app pelo
GET /api/app/extra e declara o limite honesto enquanto o arquivo do
extra nao subir para o app, entrega segue na area de membros. Quem
comprou so extra segue sem ler o livro. Importacao dos 12 capitulos
aceita segredo do dono ou sessao valida do criador logado em
POST /api/app/admin/book, para o arquivo privado e o segredo nao
precisarem se encontrar. Ate importar, producao segue 0 de 12 e a
tela declara acesso liberado com capitulos sendo liberados.
