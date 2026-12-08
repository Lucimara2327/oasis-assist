-- Oásis Assist — banco D1 (SQLite) — Fase 1
-- Todas as datas em milissegundos UTC (Date.now()). A tela mostra no fuso America/Bahia.

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  pass_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('owner','member')),
  active INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

CREATE TABLE IF NOT EXISTS invites (
  code_hash TEXT PRIMARY KEY,
  role TEXT NOT NULL CHECK (role IN ('owner','member')),
  note TEXT,
  created_by TEXT NOT NULL REFERENCES users(id),
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  used_at INTEGER,
  used_by TEXT
);

CREATE TABLE IF NOT EXISTS login_attempts (
  k TEXT PRIMARY KEY,
  n INTEGER NOT NULL,
  window_start INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS clients (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT,
  phone_digits TEXT,
  whatsapp TEXT,
  email TEXT,
  doc TEXT,
  address TEXT,
  district TEXT,
  city TEXT,
  cep TEXT,
  notes TEXT,
  first_contact TEXT,
  version INTEGER NOT NULL DEFAULT 1,
  deleted INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  created_by TEXT,
  updated_at INTEGER NOT NULL,
  updated_by TEXT
);
CREATE INDEX IF NOT EXISTS idx_clients_updated ON clients(updated_at);
CREATE INDEX IF NOT EXISTS idx_clients_phone ON clients(phone_digits);

CREATE TABLE IF NOT EXISTS quotes (
  id TEXT PRIMARY KEY,
  number INTEGER UNIQUE,
  client_id TEXT REFERENCES clients(id),
  client_name TEXT,
  phone TEXT,
  status TEXT NOT NULL DEFAULT 'rascunho'
    CHECK (status IN ('rascunho','enviado','aprovado','recusado','cancelado')),
  data TEXT NOT NULL,            -- JSON: itens, campos do PDF, forma de pagamento etc.
  total REAL NOT NULL DEFAULT 0,
  cost_total REAL NOT NULL DEFAULT 0,
  text TEXT,
  version INTEGER NOT NULL DEFAULT 1,
  deleted INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  created_by TEXT,
  updated_at INTEGER NOT NULL,
  updated_by TEXT
);
CREATE INDEX IF NOT EXISTS idx_quotes_updated ON quotes(updated_at);
CREATE INDEX IF NOT EXISTS idx_quotes_client ON quotes(client_id);

-- Tabela de preços e regras comerciais (chave 'pricing' guarda o objeto C da calculadora)
CREATE TABLE IF NOT EXISTS settings (
  k TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  updated_at INTEGER NOT NULL,
  updated_by TEXT
);

-- Histórico de alterações de preço: quem, quando, valor anterior e novo
CREATE TABLE IF NOT EXISTS price_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT,
  user_name TEXT,
  field TEXT NOT NULL,
  old_value TEXT,
  new_value TEXT,
  at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_price_history_at ON price_history(at);

-- Fase 2 — Agenda (medições, instalações, entregas...)
CREATE TABLE IF NOT EXISTS events (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL DEFAULT 'outro'
    CHECK (kind IN ('medicao','instalacao','entrega','manutencao','visita','outro')),
  title TEXT,
  client_id TEXT REFERENCES clients(id),
  quote_id TEXT REFERENCES quotes(id),
  client_name TEXT,
  phone TEXT,
  address TEXT,
  date TEXT NOT NULL,            -- AAAA-MM-DD (horário da Bahia)
  time TEXT,                     -- HH:MM (vazio = dia todo)
  assigned_to TEXT,              -- id do usuário responsável
  status TEXT NOT NULL DEFAULT 'agendado'
    CHECK (status IN ('agendado','confirmado','concluido','cancelado')),
  notes TEXT,
  version INTEGER NOT NULL DEFAULT 1,
  deleted INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  created_by TEXT,
  updated_at INTEGER NOT NULL,
  updated_by TEXT
);
CREATE INDEX IF NOT EXISTS idx_events_updated ON events(updated_at);
CREATE INDEX IF NOT EXISTS idx_events_date ON events(date);

-- Fase 3 — Financeiro (entradas, parcelas e pagamentos de cada pedido)
CREATE TABLE IF NOT EXISTS payments (
  id TEXT PRIMARY KEY,
  number INTEGER,                -- nº do recibo (sequencial)
  quote_id TEXT REFERENCES quotes(id),
  client_id TEXT REFERENCES clients(id),
  client_name TEXT,
  phone TEXT,
  kind TEXT NOT NULL DEFAULT 'pagamento'
    CHECK (kind IN ('entrada','parcela','pagamento')),
  installment TEXT,              -- ex.: 2/3
  amount REAL NOT NULL CHECK (amount > 0),
  method TEXT,                   -- pix, dinheiro, cartao_credito...
  split TEXT,                    -- várias formas: "dinheiro:1000.00;pix:600.00"
  last_charge TEXT,              -- última cobrança enviada pelo WhatsApp (AAAA-MM-DD)
  due_date TEXT NOT NULL,        -- vencimento AAAA-MM-DD
  paid_date TEXT,                -- data em que foi pago (vazio = não pago)
  status TEXT NOT NULL DEFAULT 'pendente'
    CHECK (status IN ('pendente','pago','cancelado')),
  notes TEXT,
  version INTEGER NOT NULL DEFAULT 1,
  deleted INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  created_by TEXT,
  updated_at INTEGER NOT NULL,
  updated_by TEXT
);
CREATE INDEX IF NOT EXISTS idx_payments_updated ON payments(updated_at);
CREATE INDEX IF NOT EXISTS idx_payments_quote ON payments(quote_id);
CREATE INDEX IF NOT EXISTS idx_payments_due ON payments(due_date);

-- Fase 4 — WhatsApp (Meta, modo coexistência): só recebe e mostra; quem responde é o app WhatsApp Business
CREATE TABLE IF NOT EXISTS wa_config (   -- token do webhook e App Secret: nunca vão para a sincronização nem para o backup
  k TEXT PRIMARY KEY,
  v TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS wa_contacts ( -- nomes salvos na agenda do WhatsApp Business
  phone TEXT PRIMARY KEY,
  name TEXT,
  updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS wa_threads (
  phone TEXT PRIMARY KEY,               -- número do cliente, só dígitos, com 55
  name TEXT,                            -- nome do perfil do WhatsApp
  client_id TEXT,
  last_ts INTEGER NOT NULL DEFAULT 0,
  last_dir TEXT,
  last_body TEXT,
  last_in_ts INTEGER NOT NULL DEFAULT 0,
  last_out_ts INTEGER NOT NULL DEFAULT 0,
  done_ts INTEGER NOT NULL DEFAULT 0,   -- "marcar como resolvida"
  unread INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_wa_threads_last ON wa_threads(last_ts);
CREATE TABLE IF NOT EXISTS wa_msgs (
  id TEXT PRIMARY KEY,                  -- wamid
  phone TEXT NOT NULL,
  dir TEXT NOT NULL CHECK (dir IN ('in','out')),
  type TEXT,
  body TEXT,
  ts INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_wa_msgs_phone ON wa_msgs(phone, ts);
-- código da mídia (foto, áudio, vídeo, documento) na Meta; a mídia em si não é guardada aqui
CREATE TABLE IF NOT EXISTS wa_media (
  msg_id TEXT PRIMARY KEY,
  media_id TEXT NOT NULL,
  mime TEXT,
  created_at INTEGER NOT NULL
);

-- Histórico de atividades: quem fez o quê (só administradores veem)
CREATE TABLE IF NOT EXISTS push_subs (  -- aparelhos que recebem os avisos da agenda (Web Push)
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL, endpoint TEXT NOT NULL UNIQUE, p256dh TEXT NOT NULL, auth TEXT NOT NULL,
  lead INTEGER NOT NULL DEFAULT 60, morning INTEGER NOT NULL DEFAULT 1, scope TEXT NOT NULL DEFAULT 'mine',
  created_at INTEGER NOT NULL, last_ok INTEGER, fails INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_push_user ON push_subs(user_id);
CREATE TABLE IF NOT EXISTS push_sent (k TEXT PRIMARY KEY, at INTEGER NOT NULL);  -- evita aviso repetido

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
