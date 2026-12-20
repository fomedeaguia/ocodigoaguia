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

Limite declarado: o envio real de e-mail ainda não está ligado. O fluxo
está pronto para o Resend, com segredo `RESEND_API_KEY` e variável
`APP_EMAIL_FROM` de remetente verificado no domínio. Em prévia local,
`APP_EMAIL_DEBUG=1` mostra o código de teste na tela e declara que não
houve envio real. Nunca ligar `APP_EMAIL_DEBUG` em produção.

## O que já funciona

- Entrada só por e-mail da compra com código de confirmação no e-mail.
- Frase do dia como check-in, plano do dia com decisão, corte de foco,
  execução e hora obrigatórios, plano vazio não salva.
- Plano se, então com gatilho pessoal, os dois lados obrigatórios.
- Progresso com dias feitos e evolução Pombo até Águia-real.
- Livro com os 12 capítulos para aluno logado. Texto completo segue na área
  de membros da compra, não é copiado para o repositório público.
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
preservando linhas. Reteste na previa estavel apos o build novo:
Testar Webhook compra aprovada, depois reembolso e chargeback, token
do formulario identico ao segredo da base de previas. Esperado:
app_events ganha order_approved, order_refunded e chargeback, aluno
de teste criado na aprovada e revogado nos outros dois.
Token do webhook reguardado na base de previas em 20/dez/2026 para reteste.
