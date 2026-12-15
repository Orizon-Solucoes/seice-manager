-- SEICE Manager — ETAPA 2/2: FINALIZAR A MIGRAÇÃO
-- Execute SOMENTE depois de:
-- 1) executar a etapa 1;
-- 2) publicar a nova versão da aplicação com suporte a id_sequencial e sequências.
-- Esta etapa corrige cadastros eventualmente feitos pela versão antiga durante
-- a transição, sincroniza os contadores e torna id_sequencial obrigatório.
USE chromebook_manager;

-- 1) Atribuir IDs internos aos registros que a versão antiga possa ter criado
-- durante a janela entre a etapa 1 e a publicação da nova aplicação.
UPDATE equipamentos e
JOIN (
  SELECT
    pendentes.id,
    base.max_id + ROW_NUMBER() OVER (ORDER BY pendentes.created_at, pendentes.id) AS novo_id
  FROM equipamentos pendentes
  CROSS JOIN (
    SELECT COALESCE(MAX(id_sequencial), 0) AS max_id
    FROM equipamentos
  ) base
  WHERE pendentes.id_sequencial IS NULL
) novos ON novos.id = e.id
SET e.id_sequencial = novos.novo_id;

-- 2) Corrigir patrimônios antigos ou vazios criados pela versão anterior.
-- Códigos válidos no padrão novo são preservados. Os demais recebem números
-- acima do maior código já usado pelo mesmo tipo e unidade.
UPDATE equipamentos e
JOIN (
  SELECT
    pendentes.id,
    CONCAT(
      CASE pendentes.tipo
        WHEN 'chromebook' THEN 'CHROME'
        WHEN 'notebook' THEN 'NOTE'
        WHEN 'projetor' THEN 'PROJ'
        WHEN 'catraca' THEN 'CATRACA'
        WHEN 'impressora' THEN 'IMPRE'
        WHEN 'access-point' THEN 'AP'
        ELSE UPPER(pendentes.tipo)
      END,
      '-',
      pendentes.unidade_id,
      '-',
      LPAD(
        COALESCE(maximos.max_numero, 0) +
          ROW_NUMBER() OVER (
            PARTITION BY pendentes.tipo, pendentes.unidade_id
            ORDER BY pendentes.created_at, pendentes.id
          ),
        3,
        '0'
      )
    ) AS patrimonio_novo
  FROM equipamentos pendentes
  LEFT JOIN (
    SELECT
      tipo,
      unidade_id,
      MAX(CAST(SUBSTRING_INDEX(patrimonio, '-', -1) AS UNSIGNED)) AS max_numero
    FROM equipamentos
    WHERE patrimonio IS NOT NULL
      AND TRIM(patrimonio) <> ''
      AND UPPER(patrimonio) REGEXP CONCAT(
        '^',
        CASE tipo
          WHEN 'chromebook' THEN 'CHROME'
          WHEN 'notebook' THEN 'NOTE'
          WHEN 'projetor' THEN 'PROJ'
          WHEN 'catraca' THEN 'CATRACA'
          WHEN 'impressora' THEN 'IMPRE'
          WHEN 'access-point' THEN 'AP'
          ELSE UPPER(tipo)
        END,
        '-',
        unidade_id,
        '-[0-9]+$'
      )
    GROUP BY tipo, unidade_id
  ) maximos
    ON maximos.tipo = pendentes.tipo
   AND maximos.unidade_id = pendentes.unidade_id
  WHERE pendentes.patrimonio IS NULL
     OR TRIM(pendentes.patrimonio) = ''
     OR UPPER(pendentes.patrimonio) NOT REGEXP CONCAT(
       '^',
       CASE pendentes.tipo
         WHEN 'chromebook' THEN 'CHROME'
         WHEN 'notebook' THEN 'NOTE'
         WHEN 'projetor' THEN 'PROJ'
         WHEN 'catraca' THEN 'CATRACA'
         WHEN 'impressora' THEN 'IMPRE'
         WHEN 'access-point' THEN 'AP'
         ELSE UPPER(pendentes.tipo)
       END,
       '-',
       pendentes.unidade_id,
       '-[0-9]+$'
     )
) novos ON novos.id = e.id
SET e.patrimonio = novos.patrimonio_novo;

-- 3) Sincronizar os contadores com o maior valor efetivamente gravado.
INSERT INTO sequencias_patrimonio (tipo, unidade_id, ultimo_numero)
SELECT
  tipo,
  unidade_id,
  MAX(CAST(SUBSTRING_INDEX(patrimonio, '-', -1) AS UNSIGNED)) AS ultimo_numero
FROM equipamentos
WHERE patrimonio REGEXP '^[A-Z]+-(CE|JP)-[0-9]+$'
GROUP BY tipo, unidade_id
ON DUPLICATE KEY UPDATE
  ultimo_numero = GREATEST(ultimo_numero, VALUES(ultimo_numero));

UPDATE sequencia_equipamentos
SET ultimo_id = GREATEST(
  ultimo_id,
  (SELECT COALESCE(MAX(id_sequencial), 0) FROM equipamentos)
)
WHERE id = 1;

-- 4) Tornar o ID interno obrigatório após preencher todos os registros.
ALTER TABLE equipamentos
  MODIFY COLUMN id_sequencial BIGINT UNSIGNED NOT NULL
  COMMENT 'Identificador numérico interno; não substitui equipamentos.id';

-- 5) Conferência final.
SELECT tipo, unidade_id, COUNT(*) AS total,
       COUNT(DISTINCT id_sequencial) AS ids_numericos_distintos,
       SUM(id_sequencial IS NULL) AS ids_pendentes,
       SUM(patrimonio IS NULL OR TRIM(patrimonio) = '') AS patrimonios_vazios
FROM equipamentos
GROUP BY tipo, unidade_id
ORDER BY unidade_id, tipo;

SELECT COUNT(*) AS total_equipamentos,
       COUNT(DISTINCT id) AS ids_tecnicos_distintos,
       COUNT(DISTINCT id_sequencial) AS ids_numericos_distintos,
       SUM(id_sequencial IS NULL) AS ids_nulos,
       SUM(qr_token IS NOT NULL) AS equipamentos_com_qr,
       COUNT(DISTINCT qr_token) AS qr_tokens_distintos
FROM equipamentos;

SELECT
  COUNT(*) AS total_historicos,
  SUM(e.id IS NOT NULL) AS historicos_com_equipamento,
  SUM(e.id IS NULL) AS historicos_orfaos
FROM historico_equipamentos h
LEFT JOIN equipamentos e ON e.id = h.equipamento_id;
