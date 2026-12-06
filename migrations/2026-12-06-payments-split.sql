-- 2026-12-06: várias formas de pagamento no mesmo pagamento (já aplicado no banco de produção)
ALTER TABLE payments ADD COLUMN split TEXT;
