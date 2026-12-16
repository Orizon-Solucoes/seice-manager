
import type { RowDataPacket } from "mysql2/promise";
import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { analisarAnexo } from "@/lib/anexos";
import {
  obterUsuarioAutenticado,
  podeAcessarUnidade,
  ehAdministrador,
} from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type AnexoRow = RowDataPacket & {
  nome_arquivo: string;
  tipo_mime: string | null;
  conteudo_base64: string;
  unidade_id: string | null;
};

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const usuario = await obterUsuarioAutenticado();

    if (!usuario) {
      return NextResponse.json(
        { erro: "Não autenticado." },
        { status: 401 },
      );
    }

    const { id } = await context.params;

    if (!/^\d+$/.test(id)) {
      return NextResponse.json(
        { erro: "Anexo inválido." },
        { status: 400 },
      );
    }

    const [rows] = await pool.query<AnexoRow[]>(
      `SELECT
         a.nome_arquivo,
         a.tipo_mime,
         a.conteudo_base64,
         e.unidade_id
       FROM historico_equipamento_anexos a
       INNER JOIN historico_equipamentos h
         ON h.id = a.historico_id
       LEFT JOIN equipamentos e
         ON e.id = h.equipamento_id
       WHERE a.id = ?
       LIMIT 1`,
      [id],
    );

    const anexo = rows[0];

    // Não revela se um anexo de outra unidade existe.
    if (!anexo) {
      return NextResponse.json(
        { erro: "Anexo não encontrado." },
        { status: 404 },
      );
    }

    // O administrador geral pode acessar as duas unidades.
    // Os demais usuários só acessam anexos da própria unidade.
    if (anexo.unidade_id ? !podeAcessarUnidade(usuario, anexo.unidade_id) : !ehAdministrador(usuario)) {
      return NextResponse.json({ erro: "Anexo não encontrado." }, { status: 404 });
    }

    const arquivo = analisarAnexo(anexo.conteudo_base64);
    if (!arquivo) {
      return NextResponse.json(
        { erro: "O conteúdo do anexo é inválido." },
        { status: 422, headers: { "Cache-Control": "no-store" } },
      );
    }

    // Apenas imagens raster e PDF identificados pelo conteúdo podem abrir inline.
    // HTML, SVG, scripts e formatos desconhecidos são sempre baixados como binário.
    const podeAbrirInline =
      arquivo.tipoMime.startsWith("image/") ||
      arquivo.tipoMime === "application/pdf";
    const nomeSeguro = anexo.nome_arquivo.replace(/[\r\n"]/g, "_");

    return new Response(new Uint8Array(arquivo.bytes), {
      status: 200,
      headers: {
        "Content-Type": arquivo.tipoMime,
        "Content-Length": String(arquivo.tamanhoBytes),
        "Content-Disposition": `${podeAbrirInline ? "inline" : "attachment"}; filename="${nomeSeguro}"; filename*=UTF-8''${encodeURIComponent(anexo.nome_arquivo)}`,
        "X-Content-Type-Options": "nosniff",
        "Cross-Origin-Resource-Policy": "same-origin",
        "Referrer-Policy": "no-referrer",
        "Cache-Control": "private, no-store",
      },
    });
  } catch (erro) {
    console.error("Erro ao abrir anexo do histórico:", erro);

    return NextResponse.json(
      { erro: "Não foi possível abrir o anexo." },
      { status: 500 },
    );
  }
}
