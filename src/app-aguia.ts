// App Código Águia público, isolado do site de vendas.
// Intercepta somente /app, /api/app/* e /api/kiwify-webhook em src/server.ts.
// Dados de aluno: D1 (binding DB) quando ligado. Sem DB, cai para memória
// efêmera do Worker, apenas para prévia e teste. Nunca guardar segredo aqui:
// KIWIFY_WEBHOOK_TOKEN e APP_OWNER_SECRET são segredos do Worker.

type D1 = {
  prepare: (sql: string) => {
    bind: (...args: unknown[]) => {
      run: () => Promise<unknown>;
      first: <T>() => Promise<T | null>;
      all: <T>() => Promise<{ results: T[] }>;
    };
    run: () => Promise<unknown>;
    first: <T>() => Promise<T | null>;
    all: <T>() => Promise<{ results: T[] }>;
  };
  batch: (stmts: unknown[]) => Promise<unknown>;
};

export type AppEnv = {
  DB?: D1;
  KIWIFY_WEBHOOK_TOKEN?: string;
  APP_OWNER_SECRET?: string;
  ASSETS?: { fetch: (r: Request) => Promise<Response> };
};

type Student = {
  code: string;
  code_hash: string;
  email: string | null;
  name: string | null;
  order_id: string | null;
  status: string;
  created_at: string;
};

const CHAPTERS = [
  "O Despertar da Águia",
  "A Visão da Altitude",
  "Os 5 Arquivos Mentais que Bloqueiam a Riqueza",
  "A Mentalidade do Empreendedor Digital",
  "Hábitos de Alta Performance",
  "O Poder do Foco Singular",
  "Disciplina Financeira: O Fundamento da Riqueza",
  "Resiliência: Voando na Tempestade",
  "Construindo Seu Negócio Digital do Zero",
  "Autoridade Digital: Tornando-se Referência",
  "Múltiplas Fontes de Renda no Digital",
  "O Voo Contínuo: Legado e Liberdade",
];

const FRASES = [
  "Águia não negocia com o despertador. Ela levanta e decide o dia.",
  "Quem espera motivação entrega o dia para o humor.",
  "Foco é dizer não para nove coisas boas por uma que importa.",
  "Disciplina é fazer o combinado quando ninguém está vendo.",
  "O bando chama de sorte o que foi constância calada.",
  "Execução feia hoje vale mais que plano bonito amanhã.",
  "Você não precisa de mais tempo. Precisa de menos fuga.",
];

const LEVELS = ["Pombo", "Pardal", "Gavião", "Falcão-peregrino", "Águia-careca", "Águia-real"];

// Memória efêmera só para prévia sem D1 ligado.
const mem = {
  students: new Map<string, Student>(),
  days: new Map<string, Record<string, unknown>>(),
  plans: new Map<string, Record<string, unknown>>(),
  events: new Set<string>(),
};

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

