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

function texto(valor: unknown): string {
  return typeof valor === "string" || typeof valor === "number" ? String(valor) : "";
}

function data(valor: string | Date): string {
  if (valor instanceof Date) return valor.toISOString().slice(0, 10);
  return String(valor).slice(0, 10);
}

export async function GET(_request: Request, context: { params: Promise<{ token: string }> }) {
  try {
    const usuario = await obterUsuarioAutenticado();
    if (!usuario) return NextResponse.json({ erro: "Faça login para acessar os detalhes administrativos." }, { status: 401, headers: { "Cache-Control": "no-store" } });
    if (!ehAdministrador(usuario)) return NextResponse.json({ erro: "Somente administradores podem acessar os detalhes técnicos e o histórico." }, { status: 403, headers: { "Cache-Control": "no-store" } });

    const { token } = await context.params;
    if (!/^[0-9a-f-]{36}$/i.test(token)) return NextResponse.json({ erro: "QR Code inválido." }, { status: 404, headers: { "Cache-Control": "no-store" } });

    const [equipamentos] = await pool.execute<(RowDataPacket & {
      id: string; unidade_id: "CE" | "JP"; patrimonio: string | null; tipo: string;
      fabricante: string | null; modelo: string | null; numero_serie: string | null;
      mac_address: string | null; localizacao: string | null; status: string;
      observacoes: string | null; detalhes: unknown;
    })[]>(
      `SELECT id, unidade_id, patrimonio, tipo, fabricante, modelo, numero_serie,
              mac_address, localizacao, status, observacoes, detalhes
       FROM equipamentos WHERE qr_token = ? LIMIT 1`,
      [token],
    );
    const equipamento = equipamentos[0];
    if (!equipamento || !podeAcessarUnidade(usuario, equipamento.unidade_id)) {
      return NextResponse.json({ erro: "Equipamento não encontrado." }, { status: 404, headers: { "Cache-Control": "no-store" } });
    }

    const [historico] = await pool.execute<(RowDataPacket & {
      id: string; tipo: string; categoria: string | null; data_ocorrencia: string | Date;
      descricao: string; observacao: string | null; quem_realizou: string | null;
      destino_reparo: string | null; resultado: string | null; status_final: string | null;
    })[]>(
      `SELECT id, tipo, categoria, data_ocorrencia, descricao, observacao,
              quem_realizou, destino_reparo, resultado, status_final
       FROM historico_equipamentos
       WHERE equipamento_id = ?
       ORDER BY data_ocorrencia DESC, created_at DESC`,
      [equipamento.id],
    );

    const detalhes = detalhesObjeto(equipamento.detalhes);
    const ip = detalhes.ip ?? detalhes.ipAddress ?? detalhes.enderecoIp ?? detalhes.endereco_ip ?? "";
    const mac = equipamento.mac_address ?? texto(detalhes.macAddress ?? detalhes.mac);

    return NextResponse.json({
      equipamento: {
        ip: texto(ip),
        mac,
        numeroSerie: equipamento.numero_serie ?? "",
        bloco: texto(detalhes.bloco),
        localizacao: equipamento.localizacao ?? "",
        observacoes: equipamento.observacoes ?? "",
      },
      historico: historico.map(registro => ({
        id: registro.id,
        tipo: registro.tipo === "ocorrencia" ? "manutencao" : registro.tipo,
        categoria: registro.categoria ?? "",
        data: data(registro.data_ocorrencia),
        descricao: registro.descricao,
        observacao: registro.observacao ?? "",
        quemRealizou: registro.quem_realizou ?? "",
        destinoReparo: registro.destino_reparo ?? "",
        resultado: registro.resultado ?? "",
        statusFinal: registro.status_final ?? "",
      })),
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Erro ao consultar detalhes administrativos do QR:", error);
    return NextResponse.json({ erro: "Não foi possível carregar os detalhes administrativos." }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}
