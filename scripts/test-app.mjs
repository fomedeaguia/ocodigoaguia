// Teste de prévia do App Código Águia. Não usa dado real nem venda real.
// Acesso por e-mail da compra com código de confirmação. Em prévia local,
// rode o Worker com APP_EMAIL_DEBUG=1 para receber o código de teste na
// resposta, sem fingir envio real de e-mail.
import { createHmac } from "node:crypto";

const base = process.env.APP_BASE ?? "http://localhost:8787";
const token = process.env.KIWIFY_WEBHOOK_TOKEN ?? "token-de-teste";
const owner = process.env.APP_OWNER_SECRET ?? "segredo-de-teste";
const orderId = `teste-${Date.now()}`;
const email = "aluno.teste@example.com";

function check(name, ok, extra = "") {
  console.log(`${ok ? "OK " : "FALHA"} ${name} ${extra}`);
  if (!ok) process.exitCode = 1;
}

async function post(path, body, headers = {}) {
  const res = await fetch(`${base}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
  return { status: res.status, data: await res.json().catch(() => ({})) };
}

async function webhook(payload) {
  const body = JSON.stringify(payload);
  const signature = createHmac("sha1", token).update(body).digest("hex");
  const res = await fetch(`${base}/api/kiwify-webhook?signature=${signature}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body,
  });
  return { status: res.status, data: await res.json().catch(() => ({})) };
}

// Envio cru para provar os formatos que o botão Testar Webhook pode
// assinar: corpo formatado assinado como compacto, quebra de linha no
// fim, HMAC-SHA256, assinatura em header e payload realista completo.
async function webhookRaw(body, { signBody = body, algo = "sha1", header = false, signToken = token } = {}) {
  const signature = createHmac(algo, signToken).update(signBody).digest("hex");
  const res = await fetch(
    header ? `${base}/api/kiwify-webhook` : `${base}/api/kiwify-webhook?signature=${signature}`,
    {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(header ? { "x-kiwify-signature": signature } : {}),
      },
      body,
    },
  );
  return { status: res.status, data: await res.json().catch(() => ({})) };
}

function realisticPayload(suffix, eventType, status) {
  return {
    order_id: `${orderId}-${suffix}`,
    order_ref: "REFTESTE",
    order_status: status,
    webhook_event_type: eventType,
    product_type: "membership",
    payment_method: "pix",
    store_id: "loja-teste",
    created_at: "2026-12-20T10:28:00.000Z",
    updated_at: "2026-12-20T10:28:00.000Z",
    approved_date: "2026-12-20T10:28:00.000Z",
    Product: { product_id: "produto-teste", product_name: "O Código Águia" },
    Customer: {
      full_name: "John Doe",
      email: `${suffix}@example.com`,
      mobile: "+5511999999999",
      CPF: "00000000000",
    },
    Commissions: { charge_amount: 2990, product_base_price: 2990, kiwify_fee: 0, commissioned_stores: [] },
    TrackingParameters: { src: null, sck: null, utm_source: null, utm_medium: null, utm_campaign: null },
  };
}

const appPage = await fetch(`${base}/app`);
const appHtml = await appPage.text();
check(
  "GET /app abre com entrada por e-mail",
  appPage.status === 200 && appHtml.includes("E-mail usado na compra") && !appHtml.includes("Número do pedido"),
);
check(
  "abas Hoje Desafio Livro Progresso navegáveis e livres",
  ["hoje", "desafio", "livro", "progresso"].every(
    (t) => appHtml.includes(`data-tab="${t}"`) && appHtml.includes(`id="panel-${t}"`),
  ) &&
    appHtml.includes("function showTab") &&
    appHtml.includes("addEventListener") &&
    !appHtml.includes("disabled") &&
    appHtml.includes("nunca trava o app"),
);
check(
  "layout preto e dourado com aves desenhadas em adesivo",
  appHtml.includes("hero-bird") &&
    appHtml.includes("desenhado em adesivo") &&
    appHtml.includes("Águia-real") &&
    appHtml.includes("box-shadow:7px 7px 0 var(--gold)"),
);

