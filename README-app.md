# App Código Águia público, branch app/codigo-aguia

Rota do aluno: `/app`. Rota invisível do Kiwify: `POST /api/kiwify-webhook`.
O site de vendas, o blog, o preço e o checkout não mudam. O Worker só
intercepta `/app`, `/api/app/*` e `/api/kiwify-webhook` em `src/server.ts`.

## O que já funciona

- Entrada só com código de aluno. Código errado recusa, código revogado corta.
- Comprador resgata o próprio código em /app com e-mail da compra e número do pedido.
- Frase do dia como check-in, plano do dia com decisão, corte de foco,
  execução e hora obrigatórios, plano vazio não salva.
- Plano se, então com gatilho pessoal, os dois lados obrigatórios.
- Progresso com dias feitos e evolução Pombo até Águia-real.
- Livro com os 12 capítulos para aluno logado. Texto completo segue na área
  de membros da compra, não é copiado para o repositório público.
- Webhook validando a assinatura oficial do Kiwify: HMAC-SHA1 sobre o corpo
  cru, parâmetro `signature` na query, chave igual ao token do webhook.
  Compra aprovada cria um código só por pedido, reenvio não duplica,
  reembolso, chargeback e cancelamento revogam.

## Para ligar de verdade, nesta ordem

1. Criar o banco D1 na Cloudflare e ligar o binding `DB` no Worker.
   Sem D1, o app roda em memória efêmera, só para prévia.
2. Guardar os segredos no Worker, nunca no código:
   `KIWIFY_WEBHOOK_TOKEN` com o mesmo token cadastrado no webhook do Kiwify
   e `APP_OWNER_SECRET` para emissão manual de código.
3. Testar em prévia com `scripts/test-app.mjs`.
4. Só com aprovação do Fome: publicar e cadastrar no Kiwify a URL
   `https://ocodigoaguia.com.br/api/kiwify-webhook`, eventos compra
   aprovada, compra reembolsada e chargeback, com token longo e aleatório.
5. Entrega do código ao comprador: resolvida no próprio /app. Quem comprou
   informa o e-mail da compra e o número do pedido que vem no e-mail da
   Kiwify, e o app mostra o código dele, só se a compra estiver ativa.
   E-mail errado recusa sem confirmar se o pedido existe, reembolso corta
   o resgate. Na área de membros, deixar a instrução apontando para
   ocodigoaguia.com.br/app. Não anunciar antes da prévia testada.

## Teste local ou de prévia

```sh
APP_BASE=http://localhost:8787 \
KIWIFY_WEBHOOK_TOKEN=token-de-teste \
APP_OWNER_SECRET=segredo-de-teste \
node scripts/test-app.mjs
```
