import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { pool } from "@/lib/db";
import { ehAdministrador, obterUsuarioAutenticado } from "@/lib/auth";
import { CONFIGURACAO_ETIQUETA_PADRAO, normalizarConfiguracaoEtiqueta } from "@/lib/etiquetas-config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function respostaErro(mensagem: string, status: number) {
  return NextResponse.json({ erro: mensagem }, { status, headers: { "Cache-Control": "no-store" } });
}
async function administrador() {
  const usuario = await obterUsuarioAutenticado();
  return usuario && ehAdministrador(usuario) ? usuario : null;
}
function tabelaAusente(erro: unknown) {
  return Boolean(erro && typeof erro === "object" && "code" in erro && (erro as { code?: string }).code === "ER_NO_SUCH_TABLE");
}
function normalizarTipo(tipo: unknown) {
  return typeof tipo === "string" ? tipo.trim().toLowerCase().replace(/\s+/g, "-").slice(0, 80) : "";
}

export async function GET() {
  try {
    const usuario = await administrador();
    if (!usuario) return respostaErro("Somente administradores podem consultar as configurações das etiquetas.", 403);

    const [padraoRows] = await pool.execute<(RowDataPacket & { campos: unknown; rodape: string })[]>(
      "SELECT campos, rodape FROM configuracao_etiquetas WHERE id = 1 LIMIT 1",
    );
    const padrao = padraoRows[0];
    let camposPadrao: unknown = padrao?.campos;
    if (typeof camposPadrao === "string") { try { camposPadrao = JSON.parse(camposPadrao); } catch { camposPadrao = null; } }

    const [tiposRows] = await pool.execute<(RowDataPacket & { tipo: string })[]>(
      "SELECT DISTINCT tipo FROM equipamentos WHERE tipo IS NOT NULL AND TRIM(tipo) <> '' ORDER BY tipo",
    );
    const tiposConhecidos = [
      { id: "chromebook", nome: "Chromebook" },
      { id: "notebook", nome: "Notebook" },
      { id: "computador", nome: "Computador" },
      { id: "projetor", nome: "Projetor" },
      { id: "catraca", nome: "Catraca" },
      { id: "impressora", nome: "Impressora" },
      { id: "access-point", nome: "Access Point" },
    ];
    const mapaTipos = new Map(tiposConhecidos.map(tipo => [tipo.id, tipo]));
    for (const row of tiposRows) {
      const id = normalizarTipo(row.tipo);
      if (!mapaTipos.has(id)) mapaTipos.set(id, { id, nome: row.tipo });
    }
    const [configRows] = await pool.execute<(RowDataPacket & { tipo: string; campos: unknown })[]>(
      "SELECT tipo, campos FROM configuracao_etiquetas_tipos",
    );
    const configuracoesPorTipo: Record<string, { campos: string[] }> = {};
    for (const row of configRows) {
      let campos: unknown = row.campos;
      if (typeof campos === "string") { try { campos = JSON.parse(campos); } catch { campos = null; } }
      configuracoesPorTipo[normalizarTipo(row.tipo)] = normalizarConfiguracaoEtiqueta({ campos }).campos
        ? { campos: normalizarConfiguracaoEtiqueta({ campos }).campos } : { campos: [...CONFIGURACAO_ETIQUETA_PADRAO.campos] };
    }

    return NextResponse.json({
      configuracao: normalizarConfiguracaoEtiqueta({ campos: camposPadrao, rodape: padrao?.rodape }),
      tipos: Array.from(mapaTipos.values()),
      configuracoesPorTipo,
      migracaoPendente: false,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (erro) {
    if (tabelaAusente(erro)) return NextResponse.json({ configuracao: CONFIGURACAO_ETIQUETA_PADRAO, tipos: [], configuracoesPorTipo: {}, migracaoPendente: true }, { headers: { "Cache-Control": "no-store" } });
    console.error("Erro ao carregar configuração das etiquetas:", erro);
    return respostaErro("Não foi possível carregar as configurações das etiquetas.", 500);
  }
}

export async function PUT(request: Request) {
  try {
    const usuario = await administrador();
    if (!usuario) return respostaErro("Somente administradores podem alterar as configurações das etiquetas.", 403);
    const entrada: unknown = await request.json();
    if (!entrada || typeof entrada !== "object" || Array.isArray(entrada)) return respostaErro("Configuração inválida.", 400);
    const dados = entrada as Record<string, unknown>;
    const tipo = normalizarTipo(dados.tipo);
    if (!tipo) return respostaErro("Selecione um tipo de equipamento.", 400);
    const configuracao = normalizarConfiguracaoEtiqueta({ campos: dados.campos });
    await pool.execute(
      "INSERT INTO configuracao_etiquetas_tipos (tipo, campos) VALUES (?, ?) ON DUPLICATE KEY UPDATE campos = VALUES(campos)",
      [tipo, JSON.stringify(configuracao.campos)],
    );
    return NextResponse.json({ sucesso: true, tipo, campos: configuracao.campos }, { headers: { "Cache-Control": "no-store" } });
  } catch (erro) {
    if (tabelaAusente(erro)) return respostaErro("A tabela de modelos por tipo ainda não existe. Execute a nova migração SQL.", 503);
    console.error("Erro ao salvar configuração das etiquetas:", erro);
    return respostaErro("Não foi possível salvar a configuração das etiquetas.", 500);
  }
}
