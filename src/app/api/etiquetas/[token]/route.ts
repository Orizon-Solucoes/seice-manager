import type { RowDataPacket } from "mysql2/promise";
import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { obterUsuarioAutenticado, podeAcessarUnidade } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ token: string }> }) {
  try {
    const usuario = await obterUsuarioAutenticado();
    if (!usuario) return NextResponse.json({ erro: "Faça login para consultar este equipamento." }, { status: 401 });
    const { token } = await context.params;
    if (!/^[0-9a-f-]{36}$/i.test(token)) return NextResponse.json({ erro: "QR Code inválido." }, { status: 404 });

    const [rows] = await pool.execute<(RowDataPacket & {
      id: string; unidade_id: "CE" | "JP"; patrimonio: string | null; tipo: string;
      fabricante: string | null; modelo: string | null; numero_serie: string | null;
      mac_address: string | null; localizacao: string | null; status: string;
      observacoes: string | null; detalhes: Record<string, unknown> | string | null;
    })[]>(
      `SELECT id, unidade_id, patrimonio, tipo, fabricante, modelo, numero_serie,
              mac_address, localizacao, status, observacoes, detalhes
       FROM equipamentos WHERE qr_token = ? LIMIT 1`,
      [token],
    );
    const item = rows[0];
    if (!item || !podeAcessarUnidade(usuario, item.unidade_id)) {
      return NextResponse.json({ erro: "Equipamento não encontrado ou sem permissão de acesso." }, { status: 404 });
    }
    let detalhes: Record<string, unknown> = {};
    if (item.detalhes && typeof item.detalhes === "object") detalhes = item.detalhes;
    else if (typeof item.detalhes === "string") {
      try { const parsed: unknown = JSON.parse(item.detalhes); if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) detalhes = parsed as Record<string, unknown>; } catch { /* ignora detalhes inválidos */ }
    }
    return NextResponse.json({
      unidade: item.unidade_id, patrimonio: item.patrimonio ?? "", tipo: item.tipo,
      fabricante: item.fabricante ?? "", modelo: item.modelo ?? "",
      numeroSerie: item.numero_serie ?? "", mac: item.mac_address ?? "",
      setor: typeof detalhes.setor === "string" ? detalhes.setor : item.localizacao ?? "",
      bloco: typeof detalhes.bloco === "string" ? detalhes.bloco : "",
      status: item.status, observacoes: item.observacoes ?? "",
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Erro ao consultar QR Code:", error);
    return NextResponse.json({ erro: "Não foi possível consultar o equipamento." }, { status: 500 });
  }
}
