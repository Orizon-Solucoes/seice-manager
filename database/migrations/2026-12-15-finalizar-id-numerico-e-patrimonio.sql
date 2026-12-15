-- SEICE Manager — Etapa 2: converter equipamentos.id em PK numérica AUTO_INCREMENT.
-- ATENÇÃO: os vínculos antigos do histórico serão limpos. Os registros de manutenção
-- serão preservados sem equipamento_id para associação manual posterior pela aplicação.
-- Execute após backup validado e após publicar o código compatível com IDs numéricos.
USE chromebook_manager;

-- A FK antiga aponta para UUIDs e precisa ser removida antes da conversão.
ALTER TABLE historico_equipamentos
  DROP FOREIGN KEY fk_historico_equipamento;

-- Preservar todos os registros, mas liberar a associação manual posterior.
UPDATE historico_equipamentos SET equipamento_id = NULL;
ALTER TABLE historico_equipamentos
  MODIFY COLUMN equipamento_id BIGINT UNSIGNED NULL;

-- Remover a chave textual antiga e promover o sequencial já preenchido para PK.
ALTER TABLE equipamentos
  DROP PRIMARY KEY,
  DROP INDEX uq_equipamentos_id_sequencial,
  DROP COLUMN id,
  CHANGE COLUMN id_sequencial id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  ADD PRIMARY KEY (id);

-- Recriar o relacionamento usando a nova chave numérica.
ALTER TABLE historico_equipamentos
  ADD CONSTRAINT fk_historico_equipamento
    FOREIGN KEY (equipamento_id)
    REFERENCES equipamentos (id)
    ON UPDATE RESTRICT
    ON DELETE RESTRICT;

-- Garantir que novos IDs continuem após o maior ID existente.
SET @proximo_id = (SELECT COALESCE(MAX(id), 0) + 1 FROM equipamentos);
SET @sql_auto_increment = CONCAT('ALTER TABLE equipamentos AUTO_INCREMENT = ', @proximo_id);
PREPARE stmt_auto_increment FROM @sql_auto_increment;
EXECUTE stmt_auto_increment;
DEALLOCATE PREPARE stmt_auto_increment;

-- Conferência: 232 equipamentos e 21 históricos preservados, aguardando vínculo.
SELECT COUNT(*) AS total_equipamentos,
       COUNT(DISTINCT id) AS ids_numericos_distintos,
       SUM(qr_token IS NOT NULL) AS equipamentos_com_qr,
       COUNT(DISTINCT qr_token) AS qr_tokens_distintos,
       SUM(patrimonio IS NULL OR TRIM(patrimonio) = '') AS patrimonios_vazios
FROM equipamentos;

SELECT COUNT(*) AS total_historicos,
       SUM(equipamento_id IS NULL) AS historicos_para_vincular,
       SUM(equipamento_id IS NOT NULL) AS historicos_ja_vinculados
FROM historico_equipamentos;
