-- 2026-12-06: data da última cobrança pelo WhatsApp (já aplicado no banco de produção)
ALTER TABLE payments ADD COLUMN last_charge TEXT;