const unknown = await post("/api/app/email/request", { email: "ninguem@example.com" });
check(
  "e-mail sem compra recebe resposta genérica, sem confirmar existência",
  unknown.status === 200 && !unknown.data.debugCode && unknown.data.message.includes("Se esse e-mail"),
);

const noSession = await fetch(`${base}/api/app/state`);
check("sem sessão não entra", noSession.status === 401);

const badSig = await fetch(`${base}/api/kiwify-webhook?signature=errada`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ order_id: orderId, order_status: "paid", webhook_event_type: "order_approved" }),
});
check("assinatura errada recusa", badSig.status === 401);

const approved = await webhook({
  order_id: orderId,
  order_status: "paid",
  webhook_event_type: "order_approved",
  Customer: { email, full_name: "Aluno Teste" },
});
check("compra simulada alimenta banco de alunos", approved.status === 200 && approved.data.created === true);

const resent = await webhook({
  order_id: orderId,
  order_status: "paid",
  webhook_event_type: "order_approved",
  Customer: { email, full_name: "Aluno Teste" },
});
check("reenvio não duplica", resent.status === 200 && resent.data.duplicated === true);

const imported = await post(
  "/api/app/admin/import",
  { students: [{ email: "importado@example.com", name: "Importado", orderId: `${orderId}-imp` }, { email: "invalido" }] },
  { "x-owner-secret": owner },
);
check("importação do banco de alunos pelo dono", imported.status === 200 && imported.data.imported === 1 && imported.data.skipped === 1);

const request = await post("/api/app/email/request", { email: "Aluno.Teste@Example.com" });
check(
  "e-mail da compra pede código, prévia declara sem envio real",
  request.status === 200 && /^\d{6}$/.test(request.data.debugCode ?? "") && request.data.delivery === "preview-debug",
  `emailConfigured=${request.data.emailConfigured}`,
);
const confirmCode = request.data.debugCode;

const wrong = await post("/api/app/email/verify", { email, code: confirmCode === "000000" ? "111111" : "000000" });
check("código de confirmação errado recusa", wrong.status === 401);

const verify = await post("/api/app/email/verify", { email, code: confirmCode });
check("confirmação certa libera sessão", verify.status === 200 && Boolean(verify.data.session));
const session = verify.data.session;
const auth = { "x-student-session": session };

const reuse = await post("/api/app/email/verify", { email, code: confirmCode });
check("código de confirmação não reutiliza", reuse.status === 401);

const emptyDay = await post("/api/app/day", {}, auth);
check("plano vazio não salva", emptyDay.status === 400);

const day = await post(
  "/api/app/day",
  {
    checkin: true,
    decision: "Terminar a tarefa principal",
    focusCut: "Celular longe até meio-dia",
    execution: "Uma hora de trabalho profundo",
    time: "09:00",
  },
  auth,
);
check("dia completo salva", day.status === 200);

const state = await fetch(`${base}/api/app/state`, { headers: auth });
const stateData = await state.json().catch(() => ({}));
check(
  "estado traz frase, capítulos e progresso",
  state.status === 200 && Boolean(stateData.frase) && stateData.chapters?.length === 12 && stateData.progress?.diasFeitos >= 1,
  `storage=${stateData.storage}`,
);

