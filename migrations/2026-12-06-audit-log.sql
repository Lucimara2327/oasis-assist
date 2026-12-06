-- Histórico de atividades: quem fez o quê (só administradores veem)
CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at INTEGER NOT NULL,
  user_id TEXT,
  user_name TEXT,
  action TEXT NOT NULL,          -- criou, alterou, excluiu, entrou, senha errada, cobrou no WhatsApp...
  entity TEXT,                   -- clients, quotes, events, payments, users, pricing, backup, login
  entity_id TEXT,
  summary TEXT,
  ip TEXT                        -- só em login/conta (segurança)
);
CREATE INDEX IF NOT EXISTS idx_audit_at ON audit_log(at);
CREATE INDEX IF NOT EXISTS idx_audit_user ON audit_log(user_id);
