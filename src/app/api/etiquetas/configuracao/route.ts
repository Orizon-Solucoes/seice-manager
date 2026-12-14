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
export async function GET() {
  try {
    const usuario = await administrador();
    if (!usuario) return respostaErro("Somente administradores podem consultar as configurações das etiquetas.", 403);
    const [rows] = await pool.execute<(RowDataPacket & { campos: unknown; rodape: string })[]>("SELECT campos, rodape FROM configuracao_etiquetas WHERE id = 1 LIMIT 1");
    const linha = rows[0];
    let campos: unknown = linha?.campos;
    if (typeof campos === "string") { try { campos = JSON.parse(campos); } catch { campos = null; } }
    return NextResponse.json({ configuracao: normalizarConfiguracaoEtiqueta({ campos, rodape: linha?.rodape }), migracaoPendente: false }, { headers: { "Cache-Control": "no-store" } });
  } catch (erro) {
    if (tabelaAusente(erro)) return NextResponse.json({ configuracao: CONFIGURACAO_ETIQUETA_PADRAO, migracaoPendente: true }, { headers: { "Cache-Control": "no-store" } });
    console.error("Erro ao carregar configuração das etiquetas:", erro);
    return respostaErro("Não foi possível carregar a configuração das etiquetas.", 500);
  }
}
export async function PUT(request: Request) {
  try {
    const usuario = await administrador();
    if (!usuario) return respostaErro("Somente administradores podem alterar as configurações das etiquetas.", 403);
    const entrada: unknown = await request.json();
    if (!entrada || typeof entrada !== "object" || Array.isArray(entrada)) return respostaErro("Configuração inválida.", 400);
    const configuracao = normalizarConfiguracaoEtiqueta(entrada);
    if (!configuracao.campos.length) return respostaErro("Selecione ao menos um campo.", 400);
    await pool.execute("INSERT INTO configuracao_etiquetas (id, campos, rodape) VALUES (1, ?, ?) ON DUPLICATE KEY UPDATE campos = VALUES(campos), rodape = VALUES(rodape)", [JSON.stringify(configuracao.campos), configuracao.rodape]);
    return NextResponse.json({ sucesso: true, configuracao }, { headers: { "Cache-Control": "no-store" } });
  } catch (erro) {
    if (tabelaAusente(erro)) return respostaErro("A tabela de configuração ainda não existe. Execute a migração SQL incluída nesta atualização.", 503);
    console.error("Erro ao salvar configuração das etiquetas:", erro);
    return respostaErro("Não foi possível salvar a configuração das etiquetas.", 500);
  }
}
