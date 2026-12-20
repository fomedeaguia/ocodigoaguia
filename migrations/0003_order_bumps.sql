-- Order bumps do checkout com acesso pelo app, pelo e-mail da compra.
-- Kit de Validação Rápida R$7,90 e Planilha Financeira da Águia R$9,90.
-- Reembolso do bump revoga só o bump. Reembolso do principal revoga tudo.
CREATE TABLE IF NOT EXISTS app_entitlements (
  email TEXT NOT NULL,
  product_key TEXT NOT NULL,
  product_name TEXT NOT NULL,
  order_id TEXT NOT NULL,
  parent_order_id TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  price_cents INTEGER,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (email, product_key, order_id)
);
CREATE INDEX IF NOT EXISTS app_entitlements_email_idx ON app_entitlements (email);
CREATE INDEX IF NOT EXISTS app_entitlements_order_idx ON app_entitlements (order_id);
