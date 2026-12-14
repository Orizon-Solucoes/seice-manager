CREATE TABLE IF NOT EXISTS configuracao_etiquetas_tipos (
  tipo VARCHAR(80) NOT NULL PRIMARY KEY,
  campos JSON NOT NULL,
  atualizado_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Cada tipo começa herdando os campos da configuração geral.
-- Nenhum modelo individual é criado até que o administrador o personalize.
