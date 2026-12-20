// Teste de prévia do App Código Águia. Não usa dado real nem venda real.
import { createHmac } from "node:crypto";

const base = process.env.APP_BASE ?? "http://localhost:8787";
const token = process.env.KIWIFY_WEBHOOK_TOKEN ?? "token-de-teste";
const owner = process.env.APP_OWNER_SECRET ?? "segredo-de-teste";
const orderId = `teste-${Date.now()}`;

function check(name, ok, extra = "") {
  console.log(`${ok ? "OK " : "FALHA"} ${name} ${extra}`);
  if (!ok) process.exitCode = 1;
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
check("GET /app abre", appPage.status === 200 && (await appPage.text()).includes("App Código Águia"));

const badLogin = await fetch(`${base}/api/app/login`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ code: "AGUIA-XXXX-XXXX" }),
});
check("código inventado recusa", badLogin.status === 401);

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
  Customer: { email: "aluno.teste@example.com", full_name: "Aluno Teste" },
});
check("compra simulada cria código", approved.status === 200 && approved.data.created === true, JSON.stringify(approved.data));

const resent = await webhook({
  order_id: orderId,
  order_status: "paid",
  webhook_event_type: "order_approved",
  Customer: { email: "aluno.teste@example.com", full_name: "Aluno Teste" },
});
check("reenvio não duplica", resent.status === 200 && resent.data.duplicated === true);

const codeRes = await fetch(`${base}/api/app/admin/codes`, {
  method: "POST",
  headers: { "content-type": "application/json", "x-owner-secret": owner },
  body: JSON.stringify({ orderId }),
});
const codeData = await codeRes.json().catch(() => ({}));
check("dono recupera o código do pedido", codeRes.status === 200 && Boolean(codeData.code));
const code = codeData.code;

const badClaim = await fetch(`${base}/api/app/claim`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ email: "outra.pessoa@example.com", orderId }),
});
check("resgate com e-mail errado recusa", badClaim.status === 401);

const claim = await fetch(`${base}/api/app/claim`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ email: "Aluno.Teste@Example.com", orderId }),
});
const claimData = await claim.json().catch(() => ({}));
check("comprador resgata o próprio código", claim.status === 200 && claimData.code === code);

const login = await fetch(`${base}/api/app/login`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ code }),
});
check("aluno de teste entra", login.status === 200);

const emptyDay = await fetch(`${base}/api/app/day`, {
  method: "POST",
  headers: { "content-type": "application/json", "x-student-code": code },
  body: JSON.stringify({}),
});
check("plano vazio não salva", emptyDay.status === 400);

const day = await fetch(`${base}/api/app/day`, {
  method: "POST",
  headers: { "content-type": "application/json", "x-student-code": code },
  body: JSON.stringify({
    checkin: true,
    decision: "Terminar a tarefa principal",
    focusCut: "Celular longe até meio-dia",
    execution: "Uma hora de trabalho profundo",
    time: "09:00",
  }),
});
check("dia completo salva", day.status === 200);

const state = await fetch(`${base}/api/app/state`, { headers: { "x-student-code": code } });
const stateData = await state.json().catch(() => ({}));
check(
  "estado traz frase, capítulos e progresso",
  state.status === 200 && Boolean(stateData.frase) && stateData.chapters?.length === 12 && stateData.progress?.diasFeitos >= 1,
  `storage=${stateData.storage}`,
);

const refund = await webhook({ order_id: orderId, order_status: "refunded", webhook_event_type: "order_refunded" });
check("reembolso revoga", refund.status === 200 && refund.data.revoked === true);

const afterRefund = await fetch(`${base}/api/app/login`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ code }),
});
check("código revogado não entra", afterRefund.status === 403);

const claimAfterRefund = await fetch(`${base}/api/app/claim`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ email: "aluno.teste@example.com", orderId }),
});
check("resgate após reembolso recusa", claimAfterRefund.status === 403);

const home = await fetch(`${base}/`);
const homeText = await home.text();
check("página de vendas intacta", home.status === 200 && homeText.includes("29,90"));

const blog = await fetch(`${base}/blog`);
check("blog intacto", blog.status === 200);
