-- SEICE Manager — ETAPA 2: converter a chave primária para BIGINT AUTO_INCREMENT
-- Pré-requisitos: backup validado e etapa 1 executada.
--
-- A tabela física passa a se chamar equipamentos_base e recebe a PK numérica.
-- A VIEW equipamentos preserva o contrato legado:
--   equipamentos.id            = UUID público (imutável)
--   equipamentos.id_sequencial = nova PK numérica
-- As APIs, URLs e QR Codes existentes continuam funcionando sem alteração.
--
-- O vínculo numérico do histórico é ativado na ETAPA 3, após publicar a API
-- que passa a preencher equipamento_id_interno nos novos registros.
USE chromebook_manager;

-- 1) Preservar os UUIDs técnicos existentes.
ALTER TABLE equipamentos
  ADD COLUMN uuid VARCHAR(100) NULL AFTER id;
UPDATE equipamentos SET uuid = id WHERE uuid IS NULL;
ALTER TABLE equipamentos
  MODIFY COLUMN uuid VARCHAR(100) NOT NULL,
  ADD UNIQUE INDEX uq_equipamentos_uuid (uuid);

-- 2) Preencher IDs sequenciais que possam ter ficado pendentes.
UPDATE equipamentos e
JOIN (
  SELECT pendentes.id,
         base.max_id + ROW_NUMBER() OVER (ORDER BY pendentes.created_at, pendentes.id) AS novo_id
  FROM equipamentos pendentes
  CROSS JOIN (
    SELECT COALESCE(MAX(id_sequencial), 0) AS max_id FROM equipamentos
  ) base
  WHERE pendentes.id_sequencial IS NULL
) novos ON novos.id = e.id
SET e.id_sequencial = novos.novo_id;

-- 3) Preparar o histórico para o vínculo numérico, ainda opcional durante a publicação.
ALTER TABLE historico_equipamentos
  ADD COLUMN equipamento_id_interno BIGINT UNSIGNED NULL AFTER equipamento_id;

-- 4) Remover a FK textual antiga antes de trocar a PK.
ALTER TABLE historico_equipamentos
  DROP FOREIGN KEY fk_historico_equipamento;

-- 5) Promover id_sequencial a PK AUTO_INCREMENT e remover a antiga PK textual.
-- O UUID técnico fica preservado na coluna uuid com índice UNIQUE.
ALTER TABLE equipamentos
  DROP PRIMARY KEY,
  DROP INDEX uq_equipamentos_id_sequencial,
  DROP COLUMN id,
  CHANGE COLUMN id_sequencial id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  ADD PRIMARY KEY (id);

-- 6) Renomear a tabela física e expor uma VIEW compatível com o código atual.
RENAME TABLE equipamentos TO equipamentos_base;

CREATE VIEW equipamentos AS
SELECT
  uuid AS id,
  equipamentos_base.id AS id_sequencial,
  patrimonio,
  mac_address,
  qr_token,
  tipo,
  fabricante,
  modelo,
  numero_serie,
  localizacao,
  status,
  observacoes,
  detalhes,
  unidade_id,
  created_at,
  updated_at
FROM equipamentos_base;

-- 7) Ajustar o próximo AUTO_INCREMENT acima do maior ID já existente.
SET @proximo_id = (SELECT COALESCE(MAX(id), 0) + 1 FROM equipamentos_base);
SET @sql_auto_increment = CONCAT('ALTER TABLE equipamentos_base AUTO_INCREMENT = ', @proximo_id);
PREPARE stmt_auto_increment FROM @sql_auto_increment;
EXECUTE stmt_auto_increment;
DEALLOCATE PREPARE stmt_auto_increment;

-- 8) Sincronizar o contador usado pela aplicação atual.
UPDATE sequencia_equipamentos
SET ultimo_id = GREATEST(
  ultimo_id,
  (SELECT COALESCE(MAX(id_sequencial), 0) FROM equipamentos)
)
WHERE id = 1;

-- 9) Conferência: totais, UUIDs, IDs numéricos, QR Codes e patrimônios.
SELECT
  COUNT(*) AS total_equipamentos,
  COUNT(DISTINCT id) AS uuids_distintos,
  COUNT(DISTINCT id_sequencial) AS ids_numericos_distintos,
  SUM(qr_token IS NOT NULL) AS equipamentos_com_qr,
  COUNT(DISTINCT qr_token) AS qr_tokens_distintos,
  SUM(patrimonio IS NULL OR TRIM(patrimonio) = '') AS patrimonios_vazios
FROM equipamentos;

SELECT
  COUNT(*) AS total_historicos,
  SUM(e.id IS NOT NULL) AS historicos_com_uuid,
  SUM(e.id IS NULL) AS historicos_orfaos,
  SUM(h.equipamento_id_interno IS NULL) AS historicos_aguardando_vinculo_numerico
FROM historico_equipamentos h
LEFT JOIN equipamentos e ON e.id = h.equipamento_id;

SELECT id, uuid, patrimonio, qr_token
FROM equipamentos_base
ORDER BY id
LIMIT 10;
