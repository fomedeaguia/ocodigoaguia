-- App Código Águia, dados de aluno no D1 da Cloudflare.
-- O código também é criado automaticamente pelo Worker na primeira chamada.
CREATE TABLE IF NOT EXISTS app_students (
  code TEXT,
  code_hash TEXT PRIMARY KEY,
  email TEXT,
  name TEXT,
  order_id TEXT UNIQUE,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS app_days (
  code_hash TEXT NOT NULL,
  day TEXT NOT NULL,
  data TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (code_hash, day)
);
CREATE TABLE IF NOT EXISTS app_plans (
  code_hash TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS app_events (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL,
  processed_at TEXT NOT NULL
);
