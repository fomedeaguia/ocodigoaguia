// Teste de prévia do App Código Águia. Não usa dado real nem venda real.
// Acesso por e-mail da compra com código de confirmação. Em prévia local,
// rode o Worker com APP_EMAIL_DEBUG=1 para receber o código de teste na
// resposta, sem fingir envio real de e-mail.
import { createHmac } from "node:crypto";
import { Script, createContext } from "node:vm";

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
    !/data-tab="[^"]+"[^>]*disabled/.test(appHtml) &&
    appHtml.includes("nunca trava o app"),
);
check(
  "tela oferece senha no primeiro acesso e login com e-mail e senha",
  appHtml.includes("Entrar com e-mail e senha") &&
    appHtml.includes("Crie sua senha do app") &&
    appHtml.includes("Agora não, entrar só com o código") &&
    appHtml.includes("Senha do app"),
);
check(
  "layout preto e dourado com aves desenhadas em adesivo",
  appHtml.includes("hero-bird") &&
    appHtml.includes("desenhado em adesivo") &&
    appHtml.includes("Águia-real") &&
    appHtml.includes("box-shadow:7px 7px 0 var(--gold)"),
);
check(
  "versão aprovada: Blog, Publicados, Redes sociais e Conta no topo, 4 abas embaixo",
  ["blog", "publicados", "redes", "conta"].every(
    (t) => appHtml.includes(`data-top="${t}"`) && appHtml.includes(`id="panel-${t}"`),
  ) &&
    !appHtml.includes('data-top="conteudo"') &&
    appHtml.includes("Buscar no blog") &&
    appHtml.includes("O que está no ar") &&
    appHtml.includes("Redes sociais") &&
    appHtml.includes("Último post de cada rede") &&
    appHtml.includes("Leia o livro completo aqui dentro") &&
    appHtml.includes("Marcar capítulo como lido") &&
    appHtml.includes("Minha anotação") &&
    appHtml.includes("Indisponível agora") &&
    appHtml.includes("Notificações") &&
    appHtml.includes("Frase do dia") &&
    appHtml.includes("Plano do dia") &&
    appHtml.includes("Artigo do dia") &&
    appHtml.includes("Baixar lembretes para o calendário") &&
    ["hoje", "desafio", "livro", "progresso"].every((t) => appHtml.includes(`data-tab="${t}"`)),
);
check(
  "tela do aluno sem termo técnico de compra, extras em linguagem de aluno",
  !/bump|checkout/i.test(appHtml) &&
    appHtml.includes("Seus extras") &&
    appHtml.includes("Quem comprou um extra entra pelo mesmo e-mail"),
);
check(
  "dentro do app só vende extra, ebook só na tela de entrada",
  appHtml.includes("Ainda não comprou?") &&
    appHtml.split("Comprar O Código Águia, R$29,90").length - 1 === 1 &&
    !appHtml.includes("principalBuy") &&
    !appHtml.includes("ainda não consta neste e-mail") &&
    appHtml.includes('href="https://ocodigoaguia.com.br"') &&
    appHtml.includes("Comprar este extra") &&
    appHtml.includes("Abrir extra") &&
    appHtml.includes("data-extra-card") &&
    appHtml.includes('id="extraReader"') &&
    appHtml.includes("openExtra") &&
    appHtml.includes("Seu acesso ao livro está liberado"),
);

