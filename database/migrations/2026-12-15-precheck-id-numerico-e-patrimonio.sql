-- SEICE Manager — PRÉ-CHECAGEM (somente leitura)
-- Execute antes da migração principal e confirme os resultados.
-- Este arquivo NÃO altera dados nem estrutura.
USE chromebook_manager;

SELECT DATABASE() AS banco_selecionado;

-- Deve mostrar 232 equipamentos no conjunto atualmente informado.
SELECT
  COUNT(*) AS total_equipamentos,
  COUNT(DISTINCT id) AS ids_tecnicos_distintos,
  SUM(qr_token IS NOT NULL) AS equipamentos_com_qr,
  COUNT(DISTINCT qr_token) AS qr_tokens_distintos,
  SUM(patrimonio IS NULL OR TRIM(patrimonio) = '') AS patrimonios_vazios
FROM equipamentos;

-- Confirme os quantitativos por unidade e tipo antes da alteração.
SELECT tipo, unidade_id, COUNT(*) AS total
FROM equipamentos
GROUP BY tipo, unidade_id
ORDER BY unidade_id, tipo;

-- Deve mostrar 21 históricos e zero registros órfãos.
SELECT
  COUNT(*) AS total_historicos,
  SUM(e.id IS NOT NULL) AS historicos_com_equipamento,
  SUM(e.id IS NULL) AS historicos_orfaos
FROM historico_equipamentos h
LEFT JOIN equipamentos e ON e.id = h.equipamento_id;

-- Verifica se há códigos patrimoniais repetidos por unidade.
-- O índice único atual já deve impedir duplicatas.
SELECT unidade_id, patrimonio, COUNT(*) AS quantidade
FROM equipamentos
WHERE patrimonio IS NOT NULL AND TRIM(patrimonio) <> ''
GROUP BY unidade_id, patrimonio
HAVING COUNT(*) > 1;

-- Tipos e unidades fora dos valores esperados exigem revisão antes da migração.
SELECT tipo, unidade_id, COUNT(*) AS quantidade
FROM equipamentos
WHERE tipo NOT IN ('chromebook', 'notebook', 'projetor', 'catraca', 'impressora', 'access-point')
   OR unidade_id NOT IN ('CE', 'JP')
   OR unidade_id IS NULL
GROUP BY tipo, unidade_id;

-- Confirma que a coluna e as tabelas da migração ainda não existem.
SELECT
  (SELECT COUNT(*) FROM information_schema.COLUMNS
   WHERE TABLE_SCHEMA = DATABASE()
     AND TABLE_NAME = 'equipamentos'
     AND COLUMN_NAME = 'id_sequencial') AS coluna_id_sequencial_existente,
  (SELECT COUNT(*) FROM information_schema.TABLES
   WHERE TABLE_SCHEMA = DATABASE()
     AND TABLE_NAME = 'sequencia_equipamentos') AS tabela_sequencia_existente,
  (SELECT COUNT(*) FROM information_schema.TABLES
   WHERE TABLE_SCHEMA = DATABASE()
     AND TABLE_NAME = 'sequencias_patrimonio') AS tabela_patrimonios_existente;
