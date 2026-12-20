-- Leitura completa do ebook dentro do app, só para aluno logado.
-- O texto dos capítulos mora neste armazenamento privado ligado ao
-- Worker. Nunca copiar o texto completo para o repositório público
-- nem expor em rota pública. Importação só pelo dono, em
-- POST /api/app/admin/book, a partir do PDF dele fora do repositório.
CREATE TABLE IF NOT EXISTS app_book_chapters (
  number INTEGER PRIMARY KEY,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS app_book_marks (
  identity TEXT NOT NULL,
  chapter INTEGER NOT NULL,
  marked INTEGER NOT NULL DEFAULT 0,
  note TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL,
  PRIMARY KEY (identity, chapter)
);
