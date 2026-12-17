-- SEICE Manager: identificador permanente para etiquetas QR Code.
-- Execute uma única vez no banco chromebook_manager após o deploy desta etapa.
-- Não altera IDs, patrimônio, histórico ou dados existentes.

ALTER TABLE equipamentos
  ADD COLUMN qr_token CHAR(36) NULL AFTER mac_address;

UPDATE equipamentos
SET qr_token = UUID()
WHERE qr_token IS NULL;

CREATE UNIQUE INDEX uq_equipamentos_qr_token
  ON equipamentos (qr_token);