// Order bumps: principal com Kit, reembolso só do Kit mantém acesso,
// bump sozinho entra pelo e-mail, reembolso do principal revoga tudo.
async function loginAs(emailToLogin) {
  const req = await post("/api/app/email/request", { email: emailToLogin });
  if (!req.data.debugCode) return { req, session: null, state: null };
  const ver = await post("/api/app/email/verify", { email: emailToLogin, code: req.data.debugCode });
  const sess = ver.data.session;
  const st = sess
    ? await (await fetch(`${base}/api/app/state`, { headers: { "x-student-session": sess } })).json()
    : null;
  return { req, session: sess, state: st };
}
const bumpOrder = `${orderId}-com-kit`;
const withKit = await webhook({
  order_id: bumpOrder,
  order_status: "paid",
  webhook_event_type: "order_approved",
  Customer: { email: "com.kit@example.com", full_name: "Com Kit" },
  products: [
    { product_name: "O Código Águia", price: 2990 },
    { product_name: "Kit de Validação Rápida", price: 790, is_order_bump: true },
  ],
});
check(
  "compra aprovada com bump libera app e marca o bump",
  withKit.status === 200 && withKit.data.bumps?.includes("kit-validacao-rapida"),
);
const kitLogin = await loginAs("com.kit@example.com");
check(
  "comprador com bump entra e vê Kit liberado, Planilha não",
  Boolean(kitLogin.session) &&
    kitLogin.state.bumps.find((b) => b.key === "kit-validacao-rapida")?.owned === true &&
    kitLogin.state.bumps.find((b) => b.key === "planilha-financeira-aguia")?.owned === false,
);
const kitRefund = await webhook({
  order_id: bumpOrder,
  order_status: "refunded",
  webhook_event_type: "order_refunded",
  Customer: { email: "com.kit@example.com" },
  Product: { product_name: "Kit de Validação Rápida" },
});
check("reembolso do bump revoga só o bump", kitRefund.status === 200 && kitRefund.data.scope === "bump");
const kitAfter = await fetch(`${base}/api/app/state`, {
  headers: { "x-student-session": kitLogin.session },
});
const kitAfterData = await kitAfter.json().catch(() => ({}));
check(
  "após reembolso do bump, principal segue com acesso e Kit cai",
  kitAfter.status === 200 &&
    kitAfterData.bumps.find((b) => b.key === "kit-validacao-rapida")?.owned === false,
);
const bumpOnly = await webhook({
  order_id: `${orderId}-so-planilha`,
  order_status: "paid",
  webhook_event_type: "order_approved",
  Customer: { email: "so.planilha@example.com", full_name: "Só Planilha" },
  Product: { product_name: "Planilha Financeira da Águia" },
  Commissions: { charge_amount: 990 },
});
check(
  "bump sozinho libera acesso ao app",
  bumpOnly.status === 200 && bumpOnly.data.bumps?.includes("planilha-financeira-aguia"),
);
const planilhaLogin = await loginAs("so.planilha@example.com");
check(
  "comprador só de bump entra pelo e-mail e vê Planilha liberada",
  Boolean(planilhaLogin.session) &&
    planilhaLogin.state.bumps.find((b) => b.key === "planilha-financeira-aguia")?.owned === true,
);
const planilhaRefund = await webhook({
  order_id: `${orderId}-so-planilha`,
  order_status: "refunded",
  webhook_event_type: "order_refunded",
  Customer: { email: "so.planilha@example.com" },
  Product: { product_name: "Planilha Financeira da Águia" },
});
const planilhaAfter = await fetch(`${base}/api/app/state`, {
  headers: { "x-student-session": planilhaLogin.session },
});
check(
  "reembolso do bump sozinho corta o acesso",
  planilhaRefund.data.scope === "bump" && planilhaAfter.status === 403,
);
const tudoOrder = `${orderId}-tudo`;
await webhook({
  order_id: tudoOrder,
  order_status: "paid",
  webhook_event_type: "order_approved",
  Customer: { email: "tudo@example.com", full_name: "Tudo" },
  products: [
    { product_name: "O Código Águia", price: 2990 },
    { product_name: "Planilha Financeira da Águia", price: 990, is_order_bump: true },
  ],
});
const tudoLogin = await loginAs("tudo@example.com");
const tudoRefund = await webhook({
  order_id: tudoOrder,
  order_status: "refunded",
  webhook_event_type: "order_refunded",
  Customer: { email: "tudo@example.com" },
  Product: { product_name: "O Código Águia" },
});
const tudoAfter = await fetch(`${base}/api/app/state`, {
  headers: { "x-student-session": tudoLogin.session },
});
const tudoRequest = await post("/api/app/email/request", { email: "tudo@example.com" });
check(
  "reembolso do principal revoga tudo, bump junto",
  tudoRefund.data.scope === "all" && tudoAfter.status === 403 && !tudoRequest.data.debugCode,
);

const refund = await webhook({ order_id: orderId, order_status: "refunded", webhook_event_type: "order_refunded" });
check("reembolso revoga", refund.status === 200 && refund.data.revoked === true);

