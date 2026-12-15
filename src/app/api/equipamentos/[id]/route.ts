
import type { PoolConnection, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import {
  ehAdministrador,
  obterUsuarioAutenticado,
  podeAcessarUnidade,
  type UsuarioAutenticado,
} from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TIPOS = [
  "chromebook",
  "notebook",
  "projetor",
  "catraca",
  "impressora",
  "access-point",
] as const;

const STATUS = [
  "disponivel",
  "em-uso",
  "em-reparo",
  "reserva",
  "inativo",
  "para-descarte",
] as const;

type TipoEquipamento = (typeof TIPOS)[number];
type StatusEquipamento = (typeof STATUS)[number];

const PREFIXOS_PATRIMONIO: Record<TipoEquipamento, string> = {
  chromebook: "CHROME", notebook: "NOTE", projetor: "PROJ",
  catraca: "CATRACA", impressora: "IMPRE", "access-point": "AP",
};

async function reservarProximoPatrimonio(conexao: PoolConnection, tipo: TipoEquipamento, unidade: string): Promise<string> {
  await conexao.execute("INSERT INTO sequencias_patrimonio (tipo, unidade_id, ultimo_numero) VALUES (?, ?, 0) ON DUPLICATE KEY UPDATE ultimo_numero = ultimo_numero", [tipo, unidade]);
  await conexao.execute("UPDATE sequencias_patrimonio SET ultimo_numero = LAST_INSERT_ID(ultimo_numero + 1) WHERE tipo = ? AND unidade_id = ?", [tipo, unidade]);
  const [rows] = await conexao.execute<(RowDataPacket & { numero: number | string })[]>("SELECT LAST_INSERT_ID() AS numero");
  const numero = Number(rows[0]?.numero);
  if (!Number.isSafeInteger(numero) || numero < 1) throw new Error("Não foi possível reservar o próximo patrimônio.");
  return PREFIXOS_PATRIMONIO[tipo] + "-" + unidade + "-" + String(numero).padStart(3, "0");
}

async function atualizarSequenciaPatrimonioManual(conexao: PoolConnection, tipo: TipoEquipamento, unidade: string, numero: number): Promise<void> {
  await conexao.execute("INSERT INTO sequencias_patrimonio (tipo, unidade_id, ultimo_numero) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE ultimo_numero = GREATEST(ultimo_numero, VALUES(ultimo_numero))", [tipo, unidade, numero]);
}

type EquipamentoRow = RowDataPacket & {
  id: string;
  unidade_id: string;
  tipo: string;
};

type ResultadoAutenticacao =
  | { usuario: UsuarioAutenticado; erro: null }
  | { usuario: null; erro: NextResponse };

function erroJson(mensagem: string, status: number) {
  return NextResponse.json(
    { erro: mensagem },
    {
      status,
      headers: { "Cache-Control": "no-store" },
    },
  );
}

async function verificarAutenticacao(): Promise<ResultadoAutenticacao> {
  try {
    const usuario = await obterUsuarioAutenticado();

    if (!usuario) {
      return {
        usuario: null,
        erro: erroJson("Não autenticado.", 401),
      };
    }

    return { usuario, erro: null };
  } catch (erro) {
    console.error("Erro ao verificar autenticação:", erro);

    return {
      usuario: null,
      erro: erroJson("Não foi possível verificar a sessão.", 500),
    };
  }
}

function texto(valor: unknown): string {
  return typeof valor === "string" || typeof valor === "number"
    ? String(valor).trim()
    : "";
}

function detalhesValidos(valor: unknown): Record<string, unknown> {
  return valor &&
    typeof valor === "object" &&
    !Array.isArray(valor)
    ? (valor as Record<string, unknown>)
    : {};
}

async function obterEquipamentoPermitido(
  id: string,
  usuario: UsuarioAutenticado,
): Promise<EquipamentoRow | null> {
  const [rows] = await pool.execute<EquipamentoRow[]>(
    `
      SELECT id, unidade_id, tipo
      FROM equipamentos
      WHERE id = ?
      LIMIT 1
    `,
    [id],
  );

  const equipamento = rows[0];

  if (!equipamento) {
    return null;
  }

  if (!podeAcessarUnidade(usuario, equipamento.unidade_id)) {
    // Retornamos null para não revelar se o ID existe em outra unidade.
    return null;
  }

  return equipamento;
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const autenticacao = await verificarAutenticacao();

  if (autenticacao.erro) {
    return autenticacao.erro;
  }

  const usuario = autenticacao.usuario;
  const { id } = await context.params;

  try {
    const equipamento = await obterEquipamentoPermitido(id, usuario);

    if (!equipamento) {
      return erroJson("Equipamento não encontrado.", 404);
    }

    const entrada: unknown = await request.json();

    if (!entrada || typeof entrada !== "object" || Array.isArray(entrada)) {
      return erroJson("Os dados enviados são inválidos.", 400);
    }

    const body = entrada as Record<string, unknown>;

    let patrimonio = texto(body.patrimonio) || null;
    const tipo = texto(body.tipo);
    const fabricante = texto(body.fabricante) || null;
    const modelo = texto(body.modelo) || null;
    let numeroSerie = texto(body.numeroSerie) || null;
    const localizacao = texto(body.localizacao) || null;
    const status = texto(body.status);
    let observacoes = texto(body.observacoes) || null;
    let detalhes = detalhesValidos(body.detalhes);

    if (!ehAdministrador(usuario)) {
      const [atuais] = await pool.execute<(RowDataPacket & { numero_serie: string | null; observacoes: string | null; detalhes: unknown })[]>(
        "SELECT numero_serie, observacoes, detalhes FROM equipamentos WHERE id = ? LIMIT 1",
        [id],
      );
      const atual = atuais[0];
      if (atual) {
        numeroSerie = atual.numero_serie;
        observacoes = atual.observacoes;
        let detalhesAtuais: Record<string, unknown> = {};
        if (atual.detalhes && typeof atual.detalhes === "object" && !Array.isArray(atual.detalhes)) detalhesAtuais = atual.detalhes as Record<string, unknown>;
        else if (typeof atual.detalhes === "string") {
          try { const parsed: unknown = JSON.parse(atual.detalhes); if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) detalhesAtuais = parsed as Record<string, unknown>; } catch { /* mantém campos disponíveis */ }
        }
        const sensiveis = /mac|ip|serie|serial|observ|bloco|rack|senha|password/i;
        detalhes = { ...detalhes, ...Object.fromEntries(Object.entries(detalhesAtuais).filter(([chave]) => sensiveis.test(chave))) };
      }
    }

    if (!TIPOS.includes(tipo as TipoEquipamento)) {
      return erroJson("Selecione um tipo de equipamento válido.", 400);
    }

    if (!patrimonio && tipo === equipamento.tipo) {
      return erroJson("O patrimônio é obrigatório. Informe um código no padrão da unidade.", 400);
    }

    const statusChromebook = ["em-uso", "disponivel", "reserva", "para-descarte"];
    if (
      !STATUS.includes(status as StatusEquipamento) ||
      (tipo === "chromebook" && !statusChromebook.includes(status))
    ) {
      return erroJson("Selecione um status válido para este equipamento.", 400);
    }

    const limites: [string, string | null, number][] = [
      ["patrimônio", patrimonio, 100],
      ["fabricante", fabricante, 150],
      ["modelo", modelo, 150],
      ["número de série", numeroSerie, 150],
      ["localização", localizacao, 150],
    ];

    for (const [nome, valor, limite] of limites) {
      if (valor && valor.length > limite) {
        return erroJson(
          `O campo ${nome} ultrapassa ${limite} caracteres.`,
          400,
        );
      }
    }

    if (observacoes && observacoes.length > 60000) {
      return erroJson("As observações ultrapassam o tamanho permitido.", 400);
    }

    const prefixo = PREFIXOS_PATRIMONIO[tipo as TipoEquipamento];
    const padraoPatrimonio = new RegExp("^" + prefixo + "-" + equipamento.unidade_id + "-[0-9]{3,}$", "i");
    if (patrimonio && !padraoPatrimonio.test(patrimonio)) {
      if (tipo !== equipamento.tipo) patrimonio = null;
      else return erroJson("Use o padrão " + prefixo + "-" + equipamento.unidade_id + "-001 para o patrimônio.", 400);
    } else if (patrimonio) {
      patrimonio = patrimonio.toUpperCase();
    }

    const conexao = await pool.getConnection();
    let transacaoIniciada = false;
    try {
      await conexao.beginTransaction();
      transacaoIniciada = true;
      if (tipo !== equipamento.tipo && !patrimonio) {
        patrimonio = await reservarProximoPatrimonio(conexao, tipo as TipoEquipamento, equipamento.unidade_id);
      } else if (patrimonio) {
        const numeroManual = Number(patrimonio.split("-").pop());
        await atualizarSequenciaPatrimonioManual(conexao, tipo as TipoEquipamento, equipamento.unidade_id, numeroManual);
      }
      if (patrimonio) {
        const [duplicados] = await conexao.execute<RowDataPacket[]>(
          "SELECT id FROM equipamentos WHERE unidade_id = ? AND patrimonio = ? AND id <> ? LIMIT 1",
          [equipamento.unidade_id, patrimonio, id],
        );
        if (duplicados.length > 0) {
          await conexao.rollback();
          transacaoIniciada = false;
          return erroJson("Já existe um equipamento com esse patrimônio nesta unidade.", 409);
        }
      }
      const [resultado] = await conexao.execute<ResultSetHeader>(
        "UPDATE equipamentos SET patrimonio = ?, tipo = ?, fabricante = ?, modelo = ?, numero_serie = ?, localizacao = ?, status = ?, observacoes = ?, detalhes = ? WHERE id = ? AND unidade_id = ?",
        [patrimonio, tipo, fabricante, modelo, numeroSerie, localizacao, status, observacoes, JSON.stringify(detalhes), id, equipamento.unidade_id],
      );
      if (resultado.affectedRows === 0) {
        const [atuais] = await conexao.execute<EquipamentoRow[]>(
          "SELECT id, unidade_id, tipo FROM equipamentos WHERE id = ? AND unidade_id = ? LIMIT 1",
          [id, equipamento.unidade_id],
        );
        if (!atuais.length) {
          await conexao.rollback();
          transacaoIniciada = false;
          return erroJson("Equipamento não encontrado.", 404);
        }
      }
      await conexao.commit();
      transacaoIniciada = false;
    } catch (erroInterno) {
      if (transacaoIniciada) { try { await conexao.rollback(); } catch { /* transação já encerrada */ } }
      throw erroInterno;
    } finally {
      conexao.release();
    }

    return NextResponse.json(
      { sucesso: true, id },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (erro) {
    const erroBanco = erro as { code?: string };

    if (erroBanco.code === "ER_DUP_ENTRY") {
      return erroJson(
        "Já existe um equipamento com esse patrimônio nesta unidade.",
        409,
      );
    }

    console.error("Erro ao editar equipamento:", erro);

    return erroJson(
      "Não foi possível salvar as alterações do equipamento.",
      500,
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const autenticacao = await verificarAutenticacao();
  if (autenticacao.erro) return autenticacao.erro;

  const usuario = autenticacao.usuario;
  const { id } = await context.params;
  let conexao: Awaited<ReturnType<typeof pool.getConnection>> | null = null;
  let transacaoIniciada = false;

  try {
    const permitido = await obterEquipamentoPermitido(id, usuario);
    if (!permitido) return erroJson("Equipamento não encontrado.", 404);

    conexao = await pool.getConnection();
    await conexao.beginTransaction();
    transacaoIniciada = true;

    const [equipamentos] = await conexao.execute<
      (RowDataPacket & { id: string; unidade_id: string })[]
    >(
      "SELECT id, unidade_id FROM equipamentos WHERE id = ? FOR UPDATE",
      [id],
    );
    const equipamento = equipamentos[0];

    if (!equipamento || equipamento.unidade_id !== permitido.unidade_id) {
      await conexao.rollback();
      transacaoIniciada = false;
      return erroJson("Equipamento não encontrado.", 404);
    }

    if (!podeAcessarUnidade(usuario, equipamento.unidade_id)) {
      await conexao.rollback();
      transacaoIniciada = false;
      return erroJson("Você não tem permissão para excluir este equipamento.", 403);
    }

    const [historicos] = await conexao.execute<
      (RowDataPacket & { total: number })[]
    >(
      "SELECT COUNT(*) AS total FROM historico_equipamentos WHERE equipamento_id = ?",
      [id],
    );

    if (Number(historicos[0]?.total ?? 0) > 0) {
      await conexao.rollback();
      transacaoIniciada = false;
      return erroJson(
        "Este equipamento possui histórico vinculado e não pode ser excluído. Preserve os registros e altere o status para Inativo, se necessário.",
        409,
      );
    }

    const [resultado] = await conexao.execute<ResultSetHeader>(
      "DELETE FROM equipamentos WHERE id = ? AND unidade_id = ?",
      [id, equipamento.unidade_id],
    );

    if (resultado.affectedRows === 0) {
      await conexao.rollback();
      transacaoIniciada = false;
      return erroJson("Equipamento não encontrado.", 404);
    }

    await conexao.commit();
    transacaoIniciada = false;

    return NextResponse.json(
      { sucesso: true, id },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (erro) {
    if (conexao && transacaoIniciada) {
      try { await conexao.rollback(); } catch { /* transação já encerrada */ }
    }
    console.error("Erro ao excluir equipamento:", erro);
    return erroJson("Não foi possível excluir o equipamento.", 500);
  } finally {
    conexao?.release();
  }
}
