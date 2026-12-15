-- Adiciona um identificador numérico legível sem alterar a chave primária UUID.
-- Os relacionamentos e os QR Codes continuam usando equipamentos.id.
ALTER TABLE equipamentos
  ADD COLUMN id_sequencial BIGINT UNSIGNED NOT NULL AUTO_INCREMENT UNIQUE
  COMMENT 'ID numérico sequencial para exibição; não substitui a chave UUID';

-- Padroniza o patrimônio por tipo e unidade, com sequência independente.
-- Exemplo: CHROME-CE-001, CHROME-JP-001, AP-CE-001.
UPDATE equipamentos e
JOIN (
  SELECT
    id,
    CONCAT(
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
      LPAD(ROW_NUMBER() OVER (
        PARTITION BY tipo, unidade_id
        ORDER BY created_at, id
      ), 3, '0')
    ) AS patrimonio_novo
  FROM equipamentos
) numerados ON numerados.id = e.id
SET e.patrimonio = numerados.patrimonio_novo;
