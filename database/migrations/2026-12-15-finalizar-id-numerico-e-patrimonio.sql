-- SEICE Manager — registro da migração numérica concluída no TiDB.
--
-- IMPORTANTE:
-- A conversão de equipamentos.id JÁ FOI EXECUTADA no banco em 2026-12-15.
-- O procedimento aplicado foi a reconstrução da tabela em equipamentos_novo,
-- com PRIMARY KEY NONCLUSTERED, cópia dos 232 registros, troca de nomes e
-- restauração da FK fk_historico_equipamento.
--
-- NÃO EXECUTE uma migração de conversão novamente.
-- NÃO use DROP PRIMARY KEY nesta tabela: o TiDB mantém a PK clustered antiga
-- e rejeita essa operação. Este arquivo fica apenas como registro e pré-check.
--
-- As consultas abaixo são somente leitura.
USE chromebook_manager;

SELECT
  COUNT(*) AS total_equipamentos,
  COUNT(DISTINCT id) AS ids_distintos,
  MIN(id) AS menor_id,
  MAX(id) AS maior_id,
  SUM(qr_token IS NOT NULL) AS equipamentos_com_qr
FROM equipamentos;

SELECT
  COUNT(*) AS total_historicos,
  SUM(equipamento_id IS NULL) AS historicos_sem_vinculo,
  SUM(equipamento_id IS NOT NULL) AS historicos_vinculados
FROM historico_equipamentos;

SELECT
  CONSTRAINT_NAME,
  COLUMN_NAME,
  REFERENCED_TABLE_NAME,
  REFERENCED_COLUMN_NAME
FROM information_schema.KEY_COLUMN_USAGE
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'historico_equipamentos'
  AND COLUMN_NAME = 'equipamento_id'
  AND REFERENCED_TABLE_NAME = 'equipamentos';

-- Verifique a tabela de sequência usada pelo cadastro de novos patrimônios.
SELECT TABLE_NAME
FROM information_schema.TABLES
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'sequencias_patrimonio';
