import type { RowDataPacket } from "mysql2/promise";
import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { ehAdministrador, obterUsuarioAutenticado, podeAcessarUnidade } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function detalhesObjeto(valor: unknown): Record<string, unknown> {
  if (valor && typeof valor === "object" && !Array.isArray(valor)) return valor as Record<string, unknown>;
  if (typeof valor === "string") {
    try {
      const parsed: unknown = JSON.parse(valor);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed as Record<string, unknown>;
    } catch { /* ignora JSON inválido */ }
  }
  return {};
}

export async function GET(_request: Request, context: { params: Promise<{ token: string }> }) {
  try {
    const usuario = await obterUsuarioAutenticado();
    if (!usuario) {
      return NextResponse.json({ erro: "Faça login para consultar este equipamento." }, { status: 401, headers: { "Cache-Control": "no-store" } });
    }
    if (!ehAdministrador(usuario)) {
      return NextResponse.json({ erro: "Somente administradores podem consultar os dados dos equipamentos por QR Code." }, { status: 403, headers: { "Cache-Control": "no-store" } });
    }

    const { token } = await context.params;
    if (!/^[0-9a-f-]{36}$/i.test(token)) {
      return NextResponse.json({ erro: "QR Code inválido." }, { status: 404, headers: { "Cache-Control": "no-store" } });
    }

    const [rows] = await pool.execute<(RowDataPacket & {
      unidade_id: "CE" | "JP"; patrimonio: string | null; tipo: string;
      fabricante: string | null; modelo: string | null; numero_serie: string | null;
      localizacao: string | null; status: string; detalhes: unknown;
    })[]>(
      `SELECT unidade_id, patrimonio, tipo, fabricante, modelo, numero_serie,
              localizacao, status, detalhes
       FROM equipamentos WHERE qr_token = ? LIMIT 1`,
      [token],
    );
    const item = rows[0];
    if (!item || !podeAcessarUnidade(usuario, item.unidade_id)) {
      return NextResponse.json({ erro: "Equipamento não encontrado." }, { status: 404, headers: { "Cache-Control": "no-store" } });
    }

    const detalhes = detalhesObjeto(item.detalhes);
    return NextResponse.json({
      unidade: item.unidade_id,
      patrimonio: item.patrimonio ?? "",
      tipo: item.tipo,
      fabricante: item.fabricante ?? "",
      modelo: item.modelo ?? "",
      nome: [item.tipo, item.fabricante, item.modelo].filter(Boolean).join(" "),
      numeroSerie: item.numero_serie ?? "",
      localizacao: item.localizacao ?? "",
      setor: typeof detalhes.setor === "string" ? detalhes.setor : item.localizacao ?? "",
      status: item.status,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Erro ao consultar QR Code:", error);
    return NextResponse.json({ erro: "Não foi possível consultar o equipamento." }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}
