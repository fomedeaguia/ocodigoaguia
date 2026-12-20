-- Senha do app criada no primeiro acesso, depois do codigo por e-mail.
-- So hash PBKDF2-HMAC-SHA256 com salt por aluno, nunca texto puro.
-- Codigo por e-mail segue como recuperacao e permite trocar a senha.
-- Reembolso que revoga todo o acesso apaga senha e sessoes do e-mail.
CREATE TABLE IF NOT EXISTS app_passwords (
  email TEXT PRIMARY KEY,
  salt TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  iterations INTEGER NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  locked_until TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
