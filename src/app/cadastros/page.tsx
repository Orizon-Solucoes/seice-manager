"use client";

import Link from "next/link";

const opcoes = [
  { titulo: "Cadastrar equipamento", descricao: "Adicione Chromebook, notebook, projetor, catraca, impressora ou Access Point.", href: "/cadastros/equipamentos/novo", simbolo: "＋" },
  { titulo: "Cadastrar manutenção", descricao: "Registre um serviço realizado pela equipe interna da escola.", href: "/cadastros/historico/novo?tipo=manutencao", simbolo: "⚙" },
  { titulo: "Cadastrar envio ao reparo", descricao: "Registre o envio para uma assistência técnica externa.", href: "/cadastros/historico/novo?tipo=envio-para-reparo", simbolo: "↗" },
  { titulo: "Cadastrar retorno do reparo", descricao: "Informe o resultado, o custo final e o status após o retorno.", href: "/cadastros/historico/novo?tipo=retorno-de-reparo", simbolo: "↩" },
];

export default function CadastrosPage() {
  return (
    <div className="cadastros-page min-h-screen p-5 sm:p-8">
      <div className="mx-auto max-w-6xl">
        <p className="cadastro-eyebrow text-sm font-semibold uppercase tracking-[0.16em]">Atalhos</p>
        <h1 className="cadastro-heading mt-2 text-3xl font-bold">Cadastros</h1>
        <p className="cadastro-subheading mt-2">Escolha o que deseja registrar no SEICE Manager.</p>
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          {opcoes.map((opcao) => (
            <Link key={opcao.href} href={opcao.href} className="cadastro-card group rounded-2xl border p-6 shadow-sm transition hover:-translate-y-0.5">
              <div className="flex items-start gap-4">
                <span className="cadastro-icon flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-2xl font-semibold">{opcao.simbolo}</span>
                <div><h2 className="cadastro-card-title text-lg font-semibold">{opcao.titulo}</h2><p className="cadastro-card-description mt-2 text-sm leading-6">{opcao.descricao}</p><span className="cadastro-card-action mt-4 inline-block text-sm font-semibold">Abrir cadastro →</span></div>
              </div>
            </Link>
          ))}
          <Link href="/historico" className="cadastro-card rounded-2xl border p-6 shadow-sm transition hover:-translate-y-0.5">
            <div className="flex items-start gap-4"><span className="cadastro-icon flex h-12 w-12 items-center justify-center rounded-xl text-2xl">◷</span><div><h2 className="cadastro-card-title text-lg font-semibold">Consultar histórico</h2><p className="cadastro-card-description mt-2 text-sm leading-6">Consulte manutenções, trocas de peças e reparos de todas as categorias.</p><span className="cadastro-card-action mt-4 inline-block text-sm font-semibold">Ver histórico →</span></div></div>
          </Link>
        </div>
      </div>
    </div>
  );
}
