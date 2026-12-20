// App Código Águia público, isolado do site de vendas.
// Intercepta somente /app, /api/app/* e /api/kiwify-webhook em src/server.ts.
// Dados de aluno: D1 (binding DB) quando ligado. Sem DB, cai para memória
// efêmera do Worker, apenas para prévia e teste. Nunca guardar segredo aqui:
// KIWIFY_WEBHOOK_TOKEN, APP_OWNER_SECRET e RESEND_API_KEY são segredos do
// Worker. Acesso do aluno: e-mail da compra + código de confirmação enviado
// para esse e-mail. Sem serviço de e-mail ligado, só a prévia com
// APP_EMAIL_DEBUG=1 mostra o código de teste na tela, sem fingir envio real.
// No primeiro acesso, depois do código, o aluno pode criar senha para
// entrar depois com e-mail e senha. Senha só com hash PBKDF2 e salt,
// nunca texto puro. Código por e-mail segue como recuperação e troca.

import { blogPosts } from "./data/blog";
import { canonicalSlug } from "./lib/seo";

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
  RESEND_API_KEY?: string;
  APP_EMAIL_FROM?: string;
  APP_EMAIL_DEBUG?: string;
  ASSETS?: { fetch: (r: Request) => Promise<Response> };
};

type LoginCode = {
  email: string;
  code_hash: string;
  expires_at: string;
  attempts: number;
  created_at: string;
};

type Session = {
  token_hash: string;
  email: string;
  expires_at: string;
  created_at: string;
  auth_method?: string | null;
};

type PasswordRecord = {
  email: string;
  salt: string;
  password_hash: string;
  iterations: number;
  attempts: number;
  locked_until: string | null;
  created_at: string;
  updated_at: string;
};

type AuthedStudent = Student & { identity: string; authMethod: string | null };

type Student = {
  code: string;
  code_hash: string;
  email: string | null;
  name: string | null;
  order_id: string | null;
  status: string;
  created_at: string;
};

type Entitlement = {
  email: string;
  product_key: string;
  product_name: string;
  order_id: string;
  parent_order_id: string | null;
  status: string;
  price_cents: number | null;
  created_at: string;
  updated_at: string;
};

// Order bumps do checkout. Comprador de bump entra no app pelo e-mail da
// compra e acessa o que comprou dentro do app, marcado no banco.
// Conteúdo dos bumps não é inventado aqui: o app libera e mostra o acesso.
const BUMPS = [
  { key: "kit-validacao-rapida", name: "Kit de Validação Rápida", priceCents: 790 },
  { key: "planilha-financeira-aguia", name: "Planilha Financeira da Águia", priceCents: 990 },
] as const;
const PRINCIPAL = { key: "codigo-aguia", name: "O Código Águia", priceCents: 2990 };
// Criador do app. Lê o livro e abre os extras sem precisar de registro
// de compra no próprio e-mail, e nunca vê botão de comprar o ebook.
const CREATOR_EMAIL = "fomedeaguia@gmail.com";
const SITE_URL = "https://ocodigoaguia.com.br";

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

// Conteúdo e redes sociais, de volta por ordem do Fome em 20/dez/2026.
// Blog vem do RSS oficial. Publicados começa com links conferidos em
// 19 e 20/dez/2026, sem inventar publicação, título de frase ou data:
// onde a data não foi confirmada, ela fica nula e a tela declara isso.
// O dono atualiza a lista em POST /api/app/admin/published.
const BLOG_RSS_URL = "https://ocodigoaguia.com.br/rss.xml";
const SOCIALS = [
  { platform: "Instagram", handle: "@fomedeaguia", url: "https://www.instagram.com/fomedeaguia" },
  { platform: "TikTok", handle: "@fomedeaguia", url: "https://www.tiktok.com/@fomedeaguia" },
  { platform: "YouTube", handle: "@fomedeaguia", url: "https://www.youtube.com/@fomedeaguia" },
  { platform: "X", handle: "@fomedeaguia", url: "https://x.com/fomedeaguia" },
  { platform: "Substack", handle: "@fomedeaguia", url: "https://fomedeaguia.substack.com" },
];
type PublishedItem = {
  platform: string;
  title: string;
  url: string;
  published_at: string | null;
  checked_at: string;
};
const PUBLISHED_SEED: PublishedItem[] = [
  { platform: "Instagram", title: "Foto de frase publicada no Instagram", url: "https://www.instagram.com/p/DhKiTD1D0vZ/", published_at: "2026-12-20", checked_at: "2026-12-20" },
  { platform: "Instagram", title: "Foto de frase publicada no Instagram", url: "https://www.instagram.com/p/DhH9ksFmz4z/", published_at: "2026-12-19", checked_at: "2026-12-20" },
  { platform: "Instagram", title: "Foto de frase publicada no Instagram", url: "https://www.instagram.com/p/DhFYsK-lTrX/", published_at: "2026-12-18", checked_at: "2026-12-20" },
  { platform: "Instagram", title: "Reel publicado no Instagram", url: "https://www.instagram.com/reel/DhJ4Nu0pawB/", published_at: null, checked_at: "2026-12-20" },
  { platform: "TikTok", title: "Publicação recente no TikTok", url: "https://www.tiktok.com/@fomedeaguia/photo/7721323777795149076", published_at: null, checked_at: "2026-12-20" },
  { platform: "TikTok", title: "Vídeo recente no TikTok", url: "https://www.tiktok.com/@fomedeaguia/video/7721214261321567508", published_at: null, checked_at: "2026-12-20" },
  { platform: "TikTok", title: "Vídeo recente no TikTok", url: "https://www.tiktok.com/@fomedeaguia/video/7721177128569523462", published_at: null, checked_at: "2026-12-20" },
  { platform: "TikTok", title: "Vídeo recente no TikTok", url: "https://www.tiktok.com/@fomedeaguia/video/7721126632118947124", published_at: null, checked_at: "2026-12-20" },
  { platform: "YouTube", title: "O Código Águia em 1 minuto", url: "https://www.youtube.com/watch?v=yMt2ycMRAQE", published_at: null, checked_at: "2026-12-20" },
];

function decodeXml(value: string): string {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&amp;/g, "&")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function xmlField(item: string, tag: string): string {
  const match = item.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, "i"));
  return match ? decodeXml(match[1]) : "";
}

async function fetchBlog(): Promise<{ posts: Record<string, unknown>[]; error: string | null }> {
  // Reserva com a mesma base que gera o RSS: em produção o Worker não
  // deve depender de buscar o próprio domínio para listar o blog.
  const fallback = () => {
    const seen = new Set<string>();
    return [...blogPosts]
      .sort((a, b) => b.date.localeCompare(a.date))
      .filter((post) => {
        const slug = canonicalSlug(post.slug);
        if (seen.has(slug)) return false;
        seen.add(slug);
        return true;
      })
      .slice(0, 30)
      .map((post) => ({
        title: post.title,
        url: `https://ocodigoaguia.com.br/blog/${canonicalSlug(post.slug)}`,
        summary: post.excerpt,
        category: post.category,
        categories: [post.category, ...(post.tags ?? [])].filter(Boolean),
        publishedAt: post.date,
      }));
  };
  try {
    const res = await fetch(BLOG_RSS_URL, { headers: { accept: "application/rss+xml, application/xml" } });
    if (!res.ok) return { posts: fallback(), error: null };
    const xml = await res.text();
    const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)].slice(0, 30);
    const posts = items.map((m) => {
      const item = m[1];
      const categories = [...item.matchAll(/<category>([\s\S]*?)<\/category>/gi)].map((c) => decodeXml(c[1]));
      const pubDate = xmlField(item, "pubDate");
      const parsed = pubDate ? new Date(pubDate) : null;
      return {
        title: xmlField(item, "title"),
        url: xmlField(item, "link"),
        summary: xmlField(item, "description"),
        category: categories[0] ?? "",
        categories,
        publishedAt: parsed && !Number.isNaN(parsed.getTime()) ? parsed.toISOString() : null,
      };
    }).filter((p) => p.title && p.url);
    return { posts: posts.length ? posts : fallback(), error: null };
  } catch {
    return { posts: fallback(), error: null };
  }
}

async function publishedItems(env: AppEnv): Promise<PublishedItem[]> {
  if (!env.DB) return PUBLISHED_SEED;
  await ensureSchema(env);
  const rows = await env.DB.prepare(
    "SELECT platform, title, url, published_at, checked_at FROM app_published_items ORDER BY checked_at DESC, published_at IS NULL, published_at DESC",
  ).all<PublishedItem>();
  return rows.results.length ? rows.results : PUBLISHED_SEED;
}

// Memória efêmera só para prévia sem D1 ligado.
const mem = {
  students: new Map<string, Student>(),
  days: new Map<string, Record<string, unknown>>(),
  plans: new Map<string, Record<string, unknown>>(),
  events: new Set<string>(),
  loginCodes: new Map<string, LoginCode>(),
  sessions: new Map<string, Session>(),
  entitlements: new Map<string, Entitlement>(),
  passwords: new Map<string, PasswordRecord>(),
  bookChapters: new Map<number, { title: string; body: string }>(),
  bookMarks: new Map<string, { marked: boolean; note: string }>(),
};

const LOGIN_CODE_TTL_MS = 10 * 60 * 1000;
const LOGIN_CODE_COOLDOWN_MS = 60 * 1000;
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const PASSWORD_ITERATIONS = 100_000;
const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_MAX_ATTEMPTS = 5;
const PASSWORD_LOCK_MS = 15 * 60 * 1000;
const GENERIC_PASSWORD_MESSAGE = "E-mail ou senha inválidos. Confira e tente de novo, ou entre com o código enviado para o e-mail da compra.";
const GENERIC_EMAIL_MESSAGE =
  "Se esse e-mail tiver uma compra ativa do Código Águia, enviamos um código de confirmação para ele. Confira a caixa de entrada e o spam.";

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

async function hmacHex(
  hash: "SHA-1" | "SHA-256",
  key: string,
  body: string | Uint8Array,
): Promise<string> {
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(key),
    { name: "HMAC", hash },
    false,
    ["sign"],
  );
  const bytes = typeof body === "string" ? new TextEncoder().encode(body) : new Uint8Array(body);
  const sig = await crypto.subtle.sign("HMAC", cryptoKey, bytes);
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// Validação do webhook da Kiwify. Contrato oficial (docs.kiwify.com.br,
// atualizado em 14/dez/2026): POST JSON, query signature com HMAC-SHA1
// hexadecimal do corpo cru, chave igual ao token do webhook, e o botão
// Testar Webhook segue o mesmo contrato com o token do formulário.
// Na prévia, mesmo com token idêntico, o teste caiu em invalid_signature,
// então a divergência está no que o emissor de teste assina de fato:
// serialização diferente do corpo enviado ou algoritmo diferente.
// Aceitar somente variantes que continuam exigindo o token: HMAC-SHA1 ou
// HMAC-SHA256, sobre os bytes crus, o texto sem espaços nas pontas, o JSON
// compacto re-serializado ou o JSON formatado. Sem token, ninguém forja
// nenhuma delas. Assinatura ausente ou vazia nunca passa.
async function validKiwifySignature(
  envToken: string,
  rawBytes: Uint8Array,
  rawText: string,
  signatures: string[],
): Promise<boolean> {
  const received = signatures
    .map((s) => s.trim().toLowerCase().replace(/^sha(1|256)=/, ""))
    .filter((s) => s.length > 0);
  if (received.length === 0) return false;
  const tokens = [...new Set([envToken, envToken.trim()])].filter((t) => t.length > 0);
  const messages: Array<string | Uint8Array> = [rawBytes];
  const trimmed = rawText.trim();
  if (trimmed !== rawText) messages.push(trimmed);
  try {
    const parsed = JSON.parse(rawText);
    messages.push(JSON.stringify(parsed));
    messages.push(JSON.stringify(parsed, null, 2));
  } catch {
    // Corpo não JSON: só os bytes crus podem validar, e o parse depois
    // recusa com 400 mesmo com assinatura certa.
  }
  const uniqueMessages = [
    ...new Map(messages.map((m) => [typeof m === "string" ? `s:${m}` : "bytes", m])).values(),
  ];
  for (const token of tokens) {
    for (const message of uniqueMessages) {
      for (const hash of ["SHA-1", "SHA-256"] as const) {
        const expected = await hmacHex(hash, token, message);
        if (received.some((sig) => timingSafeEqual(sig, expected))) return true;
      }
    }
  }
  return false;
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

function normalizeEmail(value: unknown): string {
  return String(value ?? "").trim().toLowerCase();
}

function isEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function newLoginCode(): string {
  const n = crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000;
  return String(n).padStart(6, "0");
}

function newSessionToken(): string {
  return [...crypto.getRandomValues(new Uint8Array(32))]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function bytesToHex(bytes: Uint8Array): string {
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function hexToBytes(hex: string): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(new ArrayBuffer(Math.floor(hex.length / 2)));
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

// PBKDF2-HMAC-SHA256 com salt aleatório por aluno. O banco guarda só
// salt, hash e iterações. Senha em texto puro nunca é salva nem logada.
async function passwordHash(password: string, saltHex: string, iterations: number): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: hexToBytes(saltHex), iterations },
    key,
    256,
  );
  return bytesToHex(new Uint8Array(bits));
}

async function loginCodeHash(env: AppEnv, email: string, code: string): Promise<string> {
  return sha256(`${email}:${code}:${env.APP_OWNER_SECRET ?? ""}`);
}

function emailConfigured(env: AppEnv): boolean {
  return Boolean(env.RESEND_API_KEY && env.APP_EMAIL_FROM);
}

