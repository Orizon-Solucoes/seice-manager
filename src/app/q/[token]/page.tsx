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

export default function ConsultaQrPage() {
  const params = useParams<{ token: string }>();
  const [dados, setDados] = useState<DadosPublicos | null>(null);
  const [admin, setAdmin] = useState<DadosAdmin | null>(null);
  const [erro, setErro] = useState("");
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    let ativo = true;

    async function carregar() {
      try {
        const urlAdmin = `/api/etiquetas/${encodeURIComponent(params.token)}/admin`;
        const respostaAdmin = await fetch(urlAdmin, {
          cache: "no-store",
          credentials: "same-origin",
        });

        if (respostaAdmin.status === 401) {
          const retorno = `/q/${encodeURIComponent(params.token)}`;
          window.location.replace(`/login?returnTo=${encodeURIComponent(retorno)}`);
          return;
        }

        const jsonAdmin = await respostaAdmin.json();
        if (respostaAdmin.status === 403) {
          throw new Error("Acesso restrito. Somente administradores podem consultar os dados deste equipamento.");
        }
        if (!respostaAdmin.ok) {
          throw new Error(jsonAdmin.erro || "Não foi possível consultar o equipamento.");
        }

        const respostaDados = await fetch(`/api/etiquetas/${encodeURIComponent(params.token)}`, {
          cache: "no-store",
          credentials: "same-origin",
        });
        const jsonDados = await respostaDados.json();
        if (!respostaDados.ok) {
          throw new Error(jsonDados.erro || "Não foi possível carregar os dados do equipamento.");
        }

        if (ativo) {
          setAdmin(jsonAdmin as DadosAdmin);
          setDados(jsonDados as DadosPublicos);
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

        {carregando ? (
          <p className="mt-6 text-sm text-slate-500 dark:text-slate-400">Verificando acesso...</p>
        ) : erro ? (
          <div role="alert" className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
            {erro}
          </div>
        ) : dados && admin && <>
          <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300">
            Acesso administrativo autorizado
          </div>

          <div className="mt-5 rounded-xl border border-slate-200 p-5 dark:border-[#465361]">
            <p className="text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">Unidade {dados.unidade}</p>
            <h2 className="mt-1 text-xl font-bold text-[#172b43] dark:text-[#eef4ed]">{dados.nome || [nomesTipo[dados.tipo] ?? dados.tipo, dados.fabricante, dados.modelo].filter(Boolean).join(" ")}</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div><p className="text-xs text-slate-500 dark:text-slate-400">Patrimônio</p><p className="text-sm font-semibold">{dados.patrimonio || "Não informado"}</p></div>
              <div><p className="text-xs text-slate-500 dark:text-slate-400">Fabricante / modelo</p><p className="text-sm font-semibold">{[dados.fabricante, dados.modelo].filter(Boolean).join(" ") || "Não informado"}</p></div>
              <div><p className="text-xs text-slate-500 dark:text-slate-400">Número de série</p><p className="break-all text-sm font-semibold">{admin.equipamento.numeroSerie || dados.numeroSerie || "Não informado"}</p></div>
              <div><p className="text-xs text-slate-500 dark:text-slate-400">Setor</p><p className="text-sm font-semibold">{dados.setor || "Não informado"}</p></div>
              <div><p className="text-xs text-slate-500 dark:text-slate-400">Status</p><p className="text-sm font-semibold">{nomesStatus[dados.status] ?? dados.status}</p></div>
            </div>
          </div>

          <div className="mt-6 border-t border-slate-200 pt-5 dark:border-[#465361]">
            <h2 className="text-lg font-bold">Dados técnicos</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {[
                ["Endereço IP", admin.equipamento.ip],
                ["Endereço MAC", admin.equipamento.mac],
                ["Bloco", admin.equipamento.bloco],
                ["Localização", admin.equipamento.localizacao || dados.localizacao],
              ].map(([rotulo, valor]) => (
                <div key={rotulo}><p className="text-xs text-slate-500 dark:text-slate-400">{rotulo}</p><p className="break-all text-sm font-semibold">{valor || "Não informado"}</p></div>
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
      </section>
    </main>
  );
}
