-- Conteúdo do app: Publicados conferidos pelo dono.
-- Sem linhas aqui, o Worker usa a lista conferida em 20/dez/2026
-- embutida em src/app-aguia.ts. Nada é inventado: data não
-- confirmada fica NULL e a tela declara isso.
CREATE TABLE IF NOT EXISTS app_published_items (
  url TEXT PRIMARY KEY,
  platform TEXT NOT NULL,
  title TEXT NOT NULL,
  published_at TEXT,
  checked_at TEXT NOT NULL
);