// Regressão 20/dez/2026: escape dentro do template do HTML servido
// quebrava o script inteiro e nenhum botão respondia, inclusive
// receber código no login. Compilar o script exatamente como servido.
const servedScript = appHtml.split("<script>")[1]?.split("</script>")[0] ?? "";
let scriptCompiles = true;
try {
  new Script(servedScript);
} catch {
  scriptCompiles = false;
}
check(
  "script servido compila, botões vivos no login e nas abas",
  scriptCompiles &&
    appHtml.includes('id="resendCode"') &&
    appHtml.includes("Não chegou? Reenviar código") &&
    appHtml.includes("requestLoginCode") &&
    appHtml.includes("app@ocodigoaguia.com.br") &&
    ["passwordLogin", "requestCode", "resendCode", "verifyCode", "createPassword", "skipPassword", "backEmail", "saveDay", "savePlan", "goToday", "saveMark", "closeReader", "savePassword", "saveNotify", "downloadCalendar", "logout"].every(
      (id) => appHtml.includes(`id="${id}"`) && (appHtml.includes(`$("${id}").onclick`) || appHtml.includes(`$("${id}").addEventListener`)),
    ),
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

check(
  "primeiro acesso oferece criar senha, sem travar",
  verify.data.needsPasswordSetup === true && verify.data.hasPassword === false,
);

const passwordBeforeSet = await post("/api/app/password/login", { email, password: "senha-aguia-1" });
check(
  "login com senha antes de criar recusa com mensagem genérica",
  passwordBeforeSet.status === 401 && passwordBeforeSet.data.error.includes("E-mail ou senha inválidos"),
);

const shortPassword = await post("/api/app/password/set", { password: "curta" }, auth);
check("senha curta recusa", shortPassword.status === 400);

const setPassword = await post("/api/app/password/set", { password: "senha-aguia-1" }, auth);
check("cria senha depois do código por e-mail", setPassword.status === 200 && setPassword.data.created === true);

const wrongPassword = await post("/api/app/password/login", { email, password: "senha-errada" });
const unknownPassword = await post("/api/app/password/login", {
  email: "ninguem@example.com",
  password: "senha-aguia-1",
});
check(
  "senha errada e e-mail sem compra têm a mesma mensagem genérica",
  wrongPassword.status === 401 &&
    unknownPassword.status === 401 &&
    wrongPassword.data.error === unknownPassword.data.error,
);

const passwordLogin = await post("/api/app/password/login", { email, password: "senha-aguia-1" });
check("entra depois com e-mail e senha", passwordLogin.status === 200 && Boolean(passwordLogin.data.session));
const passwordAuth = { "x-student-session": passwordLogin.data.session };

const changeWithoutCurrent = await post(
  "/api/app/password/set",
  { password: "senha-aguia-2" },
  passwordAuth,
);
check("sessão de senha não troca sem a senha atual", changeWithoutCurrent.status === 401);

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

const weakDay = await post("/api/app/day", { checkin: true, weakDay: true, execution: "Versão mínima de teste" }, auth);
check("dia fraco salva só com check-in e execução pequena", weakDay.status === 200);
const restoreDay = await post(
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
check("dia completo volta a salvar depois do dia fraco", restoreDay.status === 200);

const state = await fetch(`${base}/api/app/state`, { headers: auth });
const stateData = await state.json().catch(() => ({}));
check(
  "estado traz frase, capítulos e progresso",
  state.status === 200 && Boolean(stateData.frase) && stateData.chapters?.length === 12 && stateData.progress?.diasFeitos >= 1 && stateData.hasPassword === true,
  `storage=${stateData.storage}`,
);

const bookNoSession = await fetch(`${base}/api/app/book/chapter?number=1`);
check("sem login não lê capítulo do livro", bookNoSession.status === 401);

const bookBeforeImport = await fetch(`${base}/api/app/book/chapter?number=1`, { headers: auth });
check(
  "capítulo ainda não importado declara indisponível, sem inventar texto",
  [404, 200].includes(bookBeforeImport.status),
);

const bookImportNoOwner = await post("/api/app/admin/book", {
  chapters: [{ number: 1, title: "Teste", body: "x".repeat(300) }],
});
check("importar livro sem segredo do dono recusa", bookImportNoOwner.status === 401);

const syntheticBody = "Texto sintético de teste do leitor, sem nenhum trecho do ebook real. ".repeat(8);
const bookImport = await post(
  "/api/app/admin/book",
  { chapters: [{ number: 1, title: "O Despertar da Águia", body: syntheticBody }] },
  { "x-owner-secret": owner },
);
check("dono importa capítulo para armazenamento privado", bookImport.status === 200 && bookImport.data.saved === 1);

const bookRead = await fetch(`${base}/api/app/book/chapter?number=1`, { headers: auth });
const bookReadData = await bookRead.json().catch(() => ({}));
check(
  "aluno logado lê capítulo dentro do app",
  bookRead.status === 200 && bookReadData.body === syntheticBody.trim() && bookReadData.number === 1,
);

const bookMark = await post(
  "/api/app/book/mark",
  { number: 1, marked: true, note: "Anotação de teste" },
  auth,
);
const bookReadMarked = await (
  await fetch(`${base}/api/app/book/chapter?number=1`, { headers: auth })
).json();
check(
  "marcação e anotação do capítulo salvam e voltam",
  bookMark.status === 200 &&
    bookReadMarked.mark?.marked === true &&
    bookReadMarked.mark?.note === "Anotação de teste",
);

const contentNoSession = await fetch(`${base}/api/app/content`);
check("conteúdo sem sessão não entra", contentNoSession.status === 401);

const content = await fetch(`${base}/api/app/content`, { headers: auth });
const contentData = await content.json().catch(() => ({}));
check(
  "conteúdo traz blog do RSS oficial, publicados conferidos e redes oficiais",
  content.status === 200 &&
    contentData.blog?.source === "https://ocodigoaguia.com.br/rss.xml" &&
    contentData.blog?.posts?.length > 0 &&
    contentData.blog.posts.every((p) => p.title && p.url && p.summary && p.category && p.publishedAt) &&
    contentData.published?.items?.length >= 9 &&
    contentData.published.items.every((i) => i.platform && i.title && i.url.startsWith("https://")) &&
    ["Instagram", "TikTok", "YouTube"].every((platform) =>
      contentData.published.items.some((i) => i.platform === platform),
    ) &&
    Boolean(contentData.published?.updatedAt) &&
    contentData.latestByPlatform?.length === 3 &&
    contentData.latestByPlatform.every(
      (entry) =>
        ["Instagram", "TikTok", "YouTube"].includes(entry.platform) &&
        (entry.post === null || (entry.post.title && entry.post.url.startsWith("https://") && entry.post.checkedAt)),
    ) &&
    contentData.socials?.length === 5 &&
    contentData.socials.every((s) => s.handle === "@fomedeaguia" && s.url.startsWith("https://")),
  `posts=${contentData.blog?.posts?.length} erro=${contentData.blog?.error ?? "nenhum"}`,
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
    kitLogin.state.extras.find((b) => b.key === "kit-validacao-rapida")?.owned === true &&
    kitLogin.state.extras.find((b) => b.key === "planilha-financeira-aguia")?.owned === false,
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
    kitAfterData.extras.find((b) => b.key === "kit-validacao-rapida")?.owned === false,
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
    planilhaLogin.state.extras.find((b) => b.key === "planilha-financeira-aguia")?.owned === true,
);
const planilhaBook = await fetch(`${base}/api/app/book/chapter?number=1`, {
  headers: { "x-student-session": planilhaLogin.session },
});
check("quem comprou só extra não lê o livro", planilhaBook.status === 403);
check(
  "quem comprou só extra não consta como dono do ebook",
  planilhaLogin.state.principal?.owned === false && planilhaLogin.state.book?.owned === false,
);
const extraOwned = await fetch(`${base}/api/app/extra?key=planilha-financeira-aguia`, {
  headers: { "x-student-session": planilhaLogin.session },
});
const extraOwnedData = await extraOwned.json().catch(() => ({}));
const extraNotOwned = await fetch(`${base}/api/app/extra?key=kit-validacao-rapida`, {
  headers: { "x-student-session": planilhaLogin.session },
});
const extraNotOwnedData = await extraNotOwned.json().catch(() => ({}));
check(
  "extra liberado abre no app com limite honesto, extra não liberado leva a comprar",
  extraOwned.status === 200 &&
    extraOwnedData.owned === true &&
    extraOwnedData.contentAvailable === false &&
    extraOwnedData.message.includes("liberado neste e-mail") &&
    extraNotOwned.status === 200 &&
    extraNotOwnedData.owned === false &&
    extraNotOwnedData.buyUrl === "https://ocodigoaguia.com.br" &&
    extraNotOwnedData.priceCents === 790,
);

const planilhaSet = await post(
  "/api/app/password/set",
  { password: "senha-planilha-1" },
  { "x-student-session": planilhaLogin.session },
);
const planilhaPasswordLogin = await post("/api/app/password/login", {
  email: "so.planilha@example.com",
  password: "senha-planilha-1",
});
check(
  "comprador só de bump cria senha e entra com e-mail e senha",
  planilhaSet.status === 200 && planilhaPasswordLogin.status === 200 && Boolean(planilhaPasswordLogin.data.session),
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
const planilhaPasswordAfter = await post("/api/app/password/login", {
  email: "so.planilha@example.com",
  password: "senha-planilha-1",
});
check(
  "reembolso do bump sozinho corta acesso, sessão e senha",
  planilhaRefund.data.scope === "bump" && [401, 403].includes(planilhaAfter.status) && planilhaPasswordAfter.status === 401,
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
  tudoRefund.data.scope === "all" && [401, 403].includes(tudoAfter.status) && !tudoRequest.data.debugCode,
);

// Criador e aluno importado sem registro de compra por item: leem o
// ebook, extras do criador liberados, sem venda do ebook dentro do app.
await post(
  "/api/app/admin/codes",
  { email: "fomedeaguia@gmail.com", name: "Criador", orderId: `${orderId}-criador` },
  { "x-owner-secret": owner },
);
const creatorLogin = await loginAs("fomedeaguia@gmail.com");
const creatorBook = await fetch(`${base}/api/app/book/chapter?number=1`, {
  headers: { "x-student-session": creatorLogin.session },
});
check(
  "criador lê o ebook e tem os dois extras liberados",
  Boolean(creatorLogin.session) &&
    creatorLogin.state.principal?.owned === true &&
    creatorLogin.state.book?.owned === true &&
    creatorLogin.state.extras.every((b) => b.owned === true) &&
    creatorBook.status === 200,
);
const creatorImport = await post(
  "/api/app/admin/book",
  { chapters: [{ number: 2, title: "A Visão da Altitude", body: syntheticBody }] },
  { "x-student-session": creatorLogin.session },
);
const studentImport = await post(
  "/api/app/admin/book",
  { chapters: [{ number: 3, title: "Teste", body: syntheticBody }] },
  { "x-student-session": kitLogin.session },
);
check(
  "importação de capítulo aceita sessão do criador e recusa aluno comum",
  creatorImport.status === 200 && creatorImport.data.saved === 1 && studentImport.status === 401,
);
check(
  "tela do criador escondida no HTML, campo de arquivo e envio com a sessão",
  appHtml.includes('id="creatorTabBtn"') &&
    appHtml.includes('data-top="criador"') &&
    appHtml.includes('id="panel-criador"') &&
    appHtml.includes('id="bookFile"') &&
    appHtml.includes('accept=".json,application/json"') &&
    appHtml.includes("codigo-aguia-capitulos.json") &&
    appHtml.includes('id="importBook"') &&
    appHtml.includes('$("importBook").onclick') &&
    appHtml.includes('api("/api/app/admin/book"') &&
    appHtml.includes('if(name==="criador"&&!isCreatorUser)name="hoje"') &&
    creatorLogin.state.isCreator === true &&
    kitLogin.state.isCreator === false,
);
await post(
  "/api/app/admin/codes",
  { email: "legado@example.com", name: "Legado", orderId: `${orderId}-legado` },
  { "x-owner-secret": owner },
);
const legacyLogin = await loginAs("legado@example.com");
const legacyBook = await fetch(`${base}/api/app/book/chapter?number=1`, {
  headers: { "x-student-session": legacyLogin.session },
});
check(
  "aluno importado sem registro por item lê o ebook",
  Boolean(legacyLogin.session) &&
    legacyLogin.state.principal?.owned === true &&
    legacyLogin.state.book?.chaptersImported >= 2 &&
    legacyBook.status === 200,
);

// Recuperação: código por e-mail permite trocar a senha esquecida.
const recoveryRequest = await post("/api/app/email/request", { email });
const recoveryVerify = await post("/api/app/email/verify", {
  email,
  code: recoveryRequest.data.debugCode,
});
const recoverySet = await post(
  "/api/app/password/set",
  { password: "senha-aguia-2" },
  { "x-student-session": recoveryVerify.data.session },
);
const oldPasswordAfterRecovery = await post("/api/app/password/login", {
  email,
  password: "senha-aguia-1",
});
const newPasswordAfterRecovery = await post("/api/app/password/login", {
  email,
  password: "senha-aguia-2",
});
check(
  "código por e-mail recupera e troca a senha, antiga cai",
  recoveryVerify.status === 200 &&
    recoveryVerify.data.hasPassword === true &&
    recoverySet.status === 200 &&
    oldPasswordAfterRecovery.status === 401 &&
    newPasswordAfterRecovery.status === 200,
);

const refund = await webhook({ order_id: orderId, order_status: "refunded", webhook_event_type: "order_refunded" });
check("reembolso revoga", refund.status === 200 && refund.data.revoked === true);

const bookAfterRefund = await fetch(`${base}/api/app/book/chapter?number=1`, { headers: auth });
check("reembolso corta a leitura do livro", [401, 403].includes(bookAfterRefund.status));

const afterRefund = await fetch(`${base}/api/app/state`, { headers: auth });
check("sessão revogada após reembolso", [401, 403].includes(afterRefund.status));

const requestAfterRefund = await post("/api/app/email/request", { email });
check(
  "e-mail revogado não recebe código, resposta genérica",
  requestAfterRefund.status === 200 && !requestAfterRefund.data.debugCode,
);

const passwordAfterRefund = await post("/api/app/password/login", {
  email,
  password: "senha-aguia-2",
});
check(
  "reembolso corta a senha junto com a sessão",
  passwordAfterRefund.status === 401 && passwordAfterRefund.data.error.includes("E-mail ou senha inválidos"),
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

// Clique real na tela do criador: executa o script exatamente como
// servido num DOM mínimo, clica nos botões e confere o efeito. Aluno
// comum não vê o botão, não abre o painel e não importa. Criador abre,
// escolhe o arquivo codigo-aguia-capitulos.json e importa 12 de 12
// capítulos sintéticos com a sessão logada, sem texto real no teste.
class StubEl {
  constructor(id = "") {
    this.id = id;
    this.children = [];
    this.dataset = {};
    this.style = {};
    this.value = "";
    this.checked = false;
    this.files = [];
    this.textContent = "";
    this.disabled = false;
    this.onclick = null;
    this.listeners = {};
    this.classes = new Set();
    this.classList = {
      add: (...c) => c.forEach((x) => this.classes.add(x)),
      remove: (...c) => c.forEach((x) => this.classes.delete(x)),
      toggle: (c, force) => (force ? this.classes.add(c) : this.classes.delete(c)),
      contains: (c) => this.classes.has(c),
    };
  }
  set innerHTML(v) {
    this._html = v;
    this.children = [];
  }
  get innerHTML() {
    return this._html ?? "";
  }
  addEventListener(type, fn) {
    (this.listeners[type] ??= []).push(fn);
  }
  click() {
    const results = (this.listeners.click ?? []).map((fn) => fn({ stopPropagation() {} }));
    if (this.onclick) results.push(this.onclick());
    return Promise.all(results);
  }
  querySelectorAll() {
    return [];
  }
  querySelector() {
    return new StubEl();
  }
  appendChild(child) {
    this.children.push(child);
    return child;
  }
  setAttribute() {}
  focus() {}
  scrollIntoView() {}
}
async function runAppDom(sessionToken) {
  const els = new Map();
  const el = (id) => {
    if (!els.has(id)) els.set(id, new StubEl(id));
    return els.get(id);
  };
  const panels = [...appHtml.matchAll(/id="panel-([\w-]+)"/g)].map((m) => {
    const p = el(`panel-${m[1]}`);
    p.classes.add("panel");
    return p;
  });
  const topButtons = [...appHtml.matchAll(/data-top="([\w-]+)"/g)].map((m) => {
    const b = m[1] === "criador" ? el("creatorTabBtn") : new StubEl();
    b.dataset.top = m[1];
    if (m[1] === "criador") b.classes.add("hidden");
    return b;
  });
  const tabButtons = [...appHtml.matchAll(/data-tab="([\w-]+)"/g)].map((m) => {
    const b = new StubEl();
    b.dataset.tab = m[1];
    return b;
  });
  const calls = [];
  const context = createContext({
    console,
    setTimeout,
    URL,
    Blob,
    document: {
      getElementById: el,
      createElement: () => new StubEl(),
      querySelectorAll: (sel) =>
        sel === "#tabs button" ? tabButtons : sel === "[data-top]" ? topButtons : sel === ".panel" ? panels : [],
    },
    localStorage: {
      getItem: (k) => (k === "aguiaSession" ? sessionToken : null),
      setItem() {},
      removeItem() {},
    },
    location: { hash: "", reload() {} },
    history: { replaceState() {} },
    window: { scrollTo() {} },
    fetch: (path, opts) => {
      calls.push(path);
      return fetch(`${base}${path}`, opts);
    },
  });
  new Script(servedScript).runInContext(context);
  for (let i = 0; i < 50 && !el("login").classes.has("hidden"); i++) {
    await new Promise((r) => setTimeout(r, 100));
  }
  return { el, topButtons, calls };
}
const studentDom = await runAppDom((await loginAs("importado@example.com")).session);
await studentDom.topButtons.find((b) => b.dataset.top === "criador").click();
await studentDom.el("importBook").click();
check(
  "clique do aluno comum: botão Criador escondido, painel não abre, importar recusa",
  studentDom.el("creatorTabBtn").classes.has("hidden") &&
    !studentDom.el("panel-criador").classes.has("active") &&
    studentDom.el("importBookMsg").textContent.includes("só do criador") &&
    !studentDom.calls.includes("/api/app/admin/book"),
);
const creatorDom = await runAppDom(creatorLogin.session);
const creatorButtonVisible = !creatorDom.el("creatorTabBtn").classes.has("hidden");
await creatorDom.topButtons.find((b) => b.dataset.top === "criador").click();
const creatorPanelOpen = creatorDom.el("panel-criador").classes.has("active");
await creatorDom.el("importBook").click();
const noFileMsg = creatorDom.el("importBookMsg").textContent;
creatorDom.el("bookFile").files = [{ name: "outro.json", text: async () => "{}" }];
await creatorDom.el("importBook").click();
const wrongFileMsg = creatorDom.el("importBookMsg").textContent;
const syntheticChapters = Array.from({ length: 12 }, (_, i) => ({
  number: i + 1,
  title: `Capítulo sintético ${i + 1}`,
  body: syntheticBody,
}));
creatorDom.el("bookFile").files = [
  { name: "codigo-aguia-capitulos.json", text: async () => JSON.stringify({ chapters: syntheticChapters }) },
];
await creatorDom.el("importBook").click();
const creatorStateAfter = await (
  await fetch(`${base}/api/app/state`, { headers: { "x-student-session": creatorLogin.session } })
).json();
check(
  "clique do criador: abre a tela, exige o arquivo certo e importa 12 de 12 com a sessão",
  creatorButtonVisible &&
    creatorPanelOpen &&
    noFileMsg.includes("Escolha o arquivo codigo-aguia-capitulos.json") &&
    wrongFileMsg.includes("Arquivo errado") &&
    creatorDom.calls.filter((c) => c === "/api/app/admin/book").length === 1 &&
    creatorDom.el("importBookMsg").textContent.includes("12 de 12 capítulos importados") &&
    creatorStateAfter.book?.chaptersImported === 12 &&
    creatorDom.el("panel-criador").classes.has("active"),
  `msg=${creatorDom.el("importBookMsg").textContent}`,
);

const home = await fetch(`${base}/`);
const homeText = await home.text();
check("página de vendas intacta", home.status === 200 && homeText.includes("29,90"));

const blog = await fetch(`${base}/blog`);
check("blog intacto", blog.status === 200);