async function sendLoginEmail(env: AppEnv, email: string, code: string): Promise<boolean> {
  if (!emailConfigured(env)) return false;
  const from = String(env.APP_EMAIL_FROM).includes("<")
    ? env.APP_EMAIL_FROM
    : `App Código Águia <${env.APP_EMAIL_FROM}>`;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        authorization: `Bearer ${env.RESEND_API_KEY}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [email],
        subject: "Seu código de acesso ao App Código Águia",
        text: `Seu código de confirmação é ${code}. Ele vale por 10 minutos. Se não foi você que pediu, ignore este e-mail.`,
        html: `<p>Seu código de confirmação é <strong>${code}</strong>.</p><p>Ele vale por 10 minutos. Se não foi você que pediu, ignore este e-mail.</p><p>Fome de Águia. Seja a águia, não o bando.</p>`,
      }),
    });
    if (!res.ok) console.error("sendLoginEmail recusado pelo provedor", res.status);
    return res.ok;
  } catch {
    console.error("sendLoginEmail falhou na rede");
    return false;
  }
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
    env.DB.prepare(
      "CREATE TABLE IF NOT EXISTS app_login_codes (email TEXT PRIMARY KEY, code_hash TEXT NOT NULL, expires_at TEXT NOT NULL, attempts INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL)",
    ),
    env.DB.prepare(
      "CREATE TABLE IF NOT EXISTS app_sessions (token_hash TEXT PRIMARY KEY, email TEXT NOT NULL, expires_at TEXT NOT NULL, created_at TEXT NOT NULL)",
    ),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS app_students_email_idx ON app_students (email)"),
    env.DB.prepare(
      "CREATE TABLE IF NOT EXISTS app_entitlements (email TEXT NOT NULL, product_key TEXT NOT NULL, product_name TEXT NOT NULL, order_id TEXT NOT NULL, parent_order_id TEXT, status TEXT NOT NULL DEFAULT 'active', price_cents INTEGER, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, PRIMARY KEY (email, product_key, order_id))",
    ),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS app_entitlements_email_idx ON app_entitlements (email)"),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS app_entitlements_order_idx ON app_entitlements (order_id)"),
    env.DB.prepare(
      "CREATE TABLE IF NOT EXISTS app_passwords (email TEXT PRIMARY KEY, salt TEXT NOT NULL, password_hash TEXT NOT NULL, iterations INTEGER NOT NULL, attempts INTEGER NOT NULL DEFAULT 0, locked_until TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)",
    ),
    env.DB.prepare(
      "CREATE TABLE IF NOT EXISTS app_published_items (url TEXT PRIMARY KEY, platform TEXT NOT NULL, title TEXT NOT NULL, published_at TEXT, checked_at TEXT NOT NULL)",
    ),
    // Livro completo em armazenamento privado do Worker, nunca no
    // repositório público nem em rota pública. Só sessão de aluno
    // ativo com o principal lê. Reembolso corta sessão e leitura.
    env.DB.prepare(
      "CREATE TABLE IF NOT EXISTS app_book_chapters (number INTEGER PRIMARY KEY, title TEXT NOT NULL, body TEXT NOT NULL, updated_at TEXT NOT NULL)",
    ),
    env.DB.prepare(
      "CREATE TABLE IF NOT EXISTS app_book_marks (identity TEXT NOT NULL, chapter INTEGER NOT NULL, marked INTEGER NOT NULL DEFAULT 0, note TEXT NOT NULL DEFAULT '', updated_at TEXT NOT NULL, PRIMARY KEY (identity, chapter))",
    ),
  ]);
  await healEventsTable(env);
  await healSessionsTable(env);
}

// Autocura: se app_events já existia no D1 com colunas diferentes das
// migrações (ex.: created_at no lugar de processed_at), o CREATE TABLE
// IF NOT EXISTS acima não corrige nada e todo insert do webhook lança
// exceção, resposta 500 e nenhum evento gravado, nem invalid_signature.
// Login por e-mail segue funcionando porque não toca app_events.
// Aqui a tabela é reconstruída preservando as linhas existentes.
async function healEventsTable(env: AppEnv): Promise<void> {
  if (!env.DB) return;
  try {
    const info = await env.DB.prepare("PRAGMA table_info(app_events)").all<{ name: string }>();
    const cols = new Set(info.results.map((c) => c.name));
    if (cols.has("id") && cols.has("type") && cols.has("processed_at")) return;
    const typeExpr = cols.has("type") ? "type" : cols.has("event_type") ? "event_type" : "'unknown'";
    const processedExpr = cols.has("processed_at")
      ? "processed_at"
      : cols.has("created_at")
        ? "created_at"
        : "datetime('now')";
    const idExpr = cols.has("id") ? "id" : "CAST(rowid AS TEXT)";
    await env.DB.batch([
      env.DB.prepare("ALTER TABLE app_events RENAME TO app_events_divergente"),
      env.DB.prepare(
        "CREATE TABLE app_events (id TEXT PRIMARY KEY, type TEXT NOT NULL, processed_at TEXT NOT NULL)",
      ),
      env.DB.prepare(
        `INSERT OR IGNORE INTO app_events (id, type, processed_at) SELECT ${idExpr}, ${typeExpr}, ${processedExpr} FROM app_events_divergente`,
      ),
      env.DB.prepare("DROP TABLE app_events_divergente"),
    ]);
  } catch {
    // Corrida entre isolates reconstruindo ao mesmo tempo: quem perde
    // segue com a tabela já corrigida pelo outro.
  }
}

// Sessões antigas não têm auth_method. A coluna separa sessão nascida do
// código por e-mail, que pode criar ou trocar senha, de sessão de senha.
async function healSessionsTable(env: AppEnv): Promise<void> {
  if (!env.DB) return;
  try {
    const info = await env.DB.prepare("PRAGMA table_info(app_sessions)").all<{ name: string }>();
    if (!info.results.some((c) => c.name === "auth_method")) {
      await env.DB.prepare("ALTER TABLE app_sessions ADD COLUMN auth_method TEXT").run();
    }
  } catch {
    // Corrida entre isolates: quem perde segue com a coluna já criada.
  }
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
    email: input.email ? normalizeEmail(input.email) : null,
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

async function activeStudentByEmail(env: AppEnv, email: string): Promise<Student | null> {
  const normalized = normalizeEmail(email);
  if (!normalized) return null;
  if (env.DB) {
    await ensureSchema(env);
    return env.DB.prepare(
      "SELECT * FROM app_students WHERE lower(email) = ? AND status = 'active' ORDER BY created_at DESC LIMIT 1",
    )
      .bind(normalized)
      .first<Student>();
  }
  return (
    [...mem.students.values()]
      .filter((st) => normalizeEmail(st.email) === normalized && st.status === "active")
      .sort((a, b) => b.created_at.localeCompare(a.created_at))[0] ?? null
  );
}

async function entitlementsByEmail(env: AppEnv, email: string): Promise<Entitlement[]> {
  const normalized = normalizeEmail(email);
  if (!normalized) return [];
  if (env.DB) {
    await ensureSchema(env);
    const rows = await env.DB.prepare(
      "SELECT * FROM app_entitlements WHERE lower(email) = ? ORDER BY created_at",
    )
      .bind(normalized)
      .all<Entitlement>();
    return rows.results;
  }
  return [...mem.entitlements.values()].filter((e) => e.email === normalized);
}

async function upsertEntitlement(
  env: AppEnv,
  input: {
    email: string;
    productKey: string;
    productName: string;
    orderId: string;
    parentOrderId?: string | null;
    priceCents?: number | null;
    status?: string;
  },
): Promise<boolean> {
  const email = normalizeEmail(input.email);
  if (!email || !input.orderId) return false;
  const now = new Date().toISOString();
  const status = input.status === "revoked" ? "revoked" : "active";
  const existing = (await entitlementsByEmail(env, email)).find(
    (e) => e.product_key === input.productKey && e.order_id === input.orderId,
  );
  const record: Entitlement = {
    email,
    product_key: input.productKey,
    product_name: input.productName,
    order_id: input.orderId,
    parent_order_id: input.parentOrderId ?? existing?.parent_order_id ?? null,
    status,
    price_cents: input.priceCents ?? existing?.price_cents ?? null,
    created_at: existing?.created_at ?? now,
    updated_at: now,
  };
  if (env.DB) {
    await ensureSchema(env);
    await env.DB.prepare(
      "INSERT INTO app_entitlements (email, product_key, product_name, order_id, parent_order_id, status, price_cents, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(email, product_key, order_id) DO UPDATE SET product_name = excluded.product_name, parent_order_id = excluded.parent_order_id, status = excluded.status, price_cents = excluded.price_cents, updated_at = excluded.updated_at",
    )
      .bind(
        record.email,
        record.product_key,
        record.product_name,
        record.order_id,
        record.parent_order_id,
        record.status,
        record.price_cents,
        record.created_at,
        record.updated_at,
      )
      .run();
  } else {
    mem.entitlements.set(`${email}:${input.productKey}:${input.orderId}`, record);
  }
  return !existing || existing.status !== status;
}

async function revokeEntitlements(
  env: AppEnv,
  filter: { email?: string | null; orderId?: string; parentOrderId?: string; productKeys?: string[] },
): Promise<number> {
  let rows: Entitlement[] = [];
  if (env.DB) {
    await ensureSchema(env);
    const all = await env.DB.prepare("SELECT * FROM app_entitlements WHERE status = 'active'").all<Entitlement>();
    rows = all.results;
  } else {
    rows = [...mem.entitlements.values()].filter((e) => e.status === "active");
  }
  const email = filter.email ? normalizeEmail(filter.email) : "";
  const targets = rows.filter((e) => {
    if (filter.productKeys && !filter.productKeys.includes(e.product_key)) return false;
    if (filter.orderId && e.order_id === filter.orderId) return true;
    if (filter.parentOrderId && e.parent_order_id === filter.parentOrderId) return true;
    if (email && e.email === email && !filter.orderId && !filter.parentOrderId) return true;
    // Principal revogado sem vínculo de pai conhecido: bumps do mesmo
    // e-mail caem junto, porque reembolso do principal revoga tudo.
    if (email && e.email === email && filter.productKeys?.includes(PRINCIPAL.key)) return true;
    if (email && e.email === email && filter.productKeys?.some((k) => BUMPS.some((b) => b.key === k)) && !filter.orderId)
      return true;
    return false;
  });
  for (const target of targets) {
    await upsertEntitlement(env, {
      email: target.email,
      productKey: target.product_key,
      productName: target.product_name,
      orderId: target.order_id,
      parentOrderId: target.parent_order_id,
      priceCents: target.price_cents,
      status: "revoked",
    });
  }
  return targets.length;
}

function isCreator(email: string | null | undefined): boolean {
  return normalizeEmail(email ?? "") === CREATOR_EMAIL;
}

// Quem lê o ebook: criador, quem tem O Código Águia ativo, ou aluno
// ativo importado da área de membros antes de existir registro de
// compra por item. Comprador importado e criador não podem cair como
// "não comprou" nem ver venda do ebook dentro do app. Quem comprou só
// um extra não tem cadastro de aluno do principal nem item principal,
// então segue sem ler o livro. Principal revogado sem item ativo não lê.
function ownsPrincipal(
  student: { email: string | null; code_hash: string },
  entitlements: Entitlement[],
): boolean {
  if (isCreator(student.email)) return true;
  const principal = entitlements.filter((e) => e.product_key === PRINCIPAL.key);
  if (principal.some((e) => e.status === "active")) return true;
  if (principal.length > 0) return false;
  return Boolean(student.code_hash);
}

function ownsExtra(
  student: { email: string | null },
  entitlements: Entitlement[],
  key: string,
): boolean {
  if (isCreator(student.email)) return true;
  return entitlements.some((e) => e.product_key === key && e.status === "active");
}

// Acesso ao app: aluno legado ativo, principal ativo ou bump ativo.
// Quem comprou só o bump entra pelo e-mail e acessa o bump no app.
async function appAccessByEmail(
  env: AppEnv,
  email: string,
): Promise<{ name: string | null; entitlements: Entitlement[] } | null> {
  const student = await activeStudentByEmail(env, email);
  const entitlements = await entitlementsByEmail(env, email);
  const active = entitlements.filter((e) => e.status === "active");
  if (!student && active.length === 0) return null;
  return { name: student?.name ?? null, entitlements };
}

async function saveLoginCode(env: AppEnv, record: LoginCode): Promise<void> {
  if (env.DB) {
    await ensureSchema(env);
    await env.DB.prepare(
      "INSERT INTO app_login_codes (email, code_hash, expires_at, attempts, created_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(email) DO UPDATE SET code_hash = excluded.code_hash, expires_at = excluded.expires_at, attempts = excluded.attempts, created_at = excluded.created_at",
    )
      .bind(record.email, record.code_hash, record.expires_at, record.attempts, record.created_at)
      .run();
  } else {
    mem.loginCodes.set(record.email, record);
  }
}

async function getLoginCode(env: AppEnv, email: string): Promise<LoginCode | null> {
  if (env.DB) {
    await ensureSchema(env);
    return env.DB.prepare("SELECT * FROM app_login_codes WHERE email = ?").bind(email).first<LoginCode>();
  }
  return mem.loginCodes.get(email) ?? null;
}

async function deleteLoginCode(env: AppEnv, email: string): Promise<void> {
  if (env.DB) {
    await ensureSchema(env);
    await env.DB.prepare("DELETE FROM app_login_codes WHERE email = ?").bind(email).run();
  } else {
    mem.loginCodes.delete(email);
  }
}

async function saveSession(env: AppEnv, record: Session): Promise<void> {
  if (env.DB) {
    await ensureSchema(env);
    await env.DB.prepare(
      "INSERT INTO app_sessions (token_hash, email, expires_at, created_at, auth_method) VALUES (?, ?, ?, ?, ?)",
    )
      .bind(record.token_hash, record.email, record.expires_at, record.created_at, record.auth_method ?? null)
      .run();
  } else {
    mem.sessions.set(record.token_hash, record);
  }
}

async function getSession(env: AppEnv, tokenHash: string): Promise<Session | null> {
  if (env.DB) {
    await ensureSchema(env);
    return env.DB.prepare("SELECT * FROM app_sessions WHERE token_hash = ?").bind(tokenHash).first<Session>();
  }
  return mem.sessions.get(tokenHash) ?? null;
}

async function deleteSession(env: AppEnv, tokenHash: string): Promise<void> {
  if (env.DB) {
    await ensureSchema(env);
    await env.DB.prepare("DELETE FROM app_sessions WHERE token_hash = ?").bind(tokenHash).run();
  } else {
    mem.sessions.delete(tokenHash);
  }
}

async function getPassword(env: AppEnv, email: string): Promise<PasswordRecord | null> {
  const normalized = normalizeEmail(email);
  if (env.DB) {
    await ensureSchema(env);
    return env.DB.prepare("SELECT * FROM app_passwords WHERE lower(email) = ?")
      .bind(normalized)
      .first<PasswordRecord>();
  }
  return mem.passwords.get(normalized) ?? null;
}

async function savePassword(env: AppEnv, record: PasswordRecord): Promise<void> {
  if (env.DB) {
    await ensureSchema(env);
    await env.DB.prepare(
      "INSERT INTO app_passwords (email, salt, password_hash, iterations, attempts, locked_until, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(email) DO UPDATE SET salt = excluded.salt, password_hash = excluded.password_hash, iterations = excluded.iterations, attempts = excluded.attempts, locked_until = excluded.locked_until, updated_at = excluded.updated_at",
    )
      .bind(
        record.email,
        record.salt,
        record.password_hash,
        record.iterations,
        record.attempts,
        record.locked_until,
        record.created_at,
        record.updated_at,
      )
      .run();
  } else {
    mem.passwords.set(record.email, record);
  }
}

async function deletePasswordAndSessions(env: AppEnv, email: string): Promise<void> {
  const normalized = normalizeEmail(email);
  if (!normalized) return;
  if (env.DB) {
    await ensureSchema(env);
    await env.DB.batch([
      env.DB.prepare("DELETE FROM app_passwords WHERE lower(email) = ?").bind(normalized),
      env.DB.prepare("DELETE FROM app_sessions WHERE lower(email) = ?").bind(normalized),
      env.DB.prepare("DELETE FROM app_login_codes WHERE lower(email) = ?").bind(normalized),
    ]);
  } else {
    mem.passwords.delete(normalized);
    for (const [hash, session] of mem.sessions) {
      if (normalizeEmail(session.email) === normalized) mem.sessions.delete(hash);
    }
    mem.loginCodes.delete(normalized);
  }
}

// Reembolso que deixa o e-mail sem nenhum acesso ativo corta sessão,
// código pendente e senha. Se outro produto ativo sobra, nada cai.
async function cutAccessIfRevoked(env: AppEnv, email: string | null | undefined): Promise<void> {
  const normalized = normalizeEmail(email ?? "");
  if (!normalized) return;
  if (await appAccessByEmail(env, normalized)) return;
  await deletePasswordAndSessions(env, normalized);
}

async function createSession(env: AppEnv, email: string, authMethod: string): Promise<string> {
  const token = newSessionToken();
  await saveSession(env, {
    token_hash: await sha256(token),
    email: normalizeEmail(email),
    expires_at: new Date(Date.now() + SESSION_TTL_MS).toISOString(),
    created_at: new Date().toISOString(),
    auth_method: authMethod,
  });
  return token;
}

async function upsertStudent(
  env: AppEnv,
  input: { email?: string | null; name?: string | null; orderId?: string | null; status?: string },
): Promise<Student> {
  const status = input.status === "revoked" ? "revoked" : "active";
  if (input.orderId) {
    const existing = await studentByOrder(env, input.orderId);
    if (existing) {
      existing.email = input.email ? normalizeEmail(input.email) : existing.email;
      existing.name = input.name ?? existing.name;
      existing.status = status;
      if (env.DB) {
        await ensureSchema(env);
        await env.DB.prepare("UPDATE app_students SET email = ?, name = ?, status = ? WHERE order_id = ?")
          .bind(existing.email, existing.name, existing.status, input.orderId)
          .run();
      }
      return existing;
    }
  }
  const student = await createStudent(env, input);
  if (status !== "active") {
    student.status = status;
    if (env.DB) {
      await env.DB.prepare("UPDATE app_students SET status = ? WHERE code_hash = ?")
        .bind(status, student.code_hash)
        .run();
    }
  }
  return student;
}

async function requireStudent(env: AppEnv, request: Request): Promise<AuthedStudent | Response> {
  const auth = request.headers.get("authorization") ?? "";
  const token = request.headers.get("x-student-session") ?? (auth.startsWith("Bearer ") ? auth.slice(7) : "");
  if (!token) return json({ error: "Entre com o e-mail da compra para continuar." }, 401);
  const session = await getSession(env, await sha256(token));
  if (!session || Date.parse(session.expires_at) <= Date.now()) {
    return json({ error: "Sessão expirada. Entre de novo com o e-mail da compra." }, 401);
  }
  const access = await appAccessByEmail(env, session.email);
  if (!access) return json({ error: "Acesso revogado." }, 403);
  const student = await activeStudentByEmail(env, session.email);
  return {
    code: student?.code ?? "",
    code_hash: student?.code_hash ?? "",
    email: normalizeEmail(session.email),
    name: access.name,
    order_id: student?.order_id ?? null,
    status: "active",
    created_at: student?.created_at ?? new Date().toISOString(),
    identity: await sha256(`email:${normalizeEmail(session.email)}`),
    authMethod: session.auth_method ?? null,
  };
}

function todayBelem(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Belem" }).format(new Date());
}

function fraseDoDia(day: string): string {
  let n = 0;
  for (const ch of day) n += ch.charCodeAt(0);
  return FRASES[n % FRASES.length];
}

// Eventos da Kiwify: o gatilho no painel tem nome em português
// (compra_aprovada) e o payload traz webhook_event_type em inglês
// (order_approved). Aceitar os dois nomes, e o status como reserva.
const APPROVED_EVENTS = ["order_approved", "compra_aprovada"];
const REVOKED_EVENTS = [
  "order_refunded",
  "compra_reembolsada",
  "chargeback",
  "subscription_canceled",
  "assinatura_cancelada",
];

async function recordEvent(env: AppEnv, id: string, type: string): Promise<void> {
  if (env.DB) {
    try {
      await ensureSchema(env);
      await env.DB.prepare(
        "INSERT OR IGNORE INTO app_events (id, type, processed_at) VALUES (?, ?, ?)",
      )
        .bind(id, type, new Date().toISOString())
        .run();
    } catch {
      // Registro de diagnóstico nunca pode virar 500 nem mascarar a
      // resposta real do webhook, por exemplo o 401 de assinatura.
    }
  } else {
    mem.events.add(id);
  }
}

function normalizeText(value: unknown): string {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}

type PayloadItem = {
  key: string;
  name: string;
  orderId: string;
  parentOrderId: string | null;
  priceCents: number | null;
  isBump: boolean;
};

function productKey(name: string, priceCents: number | null, isBump: boolean): { key: string; name: string } {
  const n = normalizeText(name);
  if (n.includes("kit de validacao")) return { key: BUMPS[0].key, name: BUMPS[0].name };
  if (n.includes("planilha financeira")) return { key: BUMPS[1].key, name: BUMPS[1].name };
  if (n.includes("codigo aguia")) return { key: PRINCIPAL.key, name: PRINCIPAL.name };
  if (priceCents === BUMPS[0].priceCents) return { key: BUMPS[0].key, name: BUMPS[0].name };
  if (priceCents === BUMPS[1].priceCents) return { key: BUMPS[1].key, name: BUMPS[1].name };
  if (isBump && name) return { key: `bump-${n.replace(/[^a-z0-9]+/g, "-")}`, name };
  return { key: PRINCIPAL.key, name: name || PRINCIPAL.name };
}

function centsOf(value: unknown): number | null {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return null;
  // Kiwify manda centavos nos campos de cobrança. Valor pequeno com
  // decimal é tratado como reais e convertido.
  return Number.isInteger(n) ? n : Math.round(n * 100);
}

// Itens da compra: principal e order bumps. A Kiwify pode mandar cada
// bump como pedido próprio do mesmo checkout ou listar os itens no
// payload. Aceitar os dois, identificando pelo nome e pelo preço.
function parsePayloadItems(payload: Record<string, any>, orderId: string): PayloadItem[] {
  const parentOrderId =
    String(payload.parent_order_id ?? payload.main_order_id ?? payload.parent_id ?? "") || null;
  const rawItems: any[] = [];
  for (const field of ["products", "items", "order_bumps", "bumps", "Products", "OrderBumps", "order_items"]) {
    if (Array.isArray(payload[field])) rawItems.push(...payload[field]);
  }
  const items: PayloadItem[] = [];
  const push = (raw: any, forceBump: boolean) => {
    if (!raw || typeof raw !== "object") return;
    const product = raw.Product ?? raw.product ?? raw;
    const name = String(
      product.product_name ?? product.name ?? product.title ?? raw.product_name ?? raw.name ?? "",
    );
    const priceCents = centsOf(
      raw.charge_amount ?? raw.price_cents ?? raw.amount ?? raw.price ?? product.price,
    );
    const isBump = Boolean(
      forceBump || raw.is_order_bump || raw.order_bump || raw.bump || product.is_order_bump,
    );
    const identified = productKey(name, priceCents, isBump);
    const itemOrderId = String(raw.order_id ?? raw.id ?? orderId);
    items.push({
      key: identified.key,
      name: identified.name,
      orderId: itemOrderId,
      parentOrderId: String(raw.parent_order_id ?? raw.main_order_id ?? parentOrderId ?? "") || null,
      priceCents,
      isBump: identified.key !== PRINCIPAL.key,
    });
  };
  if (rawItems.length) {
    for (const raw of rawItems) push(raw, false);
  } else {
    push(payload.Product ?? payload.product ?? { product_name: payload.product_name ?? "" }, false);
  }
  const seen = new Set<string>();
  return items.filter((item) => {
    const id = `${item.key}:${item.orderId}`;
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

async function handleWebhook(env: AppEnv, request: Request): Promise<Response> {
  const token = env.KIWIFY_WEBHOOK_TOKEN ?? "";
  if (!token.trim()) return json({ error: "Webhook ainda não configurado." }, 503);
  // Bytes crus exatamente como chegaram, antes de qualquer parse ou
  // decodificação que possa alterar o corpo assinado.
  const rawBytes = new Uint8Array(await request.arrayBuffer());
  const raw = new TextDecoder().decode(rawBytes);
  const signatures = [
    new URL(request.url).searchParams.get("signature") ?? "",
    request.headers.get("x-kiwify-signature") ?? "",
  ];
  if (!(await validKiwifySignature(token, rawBytes, raw, signatures))) {
    // Diagnóstico sem criar aluno e sem expor segredo: o tamanho da
    // assinatura recebida separa os casos no reteste. 0 é assinatura
    // ausente, 40 é HMAC-SHA1 que não bateu, 64 é HMAC-SHA256 que não
    // bateu. O id leva o hash do corpo, reenvio igual não enche a tabela.
    const sigLen = Math.max(...signatures.map((s) => s.trim().length), 0);
    await recordEvent(
      env,
      `sigfail:${(await sha256(raw)).slice(0, 32)}:s${sigLen}`,
      sigLen === 0 ? "missing_signature" : "invalid_signature",
    );
    return json({ error: "Assinatura inválida." }, 401);
  }
  let parsed: Record<string, any>;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return json({ error: "JSON inválido." }, 400);
  }
  // Payload oficial é plano. Alguns envios de teste vêm aninhados em
  // data/order; desembrulhar sem perder os campos do nível de cima.
  const payload: Record<string, any> = {
    ...parsed,
    ...(parsed.data ?? {}),
    ...(parsed.order ?? {}),
  };
  const type = String(payload.webhook_event_type ?? payload.event ?? payload.type ?? "");
  const orderId = String(payload.order_id ?? payload.subscription_id ?? payload.id ?? "");
  if (!orderId) {
    await recordEvent(env, `noorder:${(await sha256(raw)).slice(0, 32)}`, type || "sem_tipo");
    return json({ ok: true, ignored: "sem order_id" });
  }
  const eventId = `${orderId}:${type}`;

  if (env.DB) {
    await ensureSchema(env);
    const seen = await env.DB.prepare("SELECT id FROM app_events WHERE id = ?").bind(eventId).first();
    if (seen) return json({ ok: true, duplicated: true });
  } else if (mem.events.has(eventId)) {
    return json({ ok: true, duplicated: true });
  }

  // Revogação primeiro: evento de reembolso, chargeback ou cancelamento
  // nunca pode cair no ramo de compra paga pelo order_status.
  // Reembolso de bump revoga só o bump. Reembolso do principal revoga
  // tudo, principal e bumps do mesmo comprador.
  const customer = payload.Customer ?? payload.customer ?? {};
  const email = normalizeEmail(customer.email ?? payload.customer_email ?? payload.email ?? "");
  const name = customer.full_name ?? customer.name ?? payload.customer_name ?? null;
  const items = parsePayloadItems(payload, orderId);
  const bumpKeys = items.filter((i) => i.isBump).map((i) => i.key);
  const hasPrincipal = items.some((i) => !i.isBump);
  let result: Record<string, unknown>;
  if (REVOKED_EVENTS.includes(type) || ["refunded", "chargedback"].includes(payload.order_status)) {
    if (!hasPrincipal && bumpKeys.length) {
      let revokedCount = await revokeEntitlements(env, { email, orderId, productKeys: bumpKeys });
      if (revokedCount === 0 && email) {
        revokedCount = await revokeEntitlements(env, { email, productKeys: bumpKeys });
      }
      await cutAccessIfRevoked(env, email);
      result = { ok: true, revoked: revokedCount > 0, scope: "bump", bumps: bumpKeys };
    } else {
      const legacyRevoked = await setStatusByOrder(env, orderId, "revoked");
      const student = await studentByOrder(env, orderId);
      const revokedCount = await revokeEntitlements(env, {
        email: email || student?.email || null,
        orderId,
        parentOrderId: orderId,
        productKeys: [PRINCIPAL.key, ...BUMPS.map((b) => b.key)],
      });
      await cutAccessIfRevoked(env, email || student?.email || null);
      result = {
        ok: true,
        revoked: legacyRevoked || revokedCount > 0,
        scope: "all",
        bumps: BUMPS.map((b) => b.key),
      };
    }
  } else if (APPROVED_EVENTS.includes(type) || payload.order_status === "paid") {
    let created = false;
    if (hasPrincipal) {
      const existing = await studentByOrder(env, orderId);
      if (existing) {
        if (existing.status !== "active") await setStatusByOrder(env, orderId, "active");
      } else {
        await createStudent(env, { email: email || null, name, orderId });
        created = true;
      }
    }
    const granted: string[] = [];
    for (const item of items) {
      const changed = await upsertEntitlement(env, {
        email,
        productKey: item.key,
        productName: item.name,
        orderId: item.orderId,
        parentOrderId: item.parentOrderId ?? (item.isBump && hasPrincipal ? orderId : null),
        priceCents: item.priceCents,
        status: "active",
      });
      if (changed) granted.push(item.key);
      if (item.isBump && changed) created = true;
    }
    result = {
      ok: true,
      created,
      duplicated: !created,
      bumps: bumpKeys,
      entitlements: items.map((i) => i.key),
    };
  } else {
    result = { ok: true, ignored: type || "sem tipo" };
  }

  // Gravar só depois de processar: se criar ou revogar falhar, o reenvio
  // da Kiwify ainda consegue concluir, sem ficar marcado como duplicado.
  await recordEvent(env, eventId, type);
  return json(result);
}

async function handleApi(env: AppEnv, request: Request, path: string): Promise<Response> {
  if (path === "/api/kiwify-webhook") {
    if (request.method !== "POST") return json({ error: "Método não permitido." }, 405);
    return handleWebhook(env, request);
  }

  if (path === "/api/app/email/request" && request.method === "POST") {
    const body = (await request.json().catch(() => ({}))) as { email?: string };
    const email = normalizeEmail(body.email);
    if (!isEmail(email)) return json({ error: "Informe um e-mail válido, o mesmo usado na compra." }, 400);
    const debug = env.APP_EMAIL_DEBUG === "1";
    const base = {
      ok: true,
      message: GENERIC_EMAIL_MESSAGE,
      emailConfigured: emailConfigured(env),
      previewDebug: debug,
    };
    // Sem provedor ligado, falha honesta igual para todo e-mail, sem
    // fingir envio e sem confirmar quem comprou.
    if (!debug && !emailConfigured(env)) {
      return json(
        { error: "Envio de código indisponível agora. Tente de novo em instantes." },
        503,
      );
    }
    const access = await appAccessByEmail(env, email);
    // Resposta genérica de propósito: não confirma se o e-mail comprou.
    // Principal ativo ou bump ativo recebe código.
    if (!access) return json(base);
    const existing = await getLoginCode(env, email);
    if (
      existing &&
      Date.now() - Date.parse(existing.created_at) < LOGIN_CODE_COOLDOWN_MS &&
      Date.parse(existing.expires_at) > Date.now() &&
      !debug
    ) {
      // Não reenvia em silêncio: a tela avisa a espera e o aluno usa o
      // código já enviado ou pede outro quando a espera acabar.
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil(
          (LOGIN_CODE_COOLDOWN_MS - (Date.now() - Date.parse(existing.created_at))) / 1000,
        ),
      );
      return json({ ...base, delivery: "cooldown", retryAfterSeconds });
    }
    const code = newLoginCode();
    await saveLoginCode(env, {
      email,
      code_hash: await loginCodeHash(env, email, code),
      expires_at: new Date(Date.now() + LOGIN_CODE_TTL_MS).toISOString(),
      attempts: 0,
      created_at: new Date().toISOString(),
    });
    const sent = await sendLoginEmail(env, email, code);
    if (!sent && !debug) {
      // Provedor recusou: apaga o código não entregue e avisa na tela,
      // em vez de deixar o aluno esperando e-mail que nunca sai.
      await deleteLoginCode(env, email);
      return json(
        { error: "Não conseguimos enviar o código agora. Confira o e-mail e tente de novo em instantes." },
        503,
      );
    }
    if (debug && !sent) {
      // Prévia sem serviço de e-mail: mostra o código de teste e declara
      // que não houve envio real. Nunca ligar APP_EMAIL_DEBUG em produção.
      return json({
        ...base,
        delivery: "preview-debug",
        debugCode: code,
        message: "Prévia sem envio real de e-mail. Use o código de teste abaixo.",
      });
    }
    return json({ ...base, delivery: sent ? "sent" : "not-configured" });
  }

  if (path === "/api/app/email/verify" && request.method === "POST") {
    const body = (await request.json().catch(() => ({}))) as { email?: string; code?: string };
    const email = normalizeEmail(body.email);
    const code = String(body.code ?? "").trim();
    if (!isEmail(email) || !/^\d{6}$/.test(code)) {
      return json({ error: "Informe o e-mail da compra e o código de 6 dígitos." }, 400);
    }
    const record = await getLoginCode(env, email);
    const generic = "Código inválido ou expirado. Peça um novo código e tente de novo.";
    if (!record || Date.parse(record.expires_at) <= Date.now() || record.attempts >= 5) {
      if (record) await deleteLoginCode(env, email);
      return json({ error: generic }, 401);
    }
    const expected = await loginCodeHash(env, email, code);
    if (!timingSafeEqual(expected, record.code_hash)) {
      record.attempts += 1;
      if (record.attempts >= 5) await deleteLoginCode(env, email);
      else await saveLoginCode(env, record);
      return json({ error: generic }, 401);
    }
    const access = await appAccessByEmail(env, email);
    await deleteLoginCode(env, email);
    if (!access) return json({ error: "Acesso revogado." }, 403);
    const token = await createSession(env, email, "email-code");
    const hasPassword = Boolean(await getPassword(env, email));
    return json({
      ok: true,
      session: token,
      name: access.name,
      hasPassword,
      // Primeiro acesso: a tela oferece criar senha, sem travar quem
      // preferir seguir só com código por e-mail.
      needsPasswordSetup: !hasPassword,
      canChangePassword: true,
      storage: env.DB ? "d1" : "memory-preview",
    });
  }

  if (path === "/api/app/password/login" && request.method === "POST") {
    const body = (await request.json().catch(() => ({}))) as { email?: string; password?: string };
    const email = normalizeEmail(body.email);
    const password = String(body.password ?? "");
    const generic = () => json({ error: GENERIC_PASSWORD_MESSAGE }, 401);
    if (!isEmail(email) || !password) return generic();
    const [access, record] = await Promise.all([appAccessByEmail(env, email), getPassword(env, email)]);
    if (!access || !record) {
      // Mesmo custo de hash do caminho real, sem confirmar se o e-mail
      // comprou, se tem senha ou se foi revogado.
      await passwordHash(password, "00".repeat(16), PASSWORD_ITERATIONS);
      return generic();
    }
    if (record.locked_until && Date.parse(record.locked_until) > Date.now()) return generic();
    const expected = await passwordHash(password, record.salt, record.iterations);
    if (!timingSafeEqual(expected, record.password_hash)) {
      record.attempts += 1;
      if (record.attempts >= PASSWORD_MAX_ATTEMPTS) {
        record.attempts = 0;
        record.locked_until = new Date(Date.now() + PASSWORD_LOCK_MS).toISOString();
      }
      record.updated_at = new Date().toISOString();
      await savePassword(env, record);
      return generic();
    }
    if (record.attempts || record.locked_until) {
      record.attempts = 0;
      record.locked_until = null;
      record.updated_at = new Date().toISOString();
      await savePassword(env, record);
    }
    const token = await createSession(env, email, "password");
    return json({
      ok: true,
      session: token,
      name: access.name,
      hasPassword: true,
      needsPasswordSetup: false,
      storage: env.DB ? "d1" : "memory-preview",
    });
  }

  if (path === "/api/app/password/set" && request.method === "POST") {
    const authed = await requireStudent(env, request);
    if (authed instanceof Response) return authed;
    const body = (await request.json().catch(() => ({}))) as {
      password?: string;
      currentPassword?: string;
    };
    const password = String(body.password ?? "");
    if (password.length < PASSWORD_MIN_LENGTH) {
      return json({ error: `Crie uma senha com pelo menos ${PASSWORD_MIN_LENGTH} caracteres.` }, 400);
    }
    const email = normalizeEmail(authed.email ?? "");
    const existing = await getPassword(env, email);
    // Criar no primeiro acesso e trocar depois do código por e-mail,
    // que é a recuperação. Sessão nascida de senha só troca informando
    // a senha atual.
    if (existing && authed.authMethod !== "email-code") {
      const current = String(body.currentPassword ?? "");
      const expected = current
        ? await passwordHash(current, existing.salt, existing.iterations)
        : "";
      if (!current || !timingSafeEqual(expected, existing.password_hash)) {
        return json(
          { error: "Informe a senha atual para trocar, ou entre com o código do e-mail para recuperar." },
          401,
        );
      }
    }
    const now = new Date().toISOString();
    const salt = bytesToHex(crypto.getRandomValues(new Uint8Array(16)));
    await savePassword(env, {
      email,
      salt,
      password_hash: await passwordHash(password, salt, PASSWORD_ITERATIONS),
      iterations: PASSWORD_ITERATIONS,
      attempts: 0,
      locked_until: null,
      created_at: existing?.created_at ?? now,
      updated_at: now,
    });
    return json({ ok: true, hasPassword: true, created: !existing });
  }

  if (path === "/api/app/logout" && request.method === "POST") {
    const auth = request.headers.get("authorization") ?? "";
    const token = request.headers.get("x-student-session") ?? (auth.startsWith("Bearer ") ? auth.slice(7) : "");
    if (token) await deleteSession(env, await sha256(token));
    return json({ ok: true });
  }

  if (path === "/api/app/admin/import" && request.method === "POST") {
    if (!env.APP_OWNER_SECRET) return json({ error: "Segredo do dono não configurado." }, 503);
    if (!timingSafeEqual(request.headers.get("x-owner-secret") ?? "", env.APP_OWNER_SECRET)) {
      return json({ error: "Não autorizado." }, 401);
    }
    const body = (await request.json().catch(() => ({}))) as {
      students?: {
        email?: string;
        name?: string;
        orderId?: string;
        status?: string;
        bumps?: string[];
      }[];
    };
    const list = Array.isArray(body.students) ? body.students.slice(0, 500) : [];
    let imported = 0;
    let skipped = 0;
    for (const item of list) {
      const email = normalizeEmail(item.email);
      if (!isEmail(email)) {
        skipped += 1;
        continue;
      }
      const orderId = item.orderId ?? `import-${email}`;
      await upsertStudent(env, { email, name: item.name, orderId: item.orderId, status: item.status });
      await upsertEntitlement(env, {
        email,
        productKey: PRINCIPAL.key,
        productName: PRINCIPAL.name,
        orderId,
        priceCents: PRINCIPAL.priceCents,
        status: item.status === "revoked" ? "revoked" : "active",
      });
      for (const bumpName of item.bumps ?? []) {
        const identified = productKey(String(bumpName), null, true);
        const bump = BUMPS.find((b) => b.key === identified.key);
        if (!bump) continue;
        await upsertEntitlement(env, {
          email,
          productKey: bump.key,
          productName: bump.name,
          orderId: `${orderId}:${bump.key}`,
          parentOrderId: orderId,
          priceCents: bump.priceCents,
          status: item.status === "revoked" ? "revoked" : "active",
        });
      }
      imported += 1;
    }
    return json({ ok: true, imported, skipped });
  }

  if (path === "/api/app/admin/published" && request.method === "POST") {
    if (!env.APP_OWNER_SECRET) return json({ error: "Segredo do dono não configurado." }, 503);
    if (!timingSafeEqual(request.headers.get("x-owner-secret") ?? "", env.APP_OWNER_SECRET)) {
      return json({ error: "Não autorizado." }, 401);
    }
    if (!env.DB) return json({ error: "Banco de alunos ainda não ligado nesta prévia." }, 503);
    const body = (await request.json().catch(() => ({}))) as {
      items?: { platform?: string; title?: string; url?: string; publishedAt?: string | null }[];
    };
    const list = Array.isArray(body.items) ? body.items.slice(0, 100) : [];
    const checkedAt = todayBelem();
    let saved = 0;
    let skipped = 0;
    await ensureSchema(env);
    for (const item of list) {
      const platform = String(item.platform ?? "").trim();
      const title = String(item.title ?? "").trim();
      const url = String(item.url ?? "").trim();
      const publishedAt = item.publishedAt ? String(item.publishedAt).slice(0, 10) : null;
      if (!platform || !title || !/^https:\/\//.test(url)) {
        skipped += 1;
        continue;
      }
      await env.DB.prepare(
        "INSERT INTO app_published_items (url, platform, title, published_at, checked_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(url) DO UPDATE SET platform = excluded.platform, title = excluded.title, published_at = excluded.published_at, checked_at = excluded.checked_at",
      )
        .bind(url, platform, title, publishedAt, checkedAt)
        .run();
      saved += 1;
    }
    return json({ ok: true, saved, skipped, checkedAt });
  }

  if (path === "/api/app/admin/book" && request.method === "POST") {
    // Importação dos capítulos: segredo do dono ou sessão válida do
    // criador logado no app. Assim o arquivo privado desta máquina e o
    // segredo guardado no painel não precisam se encontrar, e o texto
    // nunca passa por rota pública nem pelo repositório.
    const ownerOk = Boolean(
      env.APP_OWNER_SECRET &&
        timingSafeEqual(request.headers.get("x-owner-secret") ?? "", env.APP_OWNER_SECRET),
    );
    let creatorOk = false;
    if (!ownerOk) {
      const auth = request.headers.get("authorization") ?? "";
      const token =
        request.headers.get("x-student-session") ?? (auth.startsWith("Bearer ") ? auth.slice(7) : "");
      if (token) {
        const session = await getSession(env, await sha256(token));
        creatorOk = Boolean(
          session && Date.parse(session.expires_at) > Date.now() && isCreator(session.email),
        );
      }
    }
    if (!ownerOk && !creatorOk) {
      return json({ error: "Não autorizado." }, 401);
    }
    const body = (await request.json().catch(() => ({}))) as {
      chapters?: { number?: number; title?: string; body?: string }[];
    };
    const list = Array.isArray(body.chapters) ? body.chapters.slice(0, 12) : [];
    let saved = 0;
    let skipped = 0;
    if (env.DB) await ensureSchema(env);
    for (const chapter of list) {
      const number = Number(chapter.number);
      const title = String(chapter.title ?? "").trim();
      const text = String(chapter.body ?? "").trim();
      if (!Number.isInteger(number) || number < 1 || number > 12 || !title || text.length < 200) {
        skipped += 1;
        continue;
      }
      if (env.DB) {
        await env.DB.prepare(
          "INSERT INTO app_book_chapters (number, title, body, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(number) DO UPDATE SET title = excluded.title, body = excluded.body, updated_at = excluded.updated_at",
        )
          .bind(number, title, text, new Date().toISOString())
          .run();
      } else {
        mem.bookChapters.set(number, { title, body: text });
      }
      saved += 1;
    }
    return json({ ok: true, saved, skipped, storage: env.DB ? "d1-private" : "memory-preview" });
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

  if (path === "/api/app/content" && request.method === "GET") {
    const [blog, published] = await Promise.all([fetchBlog(), publishedItems(env)]);
    const updatedAt = published.reduce(
      (max, item) => (item.checked_at > max ? item.checked_at : max),
      "",
    );
    return json({
      ok: true,
      blog: {
        source: BLOG_RSS_URL,
        posts: blog.posts,
        error: blog.error,
        note: "O feed traz resumo. O artigo completo abre no site.",
      },
      published: {
        items: published.map((item) => ({
          platform: item.platform,
          title: item.title,
          url: item.url,
          publishedAt: item.published_at,
          checkedAt: item.checked_at,
        })),
        updatedAt: updatedAt || null,
      },
      // Último post conferido de cada rede. Sem item conferido da
      // plataforma, vem nulo e a tela mostra indisponível, nunca
      // post inventado nem zero fingido.
      latestByPlatform: ["Instagram", "TikTok", "YouTube"].map((platform) => {
        const item = published.find((i) => i.platform === platform);
        return {
          platform,
          post: item
            ? {
                title: item.title,
                url: item.url,
                publishedAt: item.published_at,
                checkedAt: item.checked_at,
              }
            : null,
        };
      }),
      socials: SOCIALS,
    });
  }

  if (path === "/api/app/book/chapter" && request.method === "GET") {
    const number = Number(new URL(request.url).searchParams.get("number"));
    if (!Number.isInteger(number) || number < 1 || number > 12) {
      return json({ error: "Capítulo inválido." }, 400);
    }
    // Só aluno ativo com O Código Águia lê. Extra sozinho não libera
    // o livro. Reembolso revoga acesso e sessão, então corta aqui.
    const entitlements = student.email ? await entitlementsByEmail(env, student.email) : [];
    if (!ownsPrincipal(student, entitlements)) {
      return json({ error: "Este capítulo é para quem comprou O Código Águia. Seu acesso neste e-mail é aos extras." }, 403);
    }
    let chapter: { title: string; body: string } | null = null;
    let mark: { marked: boolean; note: string } = { marked: false, note: "" };
    if (env.DB) {
      await ensureSchema(env);
      chapter = await env.DB.prepare("SELECT title, body FROM app_book_chapters WHERE number = ?")
        .bind(number)
        .first<{ title: string; body: string }>();
      const row = await env.DB.prepare(
        "SELECT marked, note FROM app_book_marks WHERE identity = ? AND chapter = ?",
      )
        .bind(student.identity, number)
        .first<{ marked: number; note: string }>();
      if (row) mark = { marked: Boolean(row.marked), note: row.note };
    } else {
      chapter = mem.bookChapters.get(number) ?? null;
      mark = mem.bookMarks.get(`${student.identity}:${number}`) ?? mark;
    }
    if (!chapter) {
      return json({ error: "Seu acesso ao livro está liberado. Este capítulo ainda está sendo liberado aqui dentro do app, a leitura segue na área de membros da compra enquanto isso." }, 404);
    }
    return json({ ok: true, number, title: chapter.title, body: chapter.body, mark });
  }

  if (path === "/api/app/book/mark" && request.method === "POST") {
    const body = (await request.json().catch(() => ({}))) as {
      number?: number;
      marked?: boolean;
      note?: string;
    };
    const number = Number(body.number);
    if (!Number.isInteger(number) || number < 1 || number > 12) {
      return json({ error: "Capítulo inválido." }, 400);
    }
    const mark = { marked: Boolean(body.marked), note: String(body.note ?? "").slice(0, 2000) };
    if (env.DB) {
      await ensureSchema(env);
      await env.DB.prepare(
        "INSERT INTO app_book_marks (identity, chapter, marked, note, updated_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(identity, chapter) DO UPDATE SET marked = excluded.marked, note = excluded.note, updated_at = excluded.updated_at",
      )
        .bind(student.identity, number, mark.marked ? 1 : 0, mark.note, new Date().toISOString())
        .run();
    } else {
      mem.bookMarks.set(`${student.identity}:${number}`, mark);
    }
    return json({ ok: true, number, mark });
  }

  if (path === "/api/app/extra" && request.method === "GET") {
    const key = new URL(request.url).searchParams.get("key") ?? "";
    const extra = BUMPS.find((b) => b.key === key);
    if (!extra) return json({ error: "Extra inválido." }, 400);
    const entitlements = student.email ? await entitlementsByEmail(env, student.email) : [];
    const owned = ownsExtra(student, entitlements, extra.key);
    return json({
      ok: true,
      key: extra.key,
      name: extra.name,
      priceCents: extra.priceCents,
      owned,
      buyUrl: SITE_URL,
      // Arquivo dos extras ainda não subiu para o app. Não inventar
      // conteúdo: acesso liberado é marcado pelo e-mail da compra e a
      // entrega segue na área de membros enquanto o arquivo não entra.
      contentAvailable: false,
      message: owned
        ? "Extra liberado neste e-mail. O arquivo ainda não subiu para dentro do app, a entrega segue na área de membros da compra enquanto isso. Seu acesso aqui já está marcado."
        : "Este extra ainda não consta neste e-mail. Compre pelo site oficial e ele libera aqui pelo e-mail da compra.",
    });
  }

  if (path === "/api/app/state" && request.method === "GET") {
    let days: Record<string, unknown>[] = [];
    let plan: Record<string, unknown> | null = null;
    if (env.DB) {
      await ensureSchema(env);
      const rows = await env.DB.prepare("SELECT day, data FROM app_days WHERE code_hash = ? ORDER BY day")
        .bind(student.identity)
        .all<{ day: string; data: string }>();
      days = rows.results.map((r) => ({ day: r.day, ...JSON.parse(r.data) }));
      const planRow = await env.DB.prepare("SELECT data FROM app_plans WHERE code_hash = ?")
        .bind(student.identity)
        .first<{ data: string }>();
      plan = planRow ? JSON.parse(planRow.data) : null;
    } else {
      days = [...mem.days.entries()]
        .filter(([k]) => k.startsWith(`${student.identity}:`))
        .map(([k, v]) => ({ day: k.split(":")[1], ...v }));
      plan = mem.plans.get(student.identity) ?? null;
    }
    const done = days.filter((d) => d.checkin).length;
    const level = LEVELS[Math.min(LEVELS.length - 1, Math.floor(done / 7))];
    const entitlements = student.email ? await entitlementsByEmail(env, student.email) : [];
    const bookOwned = ownsPrincipal(student, entitlements);
    let chaptersImported = 0;
    if (env.DB) {
      await ensureSchema(env);
      const row = await env.DB.prepare("SELECT COUNT(*) AS n FROM app_book_chapters").first<{ n: number }>();
      chaptersImported = Number(row?.n ?? 0);
    } else {
      chaptersImported = mem.bookChapters.size;
    }
    return json({
      ok: true,
      name: student.name,
      email: student.email,
      isCreator: isCreator(student.email),
      hasPassword: student.email ? Boolean(await getPassword(env, student.email)) : false,
      day,
      frase: fraseDoDia(day),
      chapters: CHAPTERS,
      days,
      plan,
      progress: { diasFeitos: done, nivel: level },
      principal: { key: PRINCIPAL.key, name: PRINCIPAL.name, owned: bookOwned },
      book: { owned: bookOwned, chaptersImported, chaptersTotal: CHAPTERS.length },
      extras: BUMPS.map((b) => ({
        key: b.key,
        name: b.name,
        priceCents: b.priceCents,
        owned: ownsExtra(student, entitlements, b.key),
        buyUrl: SITE_URL,
      })),
      entitlements: entitlements.map((e) => ({
        key: e.product_key,
        name: e.product_name,
        orderId: e.order_id,
        status: e.status,
      })),
      storage: env.DB ? "d1" : "memory-preview",
    });
  }

  if (path === "/api/app/day" && request.method === "POST") {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    // Dia fraco é a versão mínima que conta: check-in mais uma execução
    // pequena escrita. Dia completo exige decisão, corte, execução e hora.
    const required = body.weakDay
      ? ["execution"]
      : ["decision", "focusCut", "execution", "time"];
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
        .bind(student.identity, day, JSON.stringify(data), new Date().toISOString())
        .run();
    } else {
      mem.days.set(`${student.identity}:${day}`, data);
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
        .bind(student.identity, JSON.stringify(data), new Date().toISOString())
        .run();
    } else {
      mem.plans.set(student.identity, data);
    }
    return json({ ok: true });
  }

  return json({ error: "Rota não encontrada." }, 404);
}

const APP_HTML = `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex">
<title>App Código Águia</title>
<style>
:root{--gold:#d4af37;--gold2:#ffd75e;--ink:#070707;--card:#161310;--cream:#f7ecd2;--muted:#cdbd8d}
*{box-sizing:border-box}
body{margin:0;background:var(--ink);color:var(--cream);font-family:Montserrat,system-ui,-apple-system,Segoe UI,sans-serif;background-image:radial-gradient(#2a2110 1.2px,transparent 1.2px);background-size:22px 22px}
main{max-width:620px;margin:0 auto;padding:18px 16px 122px}
.top{display:flex;align-items:center;gap:14px;margin:4px 0 16px}
.hero-bird{width:78px;height:78px;flex:0 0 auto;filter:drop-shadow(4px 4px 0 var(--gold))}
.eyebrow{margin:0;color:var(--gold2);font-weight:900;letter-spacing:.14em;text-transform:uppercase;font-size:12px}
h1{font-size:32px;line-height:1.02;margin:4px 0 6px;font-weight:950}
.sub{margin:0;color:var(--muted);font-weight:700}
h2{font-size:22px;margin:0 0 10px;font-weight:950}
h3{font-size:17px;margin:0 0 8px;font-weight:900}
p{line-height:1.5}
.card{background:var(--card);border:3px solid var(--gold);border-radius:20px;padding:18px;margin:16px 0;box-shadow:7px 7px 0 var(--gold)}
.card.flat{box-shadow:7px 7px 0 #000}
label{display:block;font-size:14px;font-weight:800;margin:14px 0 6px;color:#f0dfae}
input,textarea{width:100%;padding:14px;border-radius:14px;border:3px solid #55451c;background:#000;color:#fff;font-size:16px;font-family:inherit}
input:focus{outline:3px solid var(--gold2);outline-offset:2px;border-color:var(--gold)}
button{background:var(--gold);color:#000;border:3px solid #000;border-radius:16px;padding:15px 18px;font-weight:950;font-size:16px;box-shadow:5px 5px 0 #000;cursor:pointer;width:100%;margin-top:16px;font-family:inherit;transition:transform .08s,box-shadow .08s,background .12s}
button:hover{background:var(--gold2)}
button:active{transform:translate(3px,3px);box-shadow:2px 2px 0 #000}
button.secondary{background:#000;color:var(--gold);border-color:var(--gold);box-shadow:5px 5px 0 var(--gold)}
button.secondary:hover{background:#211a08}
button:disabled{opacity:.55;cursor:wait}
.frase{font-size:25px;font-weight:950;line-height:1.28;margin:8px 0 14px}
.kicker{margin:0;color:var(--gold2);font-size:12px;font-weight:950;letter-spacing:.14em;text-transform:uppercase}
.msg{min-height:24px;color:var(--gold2);font-weight:850}
.note{color:var(--muted);font-weight:700}
.check{display:flex;gap:12px;align-items:flex-start;background:#000;border:3px solid var(--gold);border-radius:16px;padding:14px;cursor:pointer}
.check input{width:26px;height:26px;flex:0 0 auto;accent-color:var(--gold);margin:0}
.check span{font-weight:900;line-height:1.35}
.panel{display:none}
.panel.active{display:block;animation:pop .16s ease-out}
@keyframes pop{from{opacity:.35;transform:translateY(5px)}to{opacity:1;transform:none}}
nav{position:fixed;left:0;right:0;bottom:0;z-index:20;background:#000;border-top:3px solid var(--gold);padding:10px 10px calc(10px + env(safe-area-inset-bottom));display:grid;grid-template-columns:repeat(4,1fr);gap:9px}
nav button{margin:0;min-height:64px;padding:10px 4px;background:#000;color:var(--gold);border:3px solid var(--gold);box-shadow:4px 4px 0 var(--gold);font-size:15px}
nav button:hover{background:#211a08}
nav button.active{background:var(--gold);color:#000;border-color:#000;box-shadow:4px 4px 0 #000}
nav .ico{display:block;font-size:21px;line-height:1;margin-bottom:4px}
.hidden{display:none!important}
.chapter{display:flex;gap:13px;align-items:center;background:#000;border:3px solid #55451c;border-radius:16px;padding:13px;margin:11px 0}
.num{width:42px;height:42px;flex:0 0 auto;display:grid;place-items:center;background:var(--gold);color:#000;border:3px solid #000;border-radius:50%;font-weight:950;box-shadow:3px 3px 0 #000}
.chapter p{margin:0;font-weight:850}
.evo{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-top:14px}
.bird{background:#000;border:3px solid #55451c;border-radius:18px;padding:12px 6px 9px;text-align:center;color:var(--muted);font-weight:900;font-size:13px}
.bird svg{width:64px;height:54px;display:block;margin:0 auto 6px}
.bird.current{border-color:var(--gold);color:#000;background:var(--gold);box-shadow:5px 5px 0 #000;transform:rotate(-1.5deg)}
.bar{height:20px;background:#000;border:3px solid var(--gold);border-radius:999px;overflow:hidden}
.bar i{display:block;height:100%;width:0;background:var(--gold);transition:width .3s}
.stats{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.stat{background:#000;border:3px solid var(--gold);border-radius:16px;padding:14px}
.stat b{display:block;font-size:30px;color:var(--gold2)}
.stat span{font-weight:850;color:var(--muted)}
.day{display:flex;gap:12px;align-items:flex-start;background:#000;border:3px solid #55451c;border-radius:16px;padding:13px;margin:11px 0}
.day.done{border-color:var(--gold)}
.day.now{border-color:var(--gold);box-shadow:5px 5px 0 var(--gold)}
.day p{margin:3px 0;color:var(--muted);font-weight:700}
.history p{margin:8px 0;font-weight:750}
.top-actions{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:16px 0 4px}
.top-actions button{font-size:13px;padding:12px 2px}
@media(max-width:430px){.top-actions{grid-template-columns:1fr 1fr}}
.top-actions button{margin:0;min-height:58px}
.top-actions button.active{background:var(--gold);color:#000;border-color:#000;box-shadow:5px 5px 0 #000}
.meta{color:var(--muted);font-weight:800;font-size:13px;margin:4px 0}
.post{background:#000;border:3px solid #55451c;border-radius:16px;padding:14px;margin:11px 0}
.post h3{margin-bottom:4px}
.post p{margin:6px 0;color:var(--muted);font-weight:700}
a.btn{display:block;text-align:center;text-decoration:none;background:var(--gold);color:#000;border:3px solid #000;border-radius:16px;padding:14px 18px;font-weight:950;box-shadow:5px 5px 0 #000;margin-top:12px}
a.btn.secondary{background:#000;color:var(--gold);border-color:var(--gold);box-shadow:5px 5px 0 var(--gold)}
.social{display:flex;gap:13px;align-items:center;background:#000;border:3px solid var(--gold);border-radius:16px;padding:14px;margin:11px 0;color:var(--cream);text-decoration:none;box-shadow:5px 5px 0 var(--gold)}
.social b{display:block;font-size:18px}
.social span{color:var(--muted);font-weight:800}
.social .go{margin-left:auto;color:var(--gold2);font-weight:950;font-size:22px}
#readerBody p{font-size:17px;line-height:1.75;margin:14px 0}
.chapter button{width:auto;margin:0;padding:12px 16px}
@media(max-width:430px){h1{font-size:28px}.hero-bird{width:64px;height:64px}nav button{font-size:13px}.evo{grid-template-columns:repeat(2,1fr)}}
</style></head><body><main>
<header class="top">
<svg class="hero-bird" viewBox="0 0 120 120" role="img" aria-label="Águia desenhada em adesivo"><path d="M18 72 L48 38 L34 18 L62 34 L88 14 L84 42 L106 58 L78 66 L88 96 L60 78 L34 98 L40 68 Z" fill="#d4af37" stroke="#000" stroke-width="6" stroke-linejoin="round"/><circle cx="68" cy="48" r="6" fill="#000"/><path d="M82 52 L104 60 L82 70 Z" fill="#f7ecd2" stroke="#000" stroke-width="5" stroke-linejoin="round"/><path d="M42 76 Q60 62 78 76" fill="none" stroke="#000" stroke-width="6" stroke-linecap="round"/></svg>
<div><p class="eyebrow">Fome de Águia</p><h1>App Código Águia</h1><p class="sub">Seja a águia, não o bando.</p></div>
</header>

<section id="login" class="card">
<p class="kicker">Acesso do aluno</p>
<h2>Entre com o e-mail da compra</h2>
<p>Na primeira vez, enviamos um código de confirmação para esse e-mail e você pode criar uma senha. Depois, entre com e-mail e senha. Esqueceu a senha, o código do e-mail recupera.</p>
<div id="emailStep">
<label for="email">E-mail usado na compra</label>
<input id="email" type="email" autocomplete="email" placeholder="seu@email.com">
<label for="loginPassword">Senha, se você já criou</label>
<input id="loginPassword" type="password" autocomplete="current-password" placeholder="Sua senha do app">
<button type="button" id="passwordLogin">Entrar com e-mail e senha</button>
<button type="button" id="requestCode" class="secondary">Primeira vez ou esqueci a senha. Receber código no e-mail</button>
<p class="note" style="margin-top:18px">Ainda não comprou? Garanta seu acesso e entre aqui com o e-mail da compra.</p>
<a class="btn" href="https://ocodigoaguia.com.br" target="_blank" rel="noopener noreferrer">Comprar O Código Águia, R$29,90</a>
</div>
<div id="passwordStep" class="hidden">
<h3>Crie sua senha do app</h3>
<p>Com ela, você entra depois com e-mail e senha, sem esperar código. Mínimo de 8 caracteres.</p>
<label for="newPassword">Nova senha</label>
<input id="newPassword" type="password" autocomplete="new-password" placeholder="Mínimo de 8 caracteres">
<label for="newPassword2">Repita a senha</label>
<input id="newPassword2" type="password" autocomplete="new-password" placeholder="Repita para confirmar">
<button type="button" id="createPassword">Criar senha e entrar</button>
<button type="button" id="skipPassword" class="secondary">Agora não, entrar só com o código</button>
</div>
<div id="codeStep" class="hidden">
<label for="confirmCode">Código de confirmação, 6 dígitos</label>
<input id="confirmCode" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="000000">
<button type="button" id="verifyCode">Confirmar e entrar</button>
<button type="button" id="resendCode" class="secondary">Não chegou? Reenviar código</button>
<button type="button" id="backEmail" class="secondary">Usar outro e-mail</button>
</div>
<p class="msg" id="loginMsg"></p>
</section>

<section id="app" class="hidden">
<div class="top-actions" aria-label="Blog, Publicados, Redes sociais e Conta">
<button type="button" class="secondary" data-top="blog">Blog</button>
<button type="button" class="secondary" data-top="publicados">Publicados</button>
<button type="button" class="secondary" data-top="redes">Redes sociais</button>
<button type="button" class="secondary" data-top="conta">Conta</button>
<button type="button" class="secondary hidden" id="creatorTabBtn" data-top="criador">Criador</button>
</div>
<div class="panel" id="panel-blog" role="tabpanel">
<div class="card"><p class="kicker">Blog</p><h2>Artigos do blog</h2>
<p class="note">Artigos recentes do blog, pelo feed oficial. O resumo fica aqui, o artigo completo abre no site.</p>
<label for="blogSearch">Buscar no blog</label>
<input id="blogSearch" type="search" placeholder="Buscar por título, categoria ou resumo">
<p class="msg" id="blogMsg">Carregando artigos...</p>
<div id="blogPosts"></div></div>
</div>

<div class="panel" id="panel-publicados" role="tabpanel">
<div class="card"><p class="kicker">Publicados</p><h2>O que está no ar</h2>
<p class="note">O que está publicado no Instagram, TikTok e YouTube, só link conferido, sem inventar publicação.</p>
<p class="meta" id="publishedUpdated"></p>
<div id="publishedItems"></div></div>
</div>

<div class="panel" id="panel-redes" role="tabpanel">
<div class="card"><p class="kicker">Fome de Águia</p><h2>Redes sociais</h2>
<p>Segue a águia onde ela voa todo dia. Seja a águia, não o bando.</p>
<div id="socialLinks"></div></div>
<div class="card flat"><p class="kicker">Redes sociais</p><h2>Último post de cada rede</h2>
<p class="note">Sempre o último post conferido do Instagram, TikTok e YouTube. Sem fonte confirmada, aparece indisponível, nunca post inventado.</p>
<p class="meta" id="latestUpdated"></p>
<div id="latestPosts"></div></div>
</div>

<div class="panel active" id="panel-hoje" role="tabpanel">
<div class="card flat hidden" id="notifyBanner"><p class="kicker">Lembrete de hoje</p><p class="frase" style="font-size:20px" id="notifyBannerText"></p><button type="button" id="notifyDismiss" class="secondary">Entendi, fechar</button></div>
<div class="card"><p class="kicker">Frase do dia, seu check-in</p><p class="frase" id="frase"></p>
<label class="check"><input type="checkbox" id="checkin"><span>Eu sou águia. Fiz o check-in de hoje.</span></label></div>
<div class="card"><p class="kicker">Hoje</p><h2>Plano do dia</h2>
<p class="note">Você pode navegar nas outras abas e voltar para completar. Plano vazio não salva, mas nunca trava o app.</p>
<label for="decision">Decisão do dia</label><input id="decision" placeholder="A decisão que manda no dia">
<label for="focusCut">Corte de foco</label><input id="focusCut" placeholder="O que sai do caminho hoje">
<label for="execution">Execução</label><input id="execution" placeholder="A ação concreta de hoje">
<label for="time">Hora</label><input id="time" type="time">
<label class="check" style="margin-top:14px"><input type="checkbox" id="weakDay"><span>Dia fraco. Versão mínima que conta.</span></label>
<button type="button" id="saveDay">Salvar o dia</button><p class="msg" id="dayMsg"></p></div>
<div class="card flat"><p class="kicker">Gatilho pessoal</p><h2>Plano se, então</h2>
<label for="gatilho">Gatilho da vida real</label><input id="gatilho" placeholder="café, banho, chegar do trabalho">
<label for="se">Se</label><input id="se" placeholder="Se acontecer isso">
<label for="entao">Então eu</label><input id="entao" placeholder="Então eu faço isso">
<button type="button" id="savePlan" class="secondary">Salvar plano</button><p class="msg" id="planMsg"></p></div>
</div>

<div class="panel" id="panel-desafio" role="tabpanel">
<div class="card"><p class="kicker">Desafio</p><h2>7 dias de execução</h2>
<p>Um dia por vez, sem apagar histórico. Seu avanço vem dos dias feitos no check-in e no plano.</p>
<div class="bar" aria-hidden="true"><i id="challengeBar"></i></div>
<p class="msg" id="challengeMsg"></p>
<div id="challengeDays"></div>
<button type="button" id="goToday">Ir para Hoje e completar</button></div>
</div>

<div class="panel" id="panel-livro" role="tabpanel">
<div class="card"><p class="kicker">Livro</p><h2>O Código Águia, 12 capítulos</h2>
<p>Leia o livro completo aqui dentro, capítulo a capítulo, só com seu acesso de aluno. Marque o capítulo e deixe sua anotação.</p>
<p class="msg" id="bookStatus"></p>
<div id="chapters"></div></div>
<div class="card flat hidden" id="reader">
<p class="kicker" id="readerKicker">Capítulo</p><h2 id="readerTitle"></h2>
<div id="readerBody"></div>
<label class="check" style="margin-top:16px"><input type="checkbox" id="readerMarked"><span>Marcar capítulo como lido</span></label>
<label for="readerNote">Minha anotação</label>
<textarea id="readerNote" rows="4" placeholder="O que esse capítulo mexeu em você"></textarea>
<button type="button" id="saveMark">Salvar marcação e anotação</button>
<button type="button" id="closeReader" class="secondary">Voltar para os capítulos</button>
<p class="msg" id="readerMsg"></p></div>
<div class="card flat"><p class="kicker">Extras da compra</p><h2>Seus extras</h2>
<p>Quem comprou um extra entra pelo mesmo e-mail e acessa o que comprou aqui, marcado pelo e-mail da compra. Toque no extra liberado para abrir. Extra que ainda não é seu, toque para comprar pelo site oficial.</p>
<div id="extras"></div>
<div class="hidden" id="extraReader" style="margin-top:14px">
<h3 id="extraTitle"></h3>
<p class="note" id="extraBody"></p>
<button type="button" id="closeExtra" class="secondary">Voltar para os extras</button>
</div></div>
</div>

<div class="panel" id="panel-progresso" role="tabpanel">
<div class="card"><p class="kicker">Progresso</p><h2>Sua evolução</h2>
<div class="stats"><div class="stat"><b id="doneCount">0</b><span>dias feitos</span></div>
<div class="stat"><b id="levelName" style="font-size:23px">Pombo</b><span>nível atual</span></div></div>
<div class="evo" id="evolution"></div>
<p class="note">De Pombo até Águia-real. Nome real, desenho nosso, sem foto real.</p></div>
<div class="card flat history"><h2>Histórico</h2><div id="history"><p>Nenhum dia salvo ainda. Comece pela aba Hoje quando quiser.</p></div></div>
</div>

<div class="panel" id="panel-conta" role="tabpanel">
<div class="card flat"><p class="kicker">Conta</p><h2>Senha do app</h2>
<p id="passwordStatus" class="note">Entre depois com e-mail e senha. Esqueceu, o código enviado para o e-mail da compra recupera e permite trocar.</p>
<label for="currentPassword">Senha atual, só para trocar já logado com senha</label>
<input id="currentPassword" type="password" autocomplete="current-password" placeholder="Senha atual">
<label for="changePassword">Nova senha</label>
<input id="changePassword" type="password" autocomplete="new-password" placeholder="Mínimo de 8 caracteres">
<label for="changePassword2">Repita a nova senha</label>
<input id="changePassword2" type="password" autocomplete="new-password" placeholder="Repita para confirmar">
<button type="button" id="savePassword" class="secondary">Salvar senha</button><p class="msg" id="passwordMsg"></p></div>

<div class="card flat"><p class="kicker">Conta</p><h2>Notificações</h2>
<p class="note">Ative manualmente só o que quiser. Aviso com o app fechado depende do app nas lojas, fase seguinte. Aqui o lembrete aparece no app, avisa no aparelho com sua permissão e pode ir para o calendário do celular.</p>
<label class="check" style="margin-top:14px"><input type="checkbox" id="notifyFrase"><span>Frase do dia</span></label>
<label for="notifyFraseTime">Hora da frase</label><input id="notifyFraseTime" type="time" value="06:00">
<label class="check" style="margin-top:14px"><input type="checkbox" id="notifyPlano"><span>Plano do dia</span></label>
<label for="notifyPlanoTime">Hora do plano</label><input id="notifyPlanoTime" type="time" value="07:00">
<label class="check" style="margin-top:14px"><input type="checkbox" id="notifyArtigo"><span>Artigo do dia</span></label>
<label for="notifyArtigoTime">Hora do artigo</label><input id="notifyArtigoTime" type="time" value="20:00">
<button type="button" id="saveNotify">Salvar notificações</button>
<button type="button" id="downloadCalendar" class="secondary">Baixar lembretes para o calendário</button>
<p class="msg" id="notifyMsg"></p></div>
<div class="card flat"><h2>Sair</h2><button type="button" id="logout" class="secondary">Sair da conta</button></div>
</div>

<div class="panel" id="panel-criador" role="tabpanel">
<div class="card"><p class="kicker">Só o criador</p><h2>Importar os capítulos do livro</h2>
<p class="note">Tela só sua. Escolha o arquivo privado codigo-aguia-capitulos.json com os 12 capítulos. O texto vai direto para o armazenamento privado do app, sem aparecer nesta tela e sem passar por endereço público. Aluno comum não vê esta tela nem consegue importar.</p>
<p class="msg" id="creatorBookStatus"></p>
<label for="bookFile">Arquivo codigo-aguia-capitulos.json</label>
<input id="bookFile" type="file" accept=".json,application/json">
<button type="button" id="importBook">Importar os 12 capítulos</button>
<p class="msg" id="importBookMsg"></p></div>
</div>
</section></main>

<nav id="tabs" class="hidden" aria-label="Abas do app">
<button type="button" data-tab="hoje" class="active" aria-selected="true"><span class="ico">◆</span>Hoje</button>
<button type="button" data-tab="desafio" aria-selected="false"><span class="ico">▲</span>Desafio</button>
<button type="button" data-tab="livro" aria-selected="false"><span class="ico">▰</span>Livro</button>
<button type="button" data-tab="progresso" aria-selected="false"><span class="ico">●</span>Progresso</button>
</nav>
<script>
const $=id=>document.getElementById(id);
const session=()=>localStorage.getItem("aguiaSession")||"";
const LEVELS=["Pombo","Pardal","Gavião","Falcão-peregrino","Águia-careca","Águia-real"];
const CHALLENGE=[
["Decisão","Escolha a decisão do dia e corte uma fuga."],
["Foco","Uma prioridade. Celular longe na execução."],
["Execução","Hora marcada e ação feita, mesmo feia."],
["Constância","Repita o básico sem negociar com o humor."],
["Silêncio","Trabalhe sem anunciar. Resultado fala."],
["Revisão","Olhe o que travou e ajuste o plano se, então."],
["Voo","Feche a semana com check-in e próxima decisão."]];
let currentTab="hoje";
let isCreatorUser=false;
function showTab(name){
  if(name==="criador"&&!isCreatorUser)name="hoje";
  if(!document.getElementById("panel-"+name))name="hoje";
  currentTab=name;
  document.querySelectorAll(".panel").forEach(p=>p.classList.toggle("active",p.id==="panel-"+name));
  document.querySelectorAll("#tabs button").forEach(b=>{
    const on=b.dataset.tab===name;
    b.classList.toggle("active",on);
    b.setAttribute("aria-selected",on?"true":"false");
  });
  document.querySelectorAll("[data-top]").forEach(b=>b.classList.toggle("active",b.dataset.top===name));
  if(name==="blog"||name==="publicados"||name==="redes")loadContent();
  try{history.replaceState(null,"","#"+name)}catch(e){}
  window.scrollTo({top:0,behavior:"smooth"});
}
document.querySelectorAll("#tabs button").forEach(b=>b.addEventListener("click",()=>showTab(b.dataset.tab)));
document.querySelectorAll("[data-top]").forEach(b=>b.addEventListener("click",()=>showTab(b.dataset.top)));
$("goToday").addEventListener("click",()=>showTab("hoje"));
function birdSvg(i){
  const body=["#9a9a9a","#b08968","#7f5539","#4361ee","#f7ecd2","#d4af37"][i];
  const wing=["#6c757d","#7f5539","#5c3d2e","#22223b","#3a2c14","#8a6d1f"][i];
  return '<svg viewBox="0 0 100 80" role="img" aria-label="'+LEVELS[i]+' desenhado em adesivo"><path d="M18 52 Q34 18 58 24 L82 12 L74 32 Q92 42 78 58 Q54 76 30 64 Z" fill="'+body+'" stroke="#000" stroke-width="5" stroke-linejoin="round"/><path d="M34 52 Q50 34 68 44 Q54 62 36 60 Z" fill="'+wing+'" stroke="#000" stroke-width="4" stroke-linejoin="round"/><circle cx="66" cy="34" r="4" fill="#000"/><path d="M78 36 L94 42 L78 50 Z" fill="#ffd75e" stroke="#000" stroke-width="4" stroke-linejoin="round"/></svg>';
}
function renderEvolution(level){
  $("evolution").innerHTML=LEVELS.map((name,i)=>'<div class="bird'+(name===level?" current":"")+'">'+birdSvg(i)+name+"</div>").join("");
}
function renderChallenge(done){
  const current=Math.min(7,done+1);
  $("challengeBar").style.width=Math.min(100,Math.round(done/7*100))+"%";
  $("challengeMsg").textContent=done>=7?"Desafio de 7 dias concluído. Novo ciclo, mesma fome.":"Você está no dia "+current+" de 7.";
  $("challengeDays").innerHTML=CHALLENGE.map((d,i)=>{
    const n=i+1,cls=n<=done?"day done":(n===current?"day now":"day");
    const tag=n<=done?"Feito":(n===current?"Agora":"Aguardando");
    return '<div class="'+cls+'"><div class="num">'+n+'</div><div><h3>'+d[0]+" · "+tag+"</h3><p>"+d[1]+"</p></div></div>";
  }).join("");
}
async function api(path,opts={}){let r;try{r=await fetch(path,{...opts,headers:{"content-type":"application/json","x-student-session":session(),...(opts.headers||{})}})}catch(e){throw new Error("Sem conexão com o app agora. Confira a internet e tente de novo.")}const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||"Erro no app. Tente de novo em instantes.");return d}
let currentChapter=null;
async function openChapter(number){
  currentChapter=number;
  try{
    const d=await api("/api/app/book/chapter?number="+number);
    $("readerKicker").textContent="Capítulo "+number+" de 12";
    $("readerTitle").textContent=d.title;
    $("readerBody").innerHTML="";
    String(d.body).split(/\\n\\s*\\n/).filter(Boolean).forEach(par=>{
      const el=document.createElement("p");el.textContent=par.trim();$("readerBody").appendChild(el);
    });
    $("readerMarked").checked=!!d.mark?.marked;
    $("readerNote").value=d.mark?.note||"";
    $("readerMsg").textContent="";
    $("reader").classList.remove("hidden");
    $("reader").scrollIntoView({behavior:"smooth"});
  }catch(e){
    $("readerKicker").textContent="Capítulo "+number+" de 12";
    $("readerTitle").textContent="Leitura do capítulo";
    $("readerBody").innerHTML="";
    $("readerMsg").textContent=e.message;
    $("reader").classList.remove("hidden");
    $("reader").scrollIntoView({behavior:"smooth"});
  }
}
$("saveMark").onclick=async()=>{
  if(!currentChapter)return;
  try{
    await api("/api/app/book/mark",{method:"POST",body:JSON.stringify({number:currentChapter,marked:$("readerMarked").checked,note:$("readerNote").value})});
    $("readerMsg").textContent="Marcação e anotação salvas.";
  }catch(e){$("readerMsg").textContent=e.message}
};
$("closeReader").onclick=()=>{$("reader").classList.add("hidden");window.scrollTo({top:0,behavior:"smooth"})};
async function openExtra(key){
  try{
    const d=await api("/api/app/extra?key="+encodeURIComponent(key));
    $("extraTitle").textContent=d.name;
    $("extraBody").textContent=d.message;
    $("extraReader").classList.remove("hidden");
    $("extraReader").scrollIntoView({behavior:"smooth"});
  }catch(e){
    $("extraTitle").textContent="Seus extras";
    $("extraBody").textContent=e.message;
    $("extraReader").classList.remove("hidden");
  }
}
$("closeExtra").onclick=()=>{$("extraReader").classList.add("hidden")};
let contentData=null,contentLoading=false;
function fmtDate(value){
  if(!value)return "data não confirmada";
  const d=new Date(value.length===10?value+"T12:00:00":value);
  return Number.isNaN(d.getTime())?"data não confirmada":d.toLocaleDateString("pt-BR");
}
function renderBlog(){
  const q=($("blogSearch").value||"").toLowerCase().trim();
  const posts=(contentData?.blog?.posts||[]).filter(p=>!q||(p.title+" "+p.category+" "+p.summary).toLowerCase().includes(q));
  $("blogMsg").textContent=contentData?.blog?.error?contentData.blog.error+" Fonte: "+contentData.blog.source:(posts.length?posts.length+" artigos recentes. "+contentData.blog.note:"Nenhum artigo encontrado nessa busca.");
  $("blogPosts").innerHTML=posts.map(()=>'<article class="post"><p class="meta"></p><h3></h3><p class="summary"></p><a class="btn secondary" target="_blank" rel="noopener noreferrer">Ler artigo completo no site</a></article>').join("");
  [...$("blogPosts").children].forEach((el,i)=>{
    const p=posts[i];
    el.querySelector(".meta").textContent=fmtDate(p.publishedAt)+(p.category?" · "+p.category:"");
    el.querySelector("h3").textContent=p.title;
    el.querySelector(".summary").textContent=p.summary;
    el.querySelector("a").href=p.url;
  });
}
function renderPublished(){
  const items=contentData?.published?.items||[];
  $("publishedUpdated").textContent=contentData?.published?.updatedAt?"Última atualização conferida em "+fmtDate(contentData.published.updatedAt)+".":"";
  $("publishedItems").innerHTML=items.length?items.map(()=>'<article class="post"><p class="meta"></p><h3></h3><a class="btn secondary" target="_blank" rel="noopener noreferrer">Abrir publicação</a></article>').join(""):'<p class="note">Nenhuma publicação conferida ainda.</p>';
  [...$("publishedItems").children].forEach((el,i)=>{
    if(!items[i])return;
    el.querySelector(".meta").textContent=items[i].platform+" · "+fmtDate(items[i].publishedAt);
    el.querySelector("h3").textContent=items[i].title;
    el.querySelector("a").href=items[i].url;
  });
}
function renderLatest(){
  const latest=contentData?.latestByPlatform||[];
  $("latestUpdated").textContent=contentData?.published?.updatedAt?"Última atualização conferida em "+fmtDate(contentData.published.updatedAt)+".":"";
  $("latestPosts").innerHTML=latest.map(()=>'<article class="post"><p class="meta"></p><h3></h3><p class="note latest-note"></p><a class="btn secondary hidden" target="_blank" rel="noopener noreferrer">Abrir último post</a></article>').join("");
  [...$("latestPosts").children].forEach((el,i)=>{
    const entry=latest[i];
    el.querySelector(".meta").textContent=entry.platform+" · @fomedeaguia";
    if(entry.post){
      el.querySelector("h3").textContent=entry.post.title;
      el.querySelector(".latest-note").textContent="Publicado em "+fmtDate(entry.post.publishedAt)+". Conferido em "+fmtDate(entry.post.checkedAt)+".";
      const a=el.querySelector("a");a.href=entry.post.url;a.classList.remove("hidden");
    }else{
      el.querySelector("h3").textContent="Indisponível agora";
      el.querySelector(".latest-note").textContent="A fonte não retornou o último post conferido desta rede.";
    }
  });
}
function renderSocials(){
  const socials=contentData?.socials||[];
  $("socialLinks").innerHTML=socials.map(()=>'<a class="social" target="_blank" rel="noopener noreferrer"><div><b></b><span></span></div><span class="go">›</span></a>').join("");
  [...$("socialLinks").children].forEach((el,i)=>{
    el.href=socials[i].url;
    el.querySelector("b").textContent=socials[i].platform;
    el.querySelector("span").textContent=socials[i].handle;
  });
}
async function loadContent(){
  if(contentData||contentLoading)return;
  contentLoading=true;
  try{
    contentData=await api("/api/app/content");
    renderBlog();renderPublished();renderSocials();renderLatest();
  }catch(e){
    $("blogMsg").textContent=e.message;
  }finally{contentLoading=false}
}
$("blogSearch").addEventListener("input",renderBlog);
const NOTIFY_KEY="aguiaNotify";
function notifyPrefs(){try{return JSON.parse(localStorage.getItem(NOTIFY_KEY)||"{}")}catch(e){return{}}}
function applyNotifyPrefs(){
  const p=notifyPrefs();
  $("notifyFrase").checked=!!p.frase;$("notifyFraseTime").value=p.fraseTime||"06:00";
  $("notifyPlano").checked=!!p.plano;$("notifyPlanoTime").value=p.planoTime||"07:00";
  $("notifyArtigo").checked=!!p.artigo;$("notifyArtigoTime").value=p.artigoTime||"20:00";
  showNotifyBanner();
}
function notifyItems(p){
  return [
    p.frase&&{key:"frase",time:p.fraseTime||"06:00",title:"Frase do dia",text:"Faça o check-in da frase do dia. Eu sou águia."},
    p.plano&&{key:"plano",time:p.planoTime||"07:00",title:"Plano do dia",text:"Decisão, corte de foco e execução com hora. Sem plano vazio."},
    p.artigo&&{key:"artigo",time:p.artigoTime||"20:00",title:"Artigo do dia",text:"Tem artigo novo no blog para ler na aba Blog."},
  ].filter(Boolean);
}
function showNotifyBanner(){
  const p=notifyPrefs(),now=new Date(),today=now.toISOString().slice(0,10);
  const due=notifyItems(p).find(i=>{
    const [h,m]=i.time.split(":").map(Number);
    const at=new Date(now);at.setHours(h,m,0,0);
    return now>=at&&localStorage.getItem("aguiaNotifySeen:"+i.key)!==today;
  });
  if(!due){$("notifyBanner").classList.add("hidden");return}
  $("notifyBannerText").textContent=due.title+": "+due.text;
  $("notifyBanner").classList.remove("hidden");
  $("notifyDismiss").onclick=()=>{localStorage.setItem("aguiaNotifySeen:"+due.key,today);$("notifyBanner").classList.add("hidden")};
  if("Notification" in window&&Notification.permission==="granted"&&localStorage.getItem("aguiaNotifySent:"+due.key)!==today){
    try{new Notification("App Código Águia",{body:due.text});localStorage.setItem("aguiaNotifySent:"+due.key,today)}catch(e){}
  }
}
$("saveNotify").onclick=async()=>{
  const p={frase:$("notifyFrase").checked,fraseTime:$("notifyFraseTime").value||"06:00",plano:$("notifyPlano").checked,planoTime:$("notifyPlanoTime").value||"07:00",artigo:$("notifyArtigo").checked,artigoTime:$("notifyArtigoTime").value||"20:00"};
  localStorage.setItem(NOTIFY_KEY,JSON.stringify(p));
  if((p.frase||p.plano||p.artigo)&&"Notification" in window&&Notification.permission==="default"){
    try{await Notification.requestPermission()}catch(e){}
  }
  $("notifyMsg").textContent="Notificações salvas neste aparelho.";
  showNotifyBanner();
};
$("downloadCalendar").onclick=()=>{
  const items=notifyItems(notifyPrefs());
  if(!items.length){$("notifyMsg").textContent="Ative pelo menos um lembrete e salve antes de baixar.";return}
  const tomorrow=new Date(Date.now()+86400000).toISOString().slice(0,10).replace(/-/g,"");
  const stamp=new Date().toISOString().replace(/[-:]/g,"").split(".")[0]+"Z";
  const events=items.map(i=>{
    const [h,m]=i.time.split(":");
    return ["BEGIN:VEVENT","UID:aguia-"+i.key+"@ocodigoaguia.com.br","DTSTAMP:"+stamp,"DTSTART;TZID=America/Belem:"+tomorrow+h+m+"00","RRULE:FREQ=DAILY","SUMMARY:App Código Águia, "+i.title,"DESCRIPTION:"+i.text,"END:VEVENT"].join("\\r\\n");
  }).join("\\r\\n");
  const blob=new Blob([["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Fome de Águia//App Código Águia//PT-BR",events,"END:VCALENDAR"].join("\\r\\n")],{type:"text/calendar"});
  const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="lembretes-codigo-aguia.ics";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000);
};
async function load(){
  const s=await api("/api/app/state");
  isCreatorUser=!!s.isCreator;
  $("creatorTabBtn").classList.toggle("hidden",!isCreatorUser);
  $("creatorBookStatus").textContent=isCreatorUser?"Capítulos no app agora: "+(s.book?s.book.chaptersImported:0)+" de 12.":"";
  $("login").classList.add("hidden");$("app").classList.remove("hidden");$("tabs").classList.remove("hidden");
  $("frase").textContent=s.frase;
  $("passwordStatus").textContent=s.hasPassword?"Senha criada. Você já pode entrar com e-mail e senha. Para trocar, informe a atual ou entre com o código do e-mail.":"Você ainda não criou senha. Crie aqui para entrar depois com e-mail e senha.";
  $("doneCount").textContent=s.progress.diasFeitos;
  $("levelName").textContent=s.progress.nivel;
  renderEvolution(s.progress.nivel);
  renderChallenge(s.progress.diasFeitos);
  $("chapters").innerHTML=s.chapters.map((c,i)=>'<div class="chapter"><div class="num">'+(i+1)+'</div><p style="flex:1"></p><button type="button" data-chapter="'+(i+1)+'">Ler</button></div>').join("");
  [...$("chapters").querySelectorAll("p")].forEach((el,i)=>el.textContent=s.chapters[i]);
  [...$("chapters").querySelectorAll("[data-chapter]")].forEach(b=>b.addEventListener("click",()=>openChapter(Number(b.dataset.chapter))));
  const preco=c=>"R$"+(c/100).toFixed(2).replace(".",",");
  const bookOwned=!!(s.book?s.book.owned:s.principal&&s.principal.owned);
  const imported=s.book?s.book.chaptersImported:0;
  $("bookStatus").textContent=bookOwned?(imported>=12?"Seu acesso ao livro está liberado. Toque em Ler no capítulo.":"Seu acesso ao livro está liberado. Os capítulos ainda estão sendo liberados aqui dentro do app, "+imported+" de 12 prontos. Toque em Ler para conferir."):"Seu acesso neste e-mail é aos extras. Os capítulos são para quem comprou O Código Águia.";
  $("extras").innerHTML=(s.extras||[]).map(b=>'<div class="chapter" data-extra-card="'+b.key+'" style="cursor:pointer"><div class="num">'+(b.owned?"✓":"○")+'</div><div style="flex:1"><p></p><p class="note">'+(b.owned?"Liberado no seu acesso pelo e-mail da compra. Toque para abrir.":"Não consta neste e-mail. Toque para comprar pelo site oficial, libera aqui pelo e-mail da compra.")+"</p>"+(b.owned?'<button type="button" data-extra="'+b.key+'">Abrir extra</button>':'<a class="btn" href="'+(b.buyUrl||"https://ocodigoaguia.com.br")+'" target="_blank" rel="noopener noreferrer">Comprar este extra, '+preco(b.priceCents)+"</a>")+"</div></div>").join("");
  [...$("extras").querySelectorAll(".chapter p:first-child")].forEach((el,i)=>el.textContent=s.extras[i].name);
  [...$("extras").querySelectorAll("[data-extra]")].forEach(b=>b.addEventListener("click",e=>{e.stopPropagation();openExtra(b.dataset.extra)}));
  [...$("extras").querySelectorAll("[data-extra-card]")].forEach(card=>card.addEventListener("click",()=>{
    const extra=(s.extras||[]).find(b=>b.key===card.dataset.extraCard);
    if(extra&&extra.owned)openExtra(extra.key);
    else window.open(extra&&extra.buyUrl?extra.buyUrl:"https://ocodigoaguia.com.br","_blank","noopener");
  }));
  const days=[...(s.days||[])].sort((a,b)=>String(b.day).localeCompare(String(a.day)));
  $("history").innerHTML=days.length?days.map(d=>"<p><b>"+d.day+"</b> · "+(d.checkin?"check-in feito":"sem check-in")+(d.weakDay?" · dia fraco":"")+"</p>").join(""):"<p>Nenhum dia salvo ainda. Comece pela aba Hoje quando quiser.</p>";
  const today=s.days.find(d=>d.day===s.day);
  if(today){$("checkin").checked=!!today.checkin;$("decision").value=today.decision||"";$("focusCut").value=today.focusCut||"";$("execution").value=today.execution||"";$("time").value=today.time||"";$("weakDay").checked=!!today.weakDay}
  if(s.plan){$("se").value=s.plan.se||"";$("entao").value=s.plan.entao||"";$("gatilho").value=s.plan.gatilho||""}
  applyNotifyPrefs();
  const fromHash=(location.hash||"").replace("#","");
  showTab(document.getElementById("panel-"+fromHash)?fromHash:currentTab);
}
function busy(id,on,label){const b=$(id);if(!b)return;b.disabled=!!on;if(label)b.textContent=label}
async function requestLoginCode(){
  const email=$("email").value.trim();
  if(!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email)){$("loginMsg").textContent="Informe um e-mail válido, o mesmo usado na compra.";$("email").focus();return}
  busy("requestCode",true,"Enviando código...");busy("resendCode",true,"Enviando código...");
  $("loginMsg").textContent="Enviando código para "+email+"...";
  try{
    const d=await api("/api/app/email/request",{method:"POST",body:JSON.stringify({email})});
    $("emailStep").classList.add("hidden");$("passwordStep").classList.add("hidden");$("codeStep").classList.remove("hidden");
    let m=d.message;
    if(d.debugCode)m+=" Código de teste: "+d.debugCode;
    else if(d.delivery==="cooldown")m="Código já enviado para "+email+". Confira a caixa de entrada e o spam, de app@ocodigoaguia.com.br. Para pedir outro, espere "+(d.retryAfterSeconds||60)+" segundos.";
    else if(d.delivery==="sent")m="Código enviado para "+email+", de app@ocodigoaguia.com.br. Vale por 10 minutos. Confira a caixa de entrada e o spam.";
    $("loginMsg").textContent=m;$("confirmCode").focus();
  }catch(e){$("loginMsg").textContent=e.message}
  finally{busy("requestCode",false,"Primeira vez ou esqueci a senha. Receber código no e-mail");busy("resendCode",false,"Não chegou? Reenviar código")}
}
$("passwordLogin").onclick=async()=>{busy("passwordLogin",true,"Entrando...");try{const d=await api("/api/app/password/login",{method:"POST",body:JSON.stringify({email:$("email").value.trim(),password:$("loginPassword").value})});localStorage.setItem("aguiaSession",d.session);await load()}catch(e){$("loginMsg").textContent=e.message}finally{busy("passwordLogin",false,"Entrar com e-mail e senha")}};
$("requestCode").onclick=requestLoginCode;
$("resendCode").onclick=requestLoginCode;
$("verifyCode").onclick=async()=>{busy("verifyCode",true,"Confirmando...");try{const d=await api("/api/app/email/verify",{method:"POST",body:JSON.stringify({email:$("email").value.trim(),code:$("confirmCode").value.trim()})});localStorage.setItem("aguiaSession",d.session);if(d.needsPasswordSetup){$("codeStep").classList.add("hidden");$("passwordStep").classList.remove("hidden");$("loginMsg").textContent="Código confirmado. Crie sua senha ou entre agora sem senha.";$("newPassword").focus();return}await load()}catch(e){$("loginMsg").textContent=e.message}finally{busy("verifyCode",false,"Confirmar e entrar")}};
function enterOn(id,fn){$(id).addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();fn()}})}
enterOn("email",()=>{if($("loginPassword").value)$("passwordLogin").click();else requestLoginCode()});
enterOn("loginPassword",()=>$("passwordLogin").click());
enterOn("confirmCode",()=>$("verifyCode").click());
enterOn("newPassword2",()=>$("createPassword").click());
$("createPassword").onclick=async()=>{if($("newPassword").value.length<8){$("loginMsg").textContent="Crie uma senha com pelo menos 8 caracteres.";return}if($("newPassword").value!==$("newPassword2").value){$("loginMsg").textContent="As senhas não conferem. Repita igual nos dois campos.";return}try{await api("/api/app/password/set",{method:"POST",body:JSON.stringify({password:$("newPassword").value})});$("newPassword").value="";$("newPassword2").value="";await load()}catch(e){$("loginMsg").textContent=e.message}};
$("skipPassword").onclick=async()=>{try{await load()}catch(e){$("loginMsg").textContent=e.message}};
$("savePassword").onclick=async()=>{if($("changePassword").value.length<8){$("passwordMsg").textContent="Crie uma senha com pelo menos 8 caracteres.";return}if($("changePassword").value!==$("changePassword2").value){$("passwordMsg").textContent="As senhas não conferem. Repita igual nos dois campos.";return}try{await api("/api/app/password/set",{method:"POST",body:JSON.stringify({password:$("changePassword").value,currentPassword:$("currentPassword").value})});$("currentPassword").value="";$("changePassword").value="";$("changePassword2").value="";$("passwordMsg").textContent="Senha salva. Na próxima, entre com e-mail e senha.";await load();showTab("conta")}catch(e){$("passwordMsg").textContent=e.message}};
$("backEmail").onclick=()=>{$("codeStep").classList.add("hidden");$("emailStep").classList.remove("hidden");$("loginMsg").textContent=""};
$("saveDay").onclick=async()=>{
  const missing=[];
  if(!$("checkin").checked)missing.push("check-in da frase do dia");
  if(!$("weakDay").checked){
    if(!$("decision").value.trim())missing.push("decisão do dia");
    if(!$("focusCut").value.trim())missing.push("corte de foco");
    if(!$("time").value)missing.push("hora");
  }
  if(!$("execution").value.trim())missing.push("execução");
  if(missing.length){$("dayMsg").textContent="Falta preencher: "+missing.join(", ")+". Você pode navegar nas outras abas e voltar.";return}
  try{await api("/api/app/day",{method:"POST",body:JSON.stringify({checkin:$("checkin").checked,decision:$("decision").value,focusCut:$("focusCut").value,execution:$("execution").value,time:$("time").value,weakDay:$("weakDay").checked})});$("dayMsg").textContent="Dia salvo. Eu sou águia.";await load();showTab("hoje")}catch(e){$("dayMsg").textContent=e.message}};
$("savePlan").onclick=async()=>{try{await api("/api/app/plan",{method:"POST",body:JSON.stringify({se:$("se").value,entao:$("entao").value,gatilho:$("gatilho").value})});$("planMsg").textContent="Plano salvo."}catch(e){$("planMsg").textContent=e.message}};
$("importBook").onclick=async()=>{
  const msg=$("importBookMsg");
  if(!isCreatorUser){msg.textContent="Esta tela é só do criador.";return}
  const file=$("bookFile").files&&$("bookFile").files[0];
  if(!file){msg.textContent="Escolha o arquivo codigo-aguia-capitulos.json antes de importar.";$("bookFile").focus();return}
  if(file.name!=="codigo-aguia-capitulos.json"){msg.textContent="Arquivo errado. Escolha o codigo-aguia-capitulos.json, com esse nome.";return}
  busy("importBook",true,"Importando...");
  msg.textContent="Lendo o arquivo e importando os capítulos...";
  try{
    const data=JSON.parse(await file.text());
    const chapters=Array.isArray(data.chapters)?data.chapters:[];
    if(chapters.length!==12)throw new Error("Esperava 12 capítulos no arquivo, vieram "+chapters.length+". Nada importado.");
    const d=await api("/api/app/admin/book",{method:"POST",body:JSON.stringify({chapters})});
    if(d.saved!==12)throw new Error("Importação incompleta: "+d.saved+" de 12 capítulos salvos, "+(d.skipped||0)+" recusados. Confira o arquivo e tente de novo.");
    $("bookFile").value="";
    await load();showTab("criador");
    msg.textContent="Pronto: 12 de 12 capítulos importados. Agora o aluno lê o livro aqui dentro do app.";
  }catch(e){
    msg.textContent=e instanceof SyntaxError?"Esse arquivo não é um JSON válido. Escolha o codigo-aguia-capitulos.json original.":e.message;
  }finally{busy("importBook",false,"Importar os 12 capítulos")}
};
$("logout").onclick=async()=>{try{await api("/api/app/logout",{method:"POST",body:"{}"})}catch(e){}localStorage.removeItem("aguiaSession");location.reload()};
if(session())load().catch(()=>localStorage.removeItem("aguiaSession"));
</script></body></html>
`;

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
