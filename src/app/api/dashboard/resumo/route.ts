import type { RowDataPacket } from "mysql2/promise";
import { NextResponse } from "next/server";
import {
  ehAdministrador,
  obterUsuarioAutenticado,
  podeAcessarUnidade,
} from "@/lib/auth";
import { pool } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Unidade = "CE" | "JP";
const unidadeValida = (valor: string | null): valor is Unidade =>
  valor === "CE" || valor === "JP";

function erroJson(mensagem: string, status = 400) {
  return NextResponse.json({ erro: mensagem }, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function GET(request: Request) {
  try {
    const usuario = await obterUsuarioAutenticado();
    if (!usuario) return erroJson("Não autenticado.", 401);

    const solicitada = new URL(request.url).searchParams.get("unidade");
    if (solicitada && !unidadeValida(solicitada)) {
      return erroJson("Selecione uma unidade válida: CE ou JP.", 400);
    }

    const unidadePadrao: Unidade =
      usuario.unidade_id === "JP" ? "JP" : "CE";
    if (solicitada && !podeAcessarUnidade(usuario, solicitada)) {
      return erroJson("Você não tem permissão para acessar esta unidade.", 403);
    }

    const unidade = solicitada || unidadePadrao;

    if (!podeAcessarUnidade(usuario, unidade)) {
      return erroJson("Você não tem permissão para acessar esta unidade.", 403);
    }

    const [inventarioResultado, totaisResultado] = await Promise.all([
      pool.execute<
        (RowDataPacket & { tipo: string; quantidade: number | string })[]
      >(
        "SELECT tipo, COUNT(*) AS quantidade FROM equipamentos WHERE unidade_id = ? GROUP BY tipo",
        [unidade],
      ),
      pool.execute<
        (RowDataPacket & { total: number | string; em_uso: number | string; em_reparo: number | string })[]
      >(
        "SELECT COUNT(*) AS total, COALESCE(SUM(status = 'em-uso'), 0) AS em_uso, COALESCE(SUM(status = 'em-reparo'), 0) AS em_reparo FROM equipamentos WHERE unidade_id = ?",
        [unidade],
      ),
    ]);
    const inventarioRows = inventarioResultado[0];
    const totaisRows = totaisResultado[0];

    const inventario = inventarioRows.map((row) => ({
      tipo: row.tipo,
      quantidade: Number(row.quantidade),
    }));
    const totais = totaisRows[0];

    let custoReparos = 0;
    let maioresGastos: {
      id: string; nome: string; tipo: string; modelo: string; total: number; reparos: number;
    }[] = [];
    let maisManutencoes: {
      id: string; nome: string; tipo: string; modelo: string; manutencoes: number;
    }[] = [];
    let atividadesRecentes: {
      id: string; equipamentoId: string; equipamento: {
        patrimonio: string; tipo: string; fabricante: string; modelo: string; localizacao: string;
      }; tipo: string; data: string; descricao: string; custo: number;
      destinoReparo: string; resultado: string;
    }[] = [];

    // O histórico contém informações técnicas e de reparos: só o admin recebe esses dados.
    if (ehAdministrador(usuario)) {
      const [
        custoRows,
        gastosRows,
        manutencoesRows,
        recentesRows,
      ] = await Promise.all([
        pool.execute<(RowDataPacket & { total: number | string | null })[]>(
          "SELECT COALESCE(SUM(h.custo), 0) AS total FROM historico_equipamentos h LEFT JOIN equipamentos e ON e.id = h.equipamento_id WHERE (e.unidade_id = ? OR e.unidade_id IS NULL) AND h.tipo = 'retorno-de-reparo'",
          [unidade],
        ),
        pool.execute<(RowDataPacket & { id: string | number; nome: string | null; tipo: string; fabricante: string | null; modelo: string | null; total: number | string; reparos: number | string })[]>(
          "SELECT e.id, e.patrimonio AS nome, e.tipo, e.fabricante, e.modelo, SUM(h.custo) AS total, COUNT(*) AS reparos FROM historico_equipamentos h INNER JOIN equipamentos e ON e.id = h.equipamento_id WHERE e.unidade_id = ? AND h.tipo = 'retorno-de-reparo' AND h.custo > 0 GROUP BY e.id, e.patrimonio, e.tipo, e.fabricante, e.modelo ORDER BY total DESC LIMIT 5",
          [unidade],
        ),
        pool.execute<(RowDataPacket & { id: string | number; nome: string | null; tipo: string; fabricante: string | null; modelo: string | null; manutencoes: number | string })[]>(
          "SELECT e.id, e.patrimonio AS nome, e.tipo, e.fabricante, e.modelo, COUNT(*) AS manutencoes FROM historico_equipamentos h INNER JOIN equipamentos e ON e.id = h.equipamento_id WHERE e.unidade_id = ? AND h.tipo = 'manutencao' GROUP BY e.id, e.patrimonio, e.tipo, e.fabricante, e.modelo ORDER BY manutencoes DESC, nome ASC LIMIT 5",
          [unidade],
        ),
        pool.execute<(RowDataPacket & { id: string; equipamento_id: number | string; patrimonio: string | null; equipamento_tipo: string | null; fabricante: string | null; modelo: string | null; localizacao: string | null; tipo: string; data_ocorrencia: string | Date; descricao: string; custo: number | string; destino_reparo: string | null; resultado: string | null })[]>(
          "SELECT h.id, h.equipamento_id, e.patrimonio, e.tipo AS equipamento_tipo, e.fabricante, e.modelo, e.localizacao, h.tipo, h.data_ocorrencia, h.descricao, h.custo, h.destino_reparo, h.resultado FROM historico_equipamentos h LEFT JOIN equipamentos e ON e.id = h.equipamento_id WHERE (e.unidade_id = ? OR e.unidade_id IS NULL) ORDER BY h.data_ocorrencia DESC, h.created_at DESC LIMIT 5",
          [unidade],
        ),
      ]);

      custoReparos = Number(custoRows[0][0]?.total ?? 0);
      maioresGastos = gastosRows[0].map((row) => ({
        id: String(row.id),
        nome: row.nome || String(row.id),
        tipo: row.tipo,
        modelo: [row.fabricante, row.modelo].filter(Boolean).join(" "),
        total: Number(row.total),
        reparos: Number(row.reparos),
      }));
      maisManutencoes = manutencoesRows[0].map((row) => ({
        id: String(row.id),
        nome: row.nome || String(row.id),
        tipo: row.tipo,
        modelo: [row.fabricante, row.modelo].filter(Boolean).join(" "),
        manutencoes: Number(row.manutencoes),
      }));
      atividadesRecentes = recentesRows[0].map((row) => ({
        id: row.id,
        equipamentoId: String(row.equipamento_id),
        equipamento: {
          patrimonio: row.patrimonio || "",
          tipo: row.equipamento_tipo || "",
          fabricante: row.fabricante || "",
          modelo: row.modelo || "",
          localizacao: row.localizacao || "",
        },
        tipo: row.tipo === "ocorrencia" ? "manutencao" : row.tipo,
        data: row.data_ocorrencia instanceof Date
          ? `${row.data_ocorrencia.getFullYear()}-${String(row.data_ocorrencia.getMonth() + 1).padStart(2, "0")}-${String(row.data_ocorrencia.getDate()).padStart(2, "0")}`
          : String(row.data_ocorrencia).slice(0, 10),
        descricao: row.descricao,
        custo: Number(row.custo ?? 0),
        destinoReparo: row.destino_reparo || "",
        resultado: row.resultado || "",
      }));
    }

    return NextResponse.json({
      unidade,
      totalEquipamentos: Number(totais?.total ?? 0),
      emUso: Number(totais?.em_uso ?? 0),
      emReparo: Number(totais?.em_reparo ?? 0),
      porTipo: inventario,
      custoReparos,
      maioresGastos,
      maisManutencoes,
      atividadesRecentes,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Erro ao carregar resumo do dashboard:", error);
    return erroJson("Não foi possível carregar o resumo do dashboard.", 500);
  }
}
