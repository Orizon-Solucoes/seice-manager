-- SEICE Manager — ETAPA 3: ativar a FK numérica do histórico
-- Execute SOMENTE depois de:
-- 1) executar a etapa 2 e confirmar os UUIDs/históricos;
-- 2) publicar a aplicação que grava equipamento_id_interno em novos históricos.
-- Esta etapa preserva equipamento_id (UUID) para compatibilidade com URLs/APIs.
USE chromebook_manager;

-- Preencher registros existentes e quaisquer históricos criados durante a publicação.
UPDATE historico_equipamentos h
JOIN equipamentos_base e ON e.uuid = h.equipamento_id
SET h.equipamento_id_interno = e.id
WHERE h.equipamento_id_interno IS NULL;

-- Verificação obrigatória: deve retornar 0 órfãos e 0 vínculos nulos.
SELECT
  COUNT(*) AS total_historicos,
  SUM(e.id IS NOT NULL) AS historicos_com_vinculo_numerico,
  SUM(e.id IS NULL) AS historicos_orfaos,
  SUM(h.equipamento_id_interno IS NULL) AS vinculos_nulos
FROM historico_equipamentos h
LEFT JOIN equipamentos_base e
  ON e.id = h.equipamento_id_interno
 AND e.uuid = h.equipamento_id;

-- Se a conferência acima estiver correta, tornar o vínculo obrigatório e protegido por FK.
ALTER TABLE historico_equipamentos
  MODIFY COLUMN equipamento_id_interno BIGINT UNSIGNED NOT NULL,
  ADD INDEX idx_historico_equipamento_interno (equipamento_id_interno),
  ADD CONSTRAINT fk_historico_equipamento_interno
    FOREIGN KEY (equipamento_id_interno)
    REFERENCES equipamentos_base (id)
    ON UPDATE RESTRICT
    ON DELETE RESTRICT;

-- Validação final: 232 equipamentos/21 históricos no conjunto atual,
-- IDs numéricos distintos e nenhum histórico órfão.
SELECT
  COUNT(*) AS total_equipamentos,
  COUNT(DISTINCT id) AS ids_numericos_distintos,
  COUNT(DISTINCT uuid) AS uuids_distintos,
  SUM(qr_token IS NOT NULL) AS equipamentos_com_qr,
  COUNT(DISTINCT qr_token) AS qr_tokens_distintos
FROM equipamentos_base;

SELECT
  COUNT(*) AS total_historicos,
  SUM(e.id IS NOT NULL) AS historicos_com_fk,
  SUM(e.id IS NULL) AS historicos_orfaos,
  SUM(h.equipamento_id <> e.uuid) AS uuid_inconsistente
FROM historico_equipamentos h
LEFT JOIN equipamentos_base e
  ON e.id = h.equipamento_id_interno;
