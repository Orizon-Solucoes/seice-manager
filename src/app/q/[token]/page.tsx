"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";

type DadosPublicos = {
  unidade: string; patrimonio: string; tipo: string; fabricante: string;
  modelo: string; nome: string; numeroSerie: string; localizacao: string;
  setor: string; status: string;
};
type RegistroHistorico = {
  id: string; tipo: string; categoria: string; data: string; descricao: string;
  observacao: string; quemRealizou: string; destinoReparo: string;
  resultado: string; statusFinal: string;
};
type DadosAdmin = {
  equipamento: { ip: string; mac: string; numeroSerie: string; bloco: string; localizacao: string; observacoes: string };
  historico: RegistroHistorico[];
};

const nomesStatus: Record<string, string> = {
  "em-uso": "Em uso", disponivel: "Disponível", reserva: "Reserva",
  "em-reparo": "Em reparo", inativo: "Inativo", "para-descarte": "Para descarte",
};
const nomesTipo: Record<string, string> = {
  chromebook: "Chromebook", notebook: "Notebook", projetor: "Projetor",
  catraca: "Catraca", impressora: "Impressora", "access-point": "Access Point",
};
const nomesHistorico: Record<string, string> = {
  manutencao: "Manutenção", "reposicao-de-peca": "Reposição de peça",
  "envio-para-reparo": "Envio para reparo", "retorno-de-reparo": "Retorno de reparo",
};

async function buscarDadosAdministrativos(token: string) {
  return fetch(`/api/etiquetas/${encodeURIComponent(token)}/admin`, { cache: "no-store", credentials: "same-origin" });
}

