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

const appPage = await fetch(`${base}/app`);
const appHtml = await appPage.text();
check(
  "GET /app abre com entrada por e-mail",
  appPage.status === 200 && appHtml.includes("E-mail usado na compra") && !appHtml.includes("Número do pedido"),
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

const home = await fetch(`${base}/`);
const homeText = await home.text();
check("página de vendas intacta", home.status === 200 && homeText.includes("29,90"));

const blog = await fetch(`${base}/blog`);
check("blog intacto", blog.status === 200);
