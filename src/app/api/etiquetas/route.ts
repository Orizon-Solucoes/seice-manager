import { randomUUID } from "node:crypto";
import type { RowDataPacket } from "mysql2/promise";
import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { ehAdministrador, obterUsuarioAutenticado, podeAcessarUnidade } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Linha = RowDataPacket & {
  id: string;
  qr_token: string | null;
  patrimonio: string | null;
  tipo: string;
  fabricante: string | null;
  modelo: string | null;
  mac_address: string | null;
  numero_serie: string | null;
  observacoes: string | null;
  unidade_id: "CE" | "JP";
  localizacao: string | null;
  detalhes: Record<string, unknown> | string | null;
};

function detalhesObjeto(valor: Linha["detalhes"]): Record<string, unknown> {
  if (valor && typeof valor === "object") return valor;
  if (typeof valor === "string") {
    try {
      const parsed: unknown = JSON.parse(valor);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch { /* dados antigos ou inválidos */ }
  }
  return {};
}

export async function GET(request: Request) {
  try {
    const usuario = await obterUsuarioAutenticado();
    if (!usuario) return NextResponse.json({ erro: "Não autenticado." }, { status: 401 });
    if (!ehAdministrador(usuario)) {
      return NextResponse.json({ erro: "Somente administradores podem gerar etiquetas QR Code." }, { status: 403, headers: { "Cache-Control": "no-store" } });
    }

    const unidade = new URL(request.url).searchParams.get("unidade");
    if (unidade && !podeAcessarUnidade(usuario, unidade)) {
      return NextResponse.json({ erro: "Você não tem acesso a esta unidade." }, { status: 403 });
    }

    const unidades = unidade ? [unidade] : usuario.perfil === "admin" || usuario.unidade_id === "AMBOS"
      ? ["CE", "JP"] : [usuario.unidade_id];

    const placeholders = unidades.map(() => "?").join(", ");
    const [rows] = await pool.execute<Linha[]>(
      `SELECT id, qr_token, patrimonio, tipo, fabricante, modelo, mac_address,
              numero_serie, observacoes, unidade_id, localizacao, detalhes
       FROM equipamentos
       WHERE unidade_id IN (${placeholders})
       ORDER BY unidade_id, tipo, patrimonio`,
      unidades,
    );

    const resultado = [];
    for (const row of rows) {
      let token = row.qr_token;
      if (!token) {
        token = randomUUID();
        await pool.execute(
          "UPDATE equipamentos SET qr_token = ? WHERE id = ? AND qr_token IS NULL",
          [token, row.id],
        );
        const [atuais] = await pool.execute<(RowDataPacket & { qr_token: string })[]>(
          "SELECT qr_token FROM equipamentos WHERE id = ? LIMIT 1",
          [row.id],
        );
        token = atuais[0]?.qr_token ?? token;
      }
      const detalhes = detalhesObjeto(row.detalhes);
      resultado.push({
        id: String(row.id),
        idInterno: Number(row.id),
        token,
        patrimonio: row.patrimonio ?? "",
        numeroEtiqueta: String(detalhes.numeroEtiqueta ?? detalhes.numeroChromebook ?? ""),
        numeroSerie: row.numero_serie ?? "",
        tipo: row.tipo,
        fabricante: row.fabricante ?? "",
        modelo: row.modelo ?? "",
        mac: row.mac_address ?? (typeof detalhes.mac === "string" ? detalhes.mac : typeof detalhes.macAddress === "string" ? detalhes.macAddress : typeof detalhes.mac_address === "string" ? detalhes.mac_address : typeof detalhes.enderecoMac === "string" ? detalhes.enderecoMac : ""),
        unidade: row.unidade_id,
        setor: typeof detalhes.setor === "string" ? detalhes.setor : row.localizacao ?? "",
        bloco: typeof detalhes.bloco === "string" ? detalhes.bloco : "",
        detalhes,
        busca: [row.id, row.patrimonio, row.tipo, row.fabricante, row.modelo, row.mac_address,
          row.numero_serie, row.observacoes, row.localizacao, row.unidade_id,
          ...Object.values(detalhes).map(valor => typeof valor === "string" || typeof valor === "number" ? String(valor) : "")]
          .filter(Boolean).join(" "),
      });
    }

    return NextResponse.json(resultado, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Erro ao carregar etiquetas:", error);
    return NextResponse.json(
      { erro: "Não foi possível carregar as etiquetas. Confira se a migração QR foi aplicada." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