export default function ConsultaQrPage() {
  const params = useParams<{ token: string }>();
  const [dados, setDados] = useState<DadosPublicos | null>(null);
  const [admin, setAdmin] = useState<DadosAdmin | null>(null);
  const [erro, setErro] = useState("");
  const [erroAdmin, setErroAdmin] = useState("");
  const [carregando, setCarregando] = useState(true);
  const [carregandoAdmin, setCarregandoAdmin] = useState(false);

  async function abrirAreaAdministrativa() {
    setCarregandoAdmin(true);
    setErroAdmin("");
    try {
      const resposta = await buscarDadosAdministrativos(params.token);
      const json = await resposta.json();
      if (resposta.status === 401) {
        const retorno = `/q/${encodeURIComponent(params.token)}?admin=1`;
        window.location.assign(`/login?returnTo=${encodeURIComponent(retorno)}`);
        return;
      }
      if (!resposta.ok) throw new Error(json.erro || "Acesso administrativo não autorizado.");
      setAdmin(json as DadosAdmin);
    } catch (error) {
      setErroAdmin(error instanceof Error ? error.message : "Não foi possível carregar os dados administrativos.");
    } finally {
      setCarregandoAdmin(false);
    }
  }

  useEffect(() => {
    let ativo = true;
    async function carregar() {
      try {
        const resposta = await fetch(`/api/etiquetas/${encodeURIComponent(params.token)}`, { cache: "no-store" });
        const json = await resposta.json();
        if (!resposta.ok) throw new Error(json.erro || "Equipamento não encontrado.");
        if (ativo) setDados(json as DadosPublicos);
        if (ativo) {
          // Se já houver uma sessão de administrador, libera os detalhes automaticamente.
          // Sessão ausente ou perfil comum mantém a consulta básica sem exibir erro.
          const respostaAdmin = await buscarDadosAdministrativos(params.token);
          if (respostaAdmin.ok) {
            const dadosAdmin = await respostaAdmin.json();
            if (ativo) setAdmin(dadosAdmin as DadosAdmin);
          }
        }
      } catch (error) {
        if (ativo) setErro(error instanceof Error ? error.message : "Falha ao consultar QR Code.");
      } finally {
        if (ativo) setCarregando(false);
      }
    }
    void carregar();
    return () => { ativo = false; };
  }, [params.token]);

  return (
    <main className="min-h-screen bg-[#f3f5f7] px-4 py-8 dark:bg-[#20262d]">
      <section className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-[#394653] dark:bg-[#29333e] sm:p-8">
        <p className="text-xs font-bold uppercase tracking-[.14em] text-[#64819b] dark:text-[#a9c5df]">SEICE Manager · Patrimônio</p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#172b43] dark:text-[#eef4ed]">Consulta de equipamento</h1>
        {carregando ? <p className="mt-6 text-sm text-slate-500 dark:text-slate-400">Carregando...</p> : erro ? (
          <p role="alert" className="mt-6 rounded-xl bg-red-50 p-4 text-sm text-red-800">{erro}</p>
        ) : dados && <>
          <div className="mt-6 rounded-xl border border-slate-200 p-5 dark:border-[#465361]">
            <p className="text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">Unidade {dados.unidade}</p>
            <h2 className="mt-1 text-xl font-bold text-[#172b43] dark:text-[#eef4ed]">{dados.nome || [nomesTipo[dados.tipo] ?? dados.tipo, dados.fabricante, dados.modelo].filter(Boolean).join(" ")}</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div><p className="text-xs text-slate-500 dark:text-slate-400">Patrimônio</p><p className="text-sm font-semibold">{dados.patrimonio || "Não informado"}</p></div>
              <div><p className="text-xs text-slate-500 dark:text-slate-400">Número de série</p><p className="break-all text-sm font-semibold">{dados.numeroSerie || "Não informado"}</p></div>
              <div><p className="text-xs text-slate-500 dark:text-slate-400">Localização</p><p className="text-sm font-semibold">{dados.localizacao || "Não informada"}</p></div>
              <div><p className="text-xs text-slate-500 dark:text-slate-400">Setor</p><p className="text-sm font-semibold">{dados.setor || "Não informado"}</p></div>
              <div><p className="text-xs text-slate-500 dark:text-slate-400">Status</p><p className="text-sm font-semibold">{nomesStatus[dados.status] ?? dados.status}</p></div>
            </div>
          </div>

          <div className="mt-5">
            {!admin && <button type="button" onClick={abrirAreaAdministrativa} disabled={carregandoAdmin} className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#173b5e] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0b2545] disabled:opacity-60 dark:bg-[#dce8f2] dark:text-[#10253b] dark:hover:bg-white">
              {carregandoAdmin ? "Verificando acesso..." : "Entrar como administrador"}
            </button>}
            {admin && <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">Acesso administrativo liberado</p>}
            {erroAdmin && <p role="alert" className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">{erroAdmin}</p>}
          </div>

          {admin && <>
            <div className="mt-6 border-t border-slate-200 pt-5 dark:border-[#465361]">
              <h2 className="text-lg font-bold">Detalhes técnicos</h2>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {[
                  ["Endereço IP", admin.equipamento.ip],
                  ["Endereço MAC", admin.equipamento.mac],
                  ["Número de série", admin.equipamento.numeroSerie],
                  ["Bloco", admin.equipamento.bloco],
                  ["Localização", admin.equipamento.localizacao],
                ].filter(([, valor]) => valor).map(([rotulo, valor]) => (
                  <div key={rotulo}><p className="text-xs text-slate-500 dark:text-slate-400">{rotulo}</p><p className="break-all text-sm font-semibold">{valor}</p></div>
                ))}
              </div>
              {admin.equipamento.observacoes && <div className="mt-4"><p className="text-xs text-slate-500 dark:text-slate-400">Observações técnicas</p><p className="mt-1 whitespace-pre-wrap text-sm">{admin.equipamento.observacoes}</p></div>}
            </div>

            <div className="mt-6 border-t border-slate-200 pt-5 dark:border-[#465361]">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-lg font-bold">Histórico de manutenções e reparos</h2>
                <span className="text-xs text-slate-500 dark:text-slate-400">{admin.historico.length} registro(s)</span>
              </div>
              {admin.historico.length ? <div className="mt-4 space-y-3">
                {admin.historico.map(registro => (
                  <article key={registro.id} className="rounded-xl border border-slate-200 p-4 dark:border-[#465361]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-bold">{nomesHistorico[registro.tipo] ?? registro.tipo}</h3>
                      <time className="text-xs text-slate-500 dark:text-slate-400">{new Date(`${registro.data}T12:00:00`).toLocaleDateString("pt-BR")}</time>
                    </div>
                    {registro.categoria && <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{registro.categoria}</p>}
                    <p className="mt-3 whitespace-pre-wrap text-sm">{registro.descricao}</p>
                    {registro.quemRealizou && <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Responsável: {registro.quemRealizou}</p>}
                    {registro.destinoReparo && <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Assistência: {registro.destinoReparo}</p>}
                    {registro.resultado && <p className="mt-2 whitespace-pre-wrap text-sm">Resultado: {registro.resultado}</p>}
                    {registro.statusFinal && <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Status após reparo: {nomesStatus[registro.statusFinal] ?? registro.statusFinal}</p>}
                    {registro.observacao && <p className="mt-2 whitespace-pre-wrap text-sm text-slate-600 dark:text-slate-300">{registro.observacao}</p>}
                  </article>
                ))}
              </div> : <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-500 dark:bg-[#202a34] dark:text-slate-400">Nenhuma manutenção ou reparo registrado.</p>}
            </div>
          </>}
        </>}
      </section>
    </main>
  );
}
