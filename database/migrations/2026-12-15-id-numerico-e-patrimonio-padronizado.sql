-- SEICE Manager
-- Migração compatível com TiDB: não usa AUTO_INCREMENT em ALTER TABLE.
-- Execute no banco chromebook_manager após realizar um backup completo.
USE chromebook_manager;

-- 1) ID numérico interno independente da chave técnica equipamentos.id.
-- A chave técnica não é alterada: históricos, QR Codes e demais vínculos continuam intactos.
ALTER TABLE equipamentos
  ADD COLUMN id_sequencial BIGINT UNSIGNED NULL
  COMMENT 'Identificador numérico interno; não substitui equipamentos.id';

UPDATE equipamentos e
JOIN (
  SELECT
    id,
    ROW_NUMBER() OVER (ORDER BY created_at, id) AS numero
  FROM equipamentos
) numerados ON numerados.id = e.id
SET e.id_sequencial = numerados.numero
WHERE e.id_sequencial IS NULL;

ALTER TABLE equipamentos
  ADD UNIQUE INDEX uq_equipamentos_id_sequencial (id_sequencial);

ALTER TABLE equipamentos
  MODIFY COLUMN id_sequencial BIGINT UNSIGNED NOT NULL
  COMMENT 'Identificador numérico interno; não substitui equipamentos.id';

CREATE TABLE IF NOT EXISTS sequencia_equipamentos (
  id TINYINT UNSIGNED NOT NULL,
  ultimo_id BIGINT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (id)
) ENGINE=InnoDB;

INSERT IGNORE INTO sequencia_equipamentos (id, ultimo_id)
SELECT 1, COALESCE(MAX(id_sequencial), 0)
FROM equipamentos;

UPDATE sequencia_equipamentos
SET ultimo_id = GREATEST(
  ultimo_id,
  (SELECT COALESCE(MAX(id_sequencial), 0) FROM equipamentos)
)
WHERE id = 1;

-- 2) Padronização do patrimônio por tipo e unidade.
-- Preserva o número já existente sempre que ele termina em dígitos.
-- Exemplos: CHROME-001 -> CHROME-CE-001; IMP-004 -> IMPRE-CE-004.
UPDATE equipamentos
SET patrimonio = CONCAT(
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
  '-',
  LPAD(
    CAST(SUBSTRING_INDEX(TRIM(patrimonio), '-', -1) AS UNSIGNED),
    3,
    '0'
  )
)
WHERE patrimonio IS NOT NULL
  AND TRIM(patrimonio) <> ''
  AND SUBSTRING_INDEX(TRIM(patrimonio), '-', -1) REGEXP '^[0-9]+$';

-- Registros sem patrimônio recebem o próximo número livre após o maior número
-- já existente para o mesmo tipo e unidade. Nenhum equipamento é recriado.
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
      AND SUBSTRING_INDEX(TRIM(patrimonio), '-', -1) REGEXP '^[0-9]+$'
    GROUP BY tipo, unidade_id
  ) maximos
    ON maximos.tipo = pendentes.tipo
   AND maximos.unidade_id = pendentes.unidade_id
  WHERE pendentes.patrimonio IS NULL
     OR TRIM(pendentes.patrimonio) = ''
) novos ON novos.id = e.id
SET e.patrimonio = novos.patrimonio_novo;

-- 3) Contadores independentes por tipo e unidade.
-- O contador é atualizado atomicamente pela API para evitar números repetidos
-- em cadastros simultâneos feitos por usuários diferentes.
CREATE TABLE IF NOT EXISTS sequencias_patrimonio (
  tipo VARCHAR(50) NOT NULL,
  unidade_id VARCHAR(10) NOT NULL,
  ultimo_numero BIGINT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (tipo, unidade_id)
) ENGINE=InnoDB;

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

-- Conferência final: deve retornar 232 equipamentos e nenhum patrimônio vazio
-- no conjunto de dados atual informado antes desta migração.
SELECT
  tipo,
  unidade_id,
  COUNT(*) AS total,
  COUNT(DISTINCT id_sequencial) AS ids_numericos_unicos,
  SUM(patrimonio IS NULL OR TRIM(patrimonio) = '') AS patrimonios_vazios
FROM equipamentos
GROUP BY tipo, unidade_id
ORDER BY unidade_id, tipo;

SELECT COUNT(*) AS total_equipamentos,
       COUNT(DISTINCT id) AS ids_tecnicos_unicos,
       COUNT(DISTINCT id_sequencial) AS ids_numericos_unicos
FROM equipamentos;

SELECT
  COUNT(*) AS total_historicos,
  SUM(e.id IS NOT NULL) AS historicos_com_equipamento,
  SUM(e.id IS NULL) AS historicos_orfaos
FROM historico_equipamentos h
LEFT JOIN equipamentos e ON e.id = h.equipamento_id;
