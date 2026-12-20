// Teste de clique real no script servido em /app, com DOM mínimo.
// Não usa dado real. Precisa do Worker local com APP_EMAIL_DEBUG=1 e
// dos mesmos segredos de teste da suíte principal.
import { createHmac } from "node:crypto";
import { Script, createContext } from "node:vm";

const base = process.env.APP_BASE ?? "http://localhost:8787";
const token = process.env.KIWIFY_WEBHOOK_TOKEN ?? "token-de-teste";
const owner = process.env.APP_OWNER_SECRET ?? "segredo-de-teste";
let failures = 0;
function check(name, ok, extra = "") {
  console.log(`${ok ? "OK " : "FALHA"} ${name} ${extra}`);
  if (!ok) failures += 1;
}
async function post(path, body, headers = {}) {
  const res = await fetch(`${base}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
  return { status: res.status, data: await res.json().catch(() => ({})) };
}
async function login(email) {
  const req = await post("/api/app/email/request", { email });
  const ver = await post("/api/app/email/verify", { email, code: req.data.debugCode });
  return ver.data.session;
}

// Criador sem registro de compra por item, como em produção, e um
// capítulo sintético importado para o leitor abrir de verdade.
const suffix = Date.now();
await post(
  "/api/app/admin/codes",
  { email: "fomedeaguia@gmail.com", name: "Criador", orderId: `clique-criador-${suffix}` },
  { "x-owner-secret": owner },
);
await post(
  "/api/app/admin/book",
  {
    chapters: [
      {
        number: 1,
        title: "O Despertar da Águia",
        body: "Texto sintético de teste do leitor de cliques. ".repeat(10),
      },
    ],
  },
  { "x-owner-secret": owner },
);
const session = await login("fomedeaguia@gmail.com");
check("criador entra para o teste de cliques", Boolean(session));

const html = await (await fetch(`${base}/app`)).text();
const served = html.split("<script>")[1]?.split("</script>")[0] ?? "";

// DOM mínimo: elementos por id, painéis, abas e filhos gerados por
// innerHTML o bastante para clicar de verdade nos botões do app.
class El {
  constructor(tag = "div") {
    this.tagName = tag.toUpperCase();
    this.children = [];
    this.dataset = {};
    this.style = {};
    this.value = "";
    this.checked = false;
    this.disabled = false;
    this.href = "";
    this._text = "";
    this._html = "";
    this._classes = new Set();
    this._listeners = {};
    this.onclick = null;
    const self = this;
    this.classList = {
      add: (...c) => c.forEach((x) => self._classes.add(x)),
      remove: (...c) => c.forEach((x) => self._classes.delete(x)),
      toggle: (c, force) => (force ? self._classes.add(c) : self._classes.delete(c)),
      contains: (c) => self._classes.has(c),
    };
  }
  set textContent(v) { this._text = String(v ?? ""); }
  get textContent() { return this._text; }
  set innerHTML(v) {
    this._html = String(v ?? "");
    this.children = parseChildren(this._html);
  }
  get innerHTML() { return this._html; }
  setAttribute(k, v) { this[k] = v; }
  addEventListener(type, fn) { (this._listeners[type] ??= []).push(fn); }
  appendChild(child) { this.children.push(child); return child; }
  focus() {}
  scrollIntoView() {}
  querySelector(sel) { return this.querySelectorAll(sel)[0] ?? null; }
  querySelectorAll(sel) {
    const all = [];
    const walk = (el) => { for (const c of el.children) { all.push(c); walk(c); } };
    walk(this);
    if (sel === ".chapter p:first-child") return all.filter((e) => e.tagName === "P" && !e._classes.has("note"));
    if (sel.startsWith("[data-")) {
      const key = sel.slice(6, -1).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
      return all.filter((e) => e.dataset[key] !== undefined);
    }
    if (sel.startsWith(".")) return all.filter((e) => e._classes.has(sel.slice(1)));
    return all.filter((e) => e.tagName === sel.toUpperCase());
  }
  async click() {
    const event = { preventDefault() {}, stopPropagation() {} };
    if (this.onclick) await this.onclick(event);
    for (const fn of this._listeners.click ?? []) await fn(event);
  }
}
function parseChildren(markup) {
  const out = [];
  const re = /<(button|a|p|h3|article|div|span|input|label)\b([^>]*)>/g;
  let m;
  while ((m = re.exec(markup))) {
    const el = new El(m[1]);
    const attrs = m[2];
    for (const a of attrs.matchAll(/([\w-]+)="([^"]*)"/g)) {
      if (a[1] === "class") a[2].split(/\s+/).forEach((c) => c && el._classes.add(c));
      else if (a[1] === "href") el.href = a[2];
      else if (a[1].startsWith("data-")) {
        el.dataset[a[1].slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = a[2];
      } else el[a[1]] = a[2];
    }
    out.push(el);
  }
  return out;
}

const byId = new Map();
for (const m of html.matchAll(/<(\w+)\b[^>]*\bid="([^"]+)"[^>]*>/g)) {
  if (!byId.has(m[2])) byId.set(m[2], new El(m[1]));
  const cls = m[0].match(/class="([^"]*)"/);
  if (cls) cls[1].split(/\s+/).forEach((c) => c && byId.get(m[2])._classes.add(c));
}
const panels = [...html.matchAll(/id="(panel-[^"]+)"/g)].map((m) => {
  const el = byId.get(m[1]);
  el.id = m[1];
  el._classes.add("panel");
  return el;
});
const tabButtons = [...html.matchAll(/data-tab="([^"]+)"/g)].map((m) => {
  const el = new El("button");
  el.dataset.tab = m[1];
  return el;
});
const topButtons = [...html.matchAll(/data-top="([^"]+)"/g)].map((m) => {
  const el = new El("button");
  el.dataset.top = m[1];
  return el;
});
const opened = [];
const store = new Map([["aguiaSession", session]]);
const sandbox = {
  console,
  setTimeout,
  clearTimeout,
  URL,
  Blob: class {},
  Notification: undefined,
  localStorage: {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  },
  location: { hash: "", reload() {} },
  history: { replaceState() {} },
  fetch: (path, opts) => fetch(`${base}${path}`, opts),
  document: {
    getElementById: (id) => {
      if (!byId.has(id)) byId.set(id, new El());
      return byId.get(id);
    },
    querySelectorAll: (sel) => {
      if (sel === ".panel") return panels;
      if (sel === "#tabs button") return tabButtons;
      if (sel === "[data-top]") return topButtons;
      return [];
    },
    createElement: (tag) => new El(tag),
  },
};
sandbox.window = {
  scrollTo() {},
  open: (url) => opened.push(url),
  addEventListener() {},
};
sandbox.window.localStorage = sandbox.localStorage;
createContext(sandbox);
new Script("{\n" + served + "\nglobalThis.__load = load;\n}").runInContext(sandbox);
await sandbox.__load();
const $ = (id) => byId.get(id);
check("app abre logado, login escondido", $("login").classList.contains("hidden") && !$("app").classList.contains("hidden"));
check(
  "sem venda do ebook dentro do app para o criador",
  !$("bookStatus").textContent.includes("Comprar") &&
    $("bookStatus").textContent.includes("acesso ao livro está liberado"),
  $("bookStatus").textContent,
);

for (const tab of ["desafio", "livro", "progresso", "hoje"]) {
  await tabButtons.find((b) => b.dataset.tab === tab).click();
  check(`aba ${tab} responde ao clique`, $(`panel-${tab}`).classList.contains("active"));
}
await tabButtons.find((b) => b.dataset.tab === "livro").click();

const chapterButtons = $("chapters").querySelectorAll("[data-chapter]");
check("12 capítulos com botão Ler clicável", chapterButtons.length === 12);
await chapterButtons[0].click();
await new Promise((r) => setTimeout(r, 300));
check(
  "Ler capítulo 1 abre o leitor com texto",
  !$("reader").classList.contains("hidden") && $("readerBody").children.length > 0,
  $("readerMsg").textContent,
);
await $("closeReader").click();
check("voltar fecha o leitor", $("reader").classList.contains("hidden"));

const extraButtons = $("extras").querySelectorAll("[data-extra]");
check("extras liberados têm botão Abrir extra", extraButtons.length === 2);
await extraButtons[0].click();
await new Promise((r) => setTimeout(r, 2000));
check(
  "Abrir extra mostra o extra liberado no app",
  !$("extraReader").classList.contains("hidden") &&
    $("extraTitle").textContent.length > 0 &&
    $("extraBody").textContent.includes("liberado neste e-mail"),
  $("extraBody").textContent,
);
await $("closeExtra").click();
check("voltar fecha o extra", $("extraReader").classList.contains("hidden"));

const extraCards = $("extras").querySelectorAll("[data-extra-card]");
await extraCards[1].click();
await new Promise((r) => setTimeout(r, 2000));
check("clicar no card do extra liberado também abre", !$("extraReader").classList.contains("hidden"));

// Extra não liberado: sessão de quem comprou só a Planilha.
const bumpOrder = `clique-so-planilha-${suffix}`;
const bumpBody = JSON.stringify({
  order_id: bumpOrder,
  order_status: "paid",
  webhook_event_type: "order_approved",
  Customer: { email: "clique.planilha@example.com", full_name: "Clique Planilha" },
  Product: { product_name: "Planilha Financeira da Águia" },
  Commissions: { charge_amount: 990 },
});
await fetch(`${base}/api/kiwify-webhook?signature=${createHmac("sha1", token).update(bumpBody).digest("hex")}`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: bumpBody,
});
const bumpSession = await login("clique.planilha@example.com");
store.set("aguiaSession", bumpSession);
opened.length = 0;
new Script("{\n" + served + "\nglobalThis.__load = load;\n}").runInContext(sandbox);
await sandbox.__load();
const buyLinks = $("extras").querySelectorAll("a").filter((a) => a.href === "https://ocodigoaguia.com.br");
check("extra não liberado tem botão de compra clicável para o site oficial", buyLinks.length === 1);
const cards2 = $("extras").querySelectorAll("[data-extra-card]");
await cards2[0].click();
check("clicar no card do extra não liberado leva ao site oficial", opened.includes("https://ocodigoaguia.com.br"));
check(
  "quem só tem extra não vê venda do ebook dentro do app",
  !$("bookStatus").textContent.includes("Comprar"),
  $("bookStatus").textContent,
);

if (failures) process.exit(1);
console.log("Cliques OK");