const afterRefund = await fetch(`${base}/api/app/state`, { headers: auth });
check("sessão revogada após reembolso", afterRefund.status === 403);

const requestAfterRefund = await post("/api/app/email/request", { email });
check(
  "e-mail revogado não recebe código, resposta genérica",
  requestAfterRefund.status === 200 && !requestAfterRefund.data.debugCode,
);

// Segundo formato possível do teste da Kiwify: payload aninhado em data,
// evento com nome do gatilho em português e e-mail fora de Customer.
const nested = await webhook({
  data: {
    order_id: `${orderId}-aninhado`,
    order_status: "paid",
    webhook_event_type: "compra_aprovada",
    customer_email: "aninhado@example.com",
    customer_name: "Aluno Aninhado",
  },
});
check("payload aninhado com evento em português cria aluno", nested.status === 200 && nested.data.created === true);

const nestedRefund = await webhook({
  order_id: `${orderId}-aninhado`,
  order_status: "chargedback",
  webhook_event_type: "chargeback",
});
check("chargeback revoga aluno do payload aninhado", nestedRefund.status === 200 && nestedRefund.data.revoked === true);

// Formatos de assinatura do emissor de teste, todos exigindo o token.
const prettyPayload = realisticPayload("formatado", "order_approved", "paid");
const pretty = await webhookRaw(JSON.stringify(prettyPayload, null, 2), {
  signBody: JSON.stringify(prettyPayload),
});
check(
  "payload realista formatado assinado como compacto cria aluno",
  pretty.status === 200 && pretty.data.created === true,
);

const newlinePayload = realisticPayload("quebra", "order_approved", "paid");
const newline = await webhookRaw(`${JSON.stringify(newlinePayload)}\n`, {
  signBody: JSON.stringify(newlinePayload),
});
check("corpo com quebra de linha assinado sem ela cria aluno", newline.status === 200 && newline.data.created === true);

const sha256Payload = realisticPayload("sha256", "order_approved", "paid");
const sha256 = await webhookRaw(JSON.stringify(sha256Payload), { algo: "sha256" });
check("HMAC-SHA256 com o token cria aluno", sha256.status === 200 && sha256.data.created === true);

const headerPayload = realisticPayload("header", "order_approved", "paid");
const headerSig = await webhookRaw(JSON.stringify(headerPayload), { header: true });
check("assinatura em header cria aluno", headerSig.status === 200 && headerSig.data.created === true);

const accentPayload = realisticPayload("acentos", "order_approved", "paid");
accentPayload.Customer.full_name = "João Águia https://example.com/a";
const accentBody = JSON.stringify(accentPayload).replaceAll("/", "\\/");
const accent = await webhookRaw(accentBody, { signBody: JSON.stringify(accentPayload) });
check(
  "corpo com barra escapada assinado re-serializado cria aluno",
  accent.status === 200 && accent.data.created === true,
);

const noSig = await fetch(`${base}/api/kiwify-webhook`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify(realisticPayload("semsig", "order_approved", "paid")),
});
check("assinatura ausente recusa", noSig.status === 401);

const wrongTokenPayload = realisticPayload("tokerrado", "order_approved", "paid");
const wrongToken = await webhookRaw(JSON.stringify(wrongTokenPayload, null, 2), {
  signBody: JSON.stringify(wrongTokenPayload),
  signToken: "token-errado",
});
check("token errado recusa em qualquer formato", wrongToken.status === 401);

// Reembolso e chargeback realistas sobre o mesmo pedido da aprovada.
const prettyRefund = await webhook(realisticPayload("formatado", "order_refunded", "refunded"));
check("reembolso realista revoga", prettyRefund.status === 200 && prettyRefund.data.revoked === true);

const sha256Chargeback = await webhook(realisticPayload("sha256", "chargeback", "chargedback"));
check("chargeback realista revoga", sha256Chargeback.status === 200 && sha256Chargeback.data.revoked === true);

const home = await fetch(`${base}/`);
const homeText = await home.text();
check("página de vendas intacta", home.status === 200 && homeText.includes("29,90"));

const blog = await fetch(`${base}/blog`);
check("blog intacto", blog.status === 200);
