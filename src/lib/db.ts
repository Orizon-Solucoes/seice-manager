import mysql, { type Pool } from "mysql2/promise";

let instanciaPool: Pool | null = null;

/**
 * Cria a conexão somente quando uma rota realmente acessa o banco.
 * Isso permite que o Next.js analise/compile as rotas durante o build da Vercel
 * sem exigir credenciais de banco no ambiente Preview.
 *
 * As credenciais continuam obrigatórias em runtime. Não há fallback para
 * banco local nem exposição de valores sensíveis.
 */
function obterPool(): Pool {
  if (instanciaPool) return instanciaPool;

  const { DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME } = process.env;

  if (!DB_HOST || !DB_USER || !DB_PASSWORD || !DB_NAME) {
    throw new Error(
      "Banco de dados não configurado neste ambiente. Verifique DB_HOST, DB_USER, DB_PASSWORD e DB_NAME."
    );
  }

  instanciaPool = mysql.createPool({
    host: DB_HOST,
    port: Number(DB_PORT || 4000),
    user: DB_USER,
    password: DB_PASSWORD,
    database: DB_NAME,
    ssl: {
      rejectUnauthorized: true,
    },
    waitForConnections: true,
    connectionLimit: 5,
    queueLimit: 0,
  });

  return instanciaPool;
}

/**
 * Proxy compatível com o uso atual (pool.execute, pool.query,
 * pool.getConnection etc.), inicializando o pool apenas no primeiro acesso.
 */
export const pool = new Proxy({} as Pool, {
  get(_target, propriedade) {
    const conexao = obterPool();
    const valor = Reflect.get(conexao, propriedade, conexao);
    return typeof valor === "function" ? valor.bind(conexao) : valor;
  },
});