async function sha256(text: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function hmacSha1Hex(key: string, body: string): Promise<string> {
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(key),
    { name: "HMAC", hash: "SHA-1" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", cryptoKey, new TextEncoder().encode(body));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function newCode(): string {
  const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const part = () =>
    [...crypto.getRandomValues(new Uint8Array(4))].map((n) => alphabet[n % alphabet.length]).join("");
  return `AGUIA-${part()}-${part()}`;
}

async function ensureSchema(env: AppEnv): Promise<void> {
  if (!env.DB) return;
  await env.DB.batch([
    env.DB.prepare(
      "CREATE TABLE IF NOT EXISTS app_students (code TEXT, code_hash TEXT PRIMARY KEY, email TEXT, name TEXT, order_id TEXT UNIQUE, status TEXT NOT NULL DEFAULT 'active', created_at TEXT NOT NULL)",
    ),
    env.DB.prepare(
      "CREATE TABLE IF NOT EXISTS app_days (code_hash TEXT NOT NULL, day TEXT NOT NULL, data TEXT NOT NULL, updated_at TEXT NOT NULL, PRIMARY KEY (code_hash, day))",
    ),
    env.DB.prepare(
      "CREATE TABLE IF NOT EXISTS app_plans (code_hash TEXT PRIMARY KEY, data TEXT NOT NULL, updated_at TEXT NOT NULL)",
    ),
    env.DB.prepare(
      "CREATE TABLE IF NOT EXISTS app_events (id TEXT PRIMARY KEY, type TEXT NOT NULL, processed_at TEXT NOT NULL)",
    ),
  ]);
}

async function findStudent(env: AppEnv, code: string): Promise<Student | null> {
  const hash = await sha256(code.trim().toUpperCase());
  if (env.DB) {
    await ensureSchema(env);
    return env.DB.prepare("SELECT * FROM app_students WHERE code_hash = ?").bind(hash).first<Student>();
  }
  return mem.students.get(hash) ?? null;
}

async function createStudent(
  env: AppEnv,
  input: { email?: string | null; name?: string | null; orderId?: string | null },
): Promise<Student> {
  const code = newCode();
  const student: Student = {
    code,
    code_hash: await sha256(code),
    email: input.email ?? null,
    name: input.name ?? null,
    order_id: input.orderId ?? null,
    status: "active",
    created_at: new Date().toISOString(),
  };
  if (env.DB) {
    await ensureSchema(env);
    await env.DB.prepare(
      "INSERT INTO app_students (code, code_hash, email, name, order_id, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
    )
      .bind(student.code, student.code_hash, student.email, student.name, student.order_id, student.status, student.created_at)
      .run();
  } else {
    mem.students.set(student.code_hash, student);
  }
  return student;
}

async function studentByOrder(env: AppEnv, orderId: string): Promise<Student | null> {
  if (env.DB) {
    await ensureSchema(env);
    return env.DB.prepare("SELECT * FROM app_students WHERE order_id = ?").bind(orderId).first<Student>();
  }
  return [...mem.students.values()].find((s) => s.order_id === orderId) ?? null;
}

async function setStatusByOrder(env: AppEnv, orderId: string, status: string): Promise<boolean> {
  const student = await studentByOrder(env, orderId);
  if (!student) return false;
  if (env.DB) {
    await env.DB.prepare("UPDATE app_students SET status = ? WHERE order_id = ?").bind(status, orderId).run();
  } else {
    student.status = status;
  }
  return true;
}

async function requireStudent(env: AppEnv, request: Request): Promise<Student | Response> {
  const code = request.headers.get("x-student-code") ?? "";
  if (!code) return json({ error: "Código de aluno obrigatório." }, 401);
  const student = await findStudent(env, code);
  if (!student) return json({ error: "Código não reconhecido." }, 401);
  if (student.status !== "active") return json({ error: "Acesso revogado." }, 403);
  return student;
}

function todayBelem(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Belem" }).format(new Date());
}

function fraseDoDia(day: string): string {
  let n = 0;
  for (const ch of day) n += ch.charCodeAt(0);
  return FRASES[n % FRASES.length];
}

async function handleWebhook(env: AppEnv, request: Request): Promise<Response> {
  const token = env.KIWIFY_WEBHOOK_TOKEN;
  if (!token) return json({ error: "Webhook ainda não configurado." }, 503);
  const raw = await request.text();
  const signature = new URL(request.url).searchParams.get("signature") ?? "";
  const expected = await hmacSha1Hex(token, raw);
  if (!timingSafeEqual(signature.toLowerCase(), expected)) {
    return json({ error: "Assinatura inválida." }, 401);
  }
  let payload: Record<string, any>;
  try {
    payload = JSON.parse(raw);
  } catch {
    return json({ error: "JSON inválido." }, 400);
  }
  const type = String(payload.webhook_event_type ?? "");
  const orderId = String(payload.order_id ?? payload.subscription_id ?? "");
  if (!orderId) return json({ ok: true, ignored: "sem order_id" });
  const eventId = `${orderId}:${type}`;

  if (env.DB) {
    await ensureSchema(env);
    const seen = await env.DB.prepare("SELECT id FROM app_events WHERE id = ?").bind(eventId).first();
    if (seen) return json({ ok: true, duplicated: true });
    await env.DB.prepare("INSERT INTO app_events (id, type, processed_at) VALUES (?, ?, ?)")
      .bind(eventId, type, new Date().toISOString())
      .run();
  } else {
    if (mem.events.has(eventId)) return json({ ok: true, duplicated: true });
    mem.events.add(eventId);
  }

  if (type === "order_approved" || payload.order_status === "paid") {
    const existing = await studentByOrder(env, orderId);
    if (existing) {
      if (existing.status !== "active") await setStatusByOrder(env, orderId, "active");
      return json({ ok: true, created: false, duplicated: true });
    }
    const customer = payload.Customer ?? payload.customer ?? {};
    await createStudent(env, {
      email: customer.email ?? null,
      name: customer.full_name ?? customer.name ?? null,
      orderId,
    });
    return json({ ok: true, created: true });
  }

  if (["order_refunded", "chargeback", "subscription_canceled"].includes(type)) {
    const revoked = await setStatusByOrder(env, orderId, "revoked");
    return json({ ok: true, revoked });
  }

  return json({ ok: true, ignored: type || "sem tipo" });
}

async function handleApi(env: AppEnv, request: Request, path: string): Promise<Response> {
  if (path === "/api/kiwify-webhook") {
    if (request.method !== "POST") return json({ error: "Método não permitido." }, 405);
    return handleWebhook(env, request);
  }

  if (path === "/api/app/login" && request.method === "POST") {
    const body = (await request.json().catch(() => ({}))) as { code?: string };
    if (!body.code?.trim()) return json({ error: "Informe o código de aluno." }, 400);
    const student = await findStudent(env, body.code);
    if (!student) return json({ error: "Código não reconhecido." }, 401);
    if (student.status !== "active") return json({ error: "Acesso revogado." }, 403);
    return json({ ok: true, name: student.name, storage: env.DB ? "d1" : "memory-preview" });
  }

  if (path === "/api/app/claim" && request.method === "POST") {
    const body = (await request.json().catch(() => ({}))) as { email?: string; orderId?: string };
    const email = String(body.email ?? "").trim().toLowerCase();
    const orderId = String(body.orderId ?? "").trim();
    if (!email || !orderId) {
      return json({ error: "Informe o e-mail da compra e o número do pedido." }, 400);
    }
    const student = await studentByOrder(env, orderId);
    // Erro genérico de propósito: não confirma se o pedido existe.
    if (!student || String(student.email ?? "").trim().toLowerCase() !== email) {
      return json({ error: "Não encontrei compra ativa com esses dados. Confira o e-mail e o número do pedido no e-mail da Kiwify." }, 401);
    }
    if (student.status !== "active") return json({ error: "Acesso revogado." }, 403);
    return json({ ok: true, code: student.code, name: student.name });
  }

  if (path === "/api/app/admin/codes" && request.method === "POST") {
    if (!env.APP_OWNER_SECRET) return json({ error: "Segredo do dono não configurado." }, 503);
    if (!timingSafeEqual(request.headers.get("x-owner-secret") ?? "", env.APP_OWNER_SECRET)) {
      return json({ error: "Não autorizado." }, 401);
    }
    const body = (await request.json().catch(() => ({}))) as { email?: string; name?: string; orderId?: string };
    if (body.orderId) {
      const existing = await studentByOrder(env, body.orderId);
      if (existing) return json({ ok: true, code: existing.code, duplicated: true });
    }
    const student = await createStudent(env, { email: body.email, name: body.name, orderId: body.orderId });
    return json({ ok: true, code: student.code });
  }

  const student = await requireStudent(env, request);
  if (student instanceof Response) return student;
  const day = todayBelem();

  if (path === "/api/app/state" && request.method === "GET") {
    let days: Record<string, unknown>[] = [];
    let plan: Record<string, unknown> | null = null;
    if (env.DB) {
      await ensureSchema(env);
      const rows = await env.DB.prepare("SELECT day, data FROM app_days WHERE code_hash = ? ORDER BY day")
        .bind(student.code_hash)
        .all<{ day: string; data: string }>();
      days = rows.results.map((r) => ({ day: r.day, ...JSON.parse(r.data) }));
      const planRow = await env.DB.prepare("SELECT data FROM app_plans WHERE code_hash = ?")
        .bind(student.code_hash)
        .first<{ data: string }>();
      plan = planRow ? JSON.parse(planRow.data) : null;
    } else {
      days = [...mem.days.entries()]
        .filter(([k]) => k.startsWith(`${student.code_hash}:`))
        .map(([k, v]) => ({ day: k.split(":")[1], ...v }));
      plan = mem.plans.get(student.code_hash) ?? null;
    }
    const done = days.filter((d) => d.checkin).length;
    const level = LEVELS[Math.min(LEVELS.length - 1, Math.floor(done / 7))];
    return json({
      ok: true,
      name: student.name,
      day,
      frase: fraseDoDia(day),
      chapters: CHAPTERS,
      days,
      plan,
      progress: { diasFeitos: done, nivel: level },
      storage: env.DB ? "d1" : "memory-preview",
    });
  }

  if (path === "/api/app/day" && request.method === "POST") {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const required = ["decision", "focusCut", "execution", "time"];
    const missing = required.filter((k) => !String(body[k] ?? "").trim());
    if (!body.checkin) missing.push("checkin da frase do dia");
    if (missing.length) return json({ error: `Falta preencher: ${missing.join(", ")}.` }, 400);
    const data = {
      decision: String(body.decision),
      focusCut: String(body.focusCut),
      execution: String(body.execution),
      time: String(body.time),
      checkin: true,
      weakDay: Boolean(body.weakDay),
    };
    if (env.DB) {
      await ensureSchema(env);
      await env.DB.prepare(
        "INSERT INTO app_days (code_hash, day, data, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(code_hash, day) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at",
      )
        .bind(student.code_hash, day, JSON.stringify(data), new Date().toISOString())
        .run();
    } else {
      mem.days.set(`${student.code_hash}:${day}`, data);
    }
    return json({ ok: true, day });
  }

  if (path === "/api/app/plan" && request.method === "POST") {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    if (!String(body.se ?? "").trim() || !String(body.entao ?? "").trim()) {
      return json({ error: "Plano se, então exige os dois lados preenchidos." }, 400);
    }
    const data = { se: String(body.se), entao: String(body.entao), gatilho: String(body.gatilho ?? "") };
    if (env.DB) {
      await ensureSchema(env);
      await env.DB.prepare(
        "INSERT INTO app_plans (code_hash, data, updated_at) VALUES (?, ?, ?) ON CONFLICT(code_hash) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at",
      )
        .bind(student.code_hash, JSON.stringify(data), new Date().toISOString())
        .run();
    } else {
      mem.plans.set(student.code_hash, data);
    }
    return json({ ok: true });
  }

  return json({ error: "Rota não encontrada." }, 404);
}

const APP_HTML = `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>App Código Águia</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#0a0a0a;color:#f5eeda;font-family:system-ui,sans-serif}
main{max-width:560px;margin:0 auto;padding:20px 16px 96px}
h1{font-size:28px;margin:8px 0}h2{font-size:20px;margin:24px 0 10px}
.card{background:#151310;border:2px solid #d4af37;border-radius:16px;padding:16px;margin:14px 0;box-shadow:5px 5px 0 #d4af37}
label{display:block;font-size:14px;margin:12px 0 4px;color:#e8d9a8}
input,textarea{width:100%;padding:12px;border-radius:10px;border:2px solid #444;background:#000;color:#fff;font-size:16px}
button{background:#d4af37;color:#000;border:2px solid #000;border-radius:12px;padding:13px 18px;font-weight:800;font-size:16px;box-shadow:4px 4px 0 #000;cursor:pointer;width:100%;margin-top:14px}
button:active{transform:translate(2px,2px);box-shadow:2px 2px 0 #000}
button.secondary{background:#000;color:#d4af37;border-color:#d4af37;box-shadow:4px 4px 0 #d4af37}
.frase{font-size:22px;font-weight:800;line-height:1.3}
.msg{min-height:22px;color:#ffd75e;font-weight:700}
nav{position:fixed;left:0;right:0;bottom:0;background:#000;border-top:2px solid #d4af37;display:flex}
nav button{flex:1;margin:8px;box-shadow:none}
li{margin:10px 0}.hidden{display:none}
</style></head><body><main>
<p>🦅 Fome de Águia</p><h1>App Código Águia</h1>
<section id="login" class="card">
<p>Acesso só para aluno. Entre com o código que você recebeu na compra.</p>
<label for="code">Código de aluno</label>
<input id="code" autocomplete="off" placeholder="AGUIA-XXXX-XXXX">
<button id="enter">Entrar</button><p class="msg" id="loginMsg"></p>
<hr style="border-color:#444;margin:20px 0">
<p>Comprou e ainda não tem o código? Pegue aqui com os dados da compra.</p>
<label for="claimEmail">E-mail usado na compra</label>
<input id="claimEmail" type="email" autocomplete="email" placeholder="seu@email.com">
<label for="claimOrder">Número do pedido, no e-mail da Kiwify</label>
<input id="claimOrder" autocomplete="off" placeholder="Número do pedido">
<button id="claim" class="secondary">Pegar meu código</button><p class="msg" id="claimMsg"></p>
</section>
<section id="app" class="hidden">
<div class="card"><p>Frase do dia, seu check-in</p><p class="frase" id="frase"></p>
<label><input type="checkbox" id="checkin" style="width:auto"> Eu sou águia. Fiz o check-in de hoje.</label></div>
<div class="card"><h2>Plano do dia</h2>
<label>Decisão do dia</label><input id="decision">
<label>Corte de foco</label><input id="focusCut">
<label>Execução</label><input id="execution">
<label>Hora</label><input id="time" type="time">
<label><input type="checkbox" id="weakDay" style="width:auto"> Dia fraco, versão mínima que conta</label>
<button id="saveDay">Salvar o dia</button><p class="msg" id="dayMsg"></p></div>
<div class="card"><h2>Plano se, então</h2>
<label>Gatilho da vida real</label><input id="gatilho" placeholder="café, banho, chegar do trabalho">
<label>Se</label><input id="se"><label>Então eu</label><input id="entao">
<button id="savePlan" class="secondary">Salvar plano</button><p class="msg" id="planMsg"></p></div>
<div class="card"><h2>Progresso</h2><p id="progress"></p></div>
<div class="card"><h2>Livro, 12 capítulos</h2><ol id="chapters"></ol>
<p>Leitura completa na área de membros da compra. Aqui você acompanha a trilha capítulo a capítulo.</p></div>
<button id="logout" class="secondary">Sair</button>
</section></main>
<nav id="tabs" class="hidden"><button>Hoje</button><button>Desafio</button><button>Livro</button><button>Progresso</button></nav>
<script>
const $=id=>document.getElementById(id);
const code=()=>localStorage.getItem("aguiaCode")||"";
async function api(path,opts={}){const r=await fetch(path,{...opts,headers:{"content-type":"application/json","x-student-code":code(),...(opts.headers||{})}});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||"Erro.");return d}
async function load(){const s=await api("/api/app/state");$("login").classList.add("hidden");$("app").classList.remove("hidden");$("tabs").classList.remove("hidden");
$("frase").textContent=s.frase;$("progress").textContent=s.progress.diasFeitos+" dias feitos. Nível atual: "+s.progress.nivel+".";
$("chapters").innerHTML=s.chapters.map(c=>"<li>"+c+"</li>").join("");
const today=s.days.find(d=>d.day===s.day);if(today){$("checkin").checked=!!today.checkin;$("decision").value=today.decision||"";$("focusCut").value=today.focusCut||"";$("execution").value=today.execution||"";$("time").value=today.time||"";$("weakDay").checked=!!today.weakDay}
if(s.plan){$("se").value=s.plan.se||"";$("entao").value=s.plan.entao||"";$("gatilho").value=s.plan.gatilho||""}}
$("enter").onclick=async()=>{try{localStorage.setItem("aguiaCode",$("code").value.trim().toUpperCase());await api("/api/app/login",{method:"POST",body:JSON.stringify({code:code()})});await load()}catch(e){$("loginMsg").textContent=e.message}};
$("claim").onclick=async()=>{try{const d=await api("/api/app/claim",{method:"POST",body:JSON.stringify({email:$("claimEmail").value,orderId:$("claimOrder").value})});localStorage.setItem("aguiaCode",d.code);$("code").value=d.code;$("claimMsg").textContent="Seu código: "+d.code+". Guarde ele. Entrando.";await load()}catch(e){$("claimMsg").textContent=e.message}};
$("saveDay").onclick=async()=>{try{await api("/api/app/day",{method:"POST",body:JSON.stringify({checkin:$("checkin").checked,decision:$("decision").value,focusCut:$("focusCut").value,execution:$("execution").value,time:$("time").value,weakDay:$("weakDay").checked})});$("dayMsg").textContent="Dia salvo. Eu sou águia.";await load()}catch(e){$("dayMsg").textContent=e.message}};
$("savePlan").onclick=async()=>{try{await api("/api/app/plan",{method:"POST",body:JSON.stringify({se:$("se").value,entao:$("entao").value,gatilho:$("gatilho").value})});$("planMsg").textContent="Plano salvo."}catch(e){$("planMsg").textContent=e.message}};
$("logout").onclick=()=>{localStorage.removeItem("aguiaCode");location.reload()};
if(code())load().catch(()=>localStorage.removeItem("aguiaCode"));
</script></body></html>`;

export function isAppPath(pathname: string): boolean {
  return (
    pathname === "/app" ||
    pathname.startsWith("/app/") ||
    pathname.startsWith("/api/app/") ||
    pathname === "/api/kiwify-webhook"
  );
}

export async function handleApp(env: AppEnv, request: Request): Promise<Response> {
  const url = new URL(request.url);
  if (url.pathname === "/app" || url.pathname.startsWith("/app/")) {
    return new Response(APP_HTML, {
      headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
    });
  }
  return handleApi(env, request, url.pathname);
}
