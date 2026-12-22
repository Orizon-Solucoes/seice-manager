"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import ThemeToggle from "@/components/ThemeToggle";
import { useUnidade, type UnidadeId } from "@/components/UnidadeProvider";

type ItemLink = { href: string; label: string; icon: string; active: boolean };

function Icone({ nome }: { nome: string }) {
  const desenho: Record<string, ReactNode> = {
    home: <><path d="m3 10 9-7 9 7" /><path d="M5 9v11h14V9M9 20v-6h6v6" /></>,
    boxes: <><path d="m12 3 9 5-9 5-9-5 9-5Z" /><path d="m3 8 9 5 9-5M3 8v9l9 5 9-5V8M12 13v9" /></>,
    laptop: <><rect x="4" y="4" width="16" height="12" rx="1.5" /><path d="M2 20h20l-2-4H4l-2 4Z" /></>,
    desktop: <><rect x="3" y="4" width="18" height="13" rx="1.5" /><path d="M12 17v4m-4 0h8" /></>,
    projector: <><rect x="3" y="7" width="18" height="10" rx="2" /><circle cx="8" cy="12" r="2" /><path d="M16 10h2m-2 4h2M7 17v2m10-2v2" /></>,
    gate: <><path d="M4 21V4h16v17M8 4v17m8-17v17M2 21h20" /><path d="M10 9h4" /></>,
    printer: <><path d="M6 8V3h12v5M6 17H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" /><path d="M6 14h12v7H6zM18 11h.01" /></>,
    wifi: <><path d="M5 9a11 11 0 0 1 14 0M8 12a6.5 6.5 0 0 1 8 0m-5 4a2 2 0 0 1 2 0" /><circle cx="12" cy="19" r="1" /></>,
    tools: <><path d="m14 7 3-3 3 3-3 3M4 20l9-9m-2-6a5 5 0 0 0 6 6L9 19a2 2 0 0 1-3-3l8-8a5 5 0 0 0-6-6" /></>,
    history: <><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5m4-1v5l3 2" /></>,
    tag: <><path d="M20 13 13 20 3 10V4h6l11 9Z" /><circle cx="7.5" cy="7.5" r="1" /></>,
    settings: <><circle cx="12" cy="12" r="3" /><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.6a8 8 0 0 1-1.5.9L16 21h-8l-.3-2.1a8 8 0 0 1-1.5-.9l-1.7.6-1.4-2.4 1.4-1.1a7 7 0 0 1 0-1.8l-1.4-1.1 1.4-2.4 1.7.6a8 8 0 0 1 1.5-.9L8 3h8l.3 2.1a8 8 0 0 1 1.5.9l1.7-.6 1.4 2.4-1.4 1.1a7 7 0 0 1 0 1.8l1.4 1.1-1.4 2.4-1.7-.6" transform="translate(0 0) scale(.9) translate(1.3 1.2)" /></>,
    plus: <><path d="M12 5v14M5 12h14" /></>,
    chart: <><path d="M4 19V5m0 14h17" /><path d="m7 15 4-4 3 2 5-6" /></>,
    users: <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="10" cy="7" r="4" /><path d="M20 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8" /></>,
    key: <><circle cx="8" cy="15" r="4" /><path d="m11 12 9-9m-3 3 3 3m-6 0 3 3" /></>,
    logout: <><path d="M10 17l5-5-5-5m5 5H3" /><path d="M12 3h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7" /></>,
  };
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="h-[17px] w-[17px] shrink-0">{desenho[nome] || desenho.boxes}</svg>;
}

export default function Sidebar({ mobileOpen, onClose }: { mobileOpen: boolean; onClose: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const { unidadeAtiva, setUnidadeAtiva, podeAlternarUnidade, unidadeCarregada, usuario } = useUnidade();
  const nome = usuario.nome || "Usuário";
  const perfil = usuario.perfil || "usuario";
  const [saindo, setSaindo] = useState(false);
  const [erro, setErro] = useState("");

  const podeGerenciarUsuarios = perfil === "admin";
  const grupos: { titulo: string; links: ItemLink[] }[] = [
    { titulo: "Início", links: [{ href: "/", label: "Visão geral", icon: "home", active: pathname === "/" }] },
    { titulo: "Patrimônio", links: [
      { href: "/equipamentos", label: "Todos os equipamentos", icon: "boxes", active: pathname === "/equipamentos" },
      { href: "/chromebooks", label: "Chromebooks", icon: "laptop", active: pathname.startsWith("/chromebooks") },
      { href: "/notebooks", label: "Notebooks", icon: "laptop", active: pathname.startsWith("/notebooks") },
      { href: "/computadores", label: "Computadores", icon: "desktop", active: pathname.startsWith("/computadores") },
      { href: "/projetores", label: "Projetores", icon: "projector", active: pathname.startsWith("/projetores") },
      { href: "/catracas", label: "Catracas", icon: "gate", active: pathname.startsWith("/catracas") },
      { href: "/impressoras", label: "Impressoras", icon: "printer", active: pathname.startsWith("/impressoras") },
      { href: "/aps", label: "Access Points", icon: "wifi", active: pathname.startsWith("/aps") },
    ] },
    { titulo: "Serviços", links: [
      { href: "/em-reparo", label: "Em reparo", icon: "tools", active: pathname.startsWith("/em-reparo") },
      { href: "/historico", label: "Histórico de serviços", icon: "history", active: pathname.startsWith("/historico") },
    ] },
    { titulo: "Administração", links: [
      { href: "/etiquetas", label: "Etiquetas QR Code", icon: "tag", active: pathname === "/etiquetas" },
      ...(podeGerenciarUsuarios ? [{ href: "/etiquetas/configuracoes", label: "Modelos de etiquetas", icon: "settings", active: pathname.startsWith("/etiquetas/configuracoes") }] : []),
      { href: "/cadastros", label: "Cadastros", icon: "plus", active: pathname === "/cadastros" || pathname.startsWith("/cadastros/") },
      { href: "/relatorios/gastos", label: "Relatórios", icon: "chart", active: pathname.startsWith("/relatorios") },
      ...(podeGerenciarUsuarios ? [{ href: "/usuarios", label: "Usuários", icon: "users", active: pathname.startsWith("/usuarios") }] : []),
    ] },
  ];

  function trocarUnidade(valor: string) {
    if (valor !== "CE" && valor !== "JP") return;
    setUnidadeAtiva(valor as UnidadeId);
  }

  async function sair() {
    setErro("");
    setSaindo(true);
    try {
      const resposta = await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
      if (!resposta.ok) { setErro("Não foi possível sair. Tente novamente."); setSaindo(false); return; }
      router.replace("/login");
      router.refresh();
    } catch { setErro("Erro de conexão ao tentar sair."); setSaindo(false); }
  }

  const nomePerfil = perfil === "admin" ? "Administrador" : "Usuário";

  return (
    <aside id="navegacao-principal" aria-label="Menu principal" className={"fixed inset-y-0 left-0 z-50 flex h-dvh w-60 flex-col border-r transition-transform duration-200 md:translate-x-0 " + (mobileOpen ? "translate-x-0" : "-translate-x-full")}>
      <div className="border-b px-4 py-4">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white p-1.5">
            <img src="/logoseice.PNG" alt="Logo do Colégio SEICE" width={64} height={44} className="block h-full w-full object-contain" />
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-[14px] font-bold tracking-tight">SEICE Manager</h1>
            <p className="mt-1 truncate text-[10px] font-medium tracking-wide opacity-65">Gestão de tecnologia</p>
          </div>
        </div>
      </div>

      {podeAlternarUnidade && <div className="border-b px-4 py-3">
        <label htmlFor="seletor-unidade" className="mb-2 block px-1 text-[10px] font-semibold uppercase tracking-wider opacity-60">Unidade ativa</label>
        <div className="relative">
          <select id="seletor-unidade" value={unidadeAtiva} onChange={event => trocarUnidade(event.target.value)} disabled={!unidadeCarregada} className="min-h-10 w-full appearance-none rounded-lg border border-black/10 bg-black/[0.03] px-3 pr-9 text-xs font-semibold outline-none transition hover:bg-black/[0.06] focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 disabled:cursor-wait disabled:opacity-60 dark:border-white/10 dark:bg-white/[0.04] dark:hover:bg-white/[0.07]">
            <option className="text-black" value="CE">Campos Elíseos (CE)</option>
            <option className="text-black" value="JP">Jardim Primavera (JP)</option>
          </select>
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-60"><path d="m7 10 5 5 5-5" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </div>
      </div>}
      <nav aria-label="Navegação principal" className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-3 py-4">
        {grupos.map(grupo => <section key={grupo.titulo} aria-label={grupo.titulo}>
          <p className="mb-2 px-2 text-[10px] font-bold uppercase tracking-[.14em]">{grupo.titulo}</p>
          <div className="space-y-0.5">
            {grupo.links.map(item => <Link key={item.href} href={item.href} aria-current={item.active ? "page" : undefined} onClick={onClose} className={"group flex min-h-9 items-center gap-2.5 rounded-lg border px-2.5 py-1.5 text-[12px] font-semibold transition-colors " + (item.active ? "border-transparent" : "border-transparent")}>
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"><Icone nome={item.icon} /></span>
              <span className="min-w-0 flex-1 truncate">{item.label}</span>
              {item.active && <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full" />}
            </Link>)}
          </div>
        </section>)}
      </nav>

      <div className="border-t p-3">
        <div className="mb-2 flex items-center gap-2.5 rounded-lg border px-2.5 py-2">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold">{(nome.trim()[0] || "U").toUpperCase()}</div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-bold">{nome}</p>
            <p className="mt-0.5 text-[10px]">{nomePerfil}</p>
          </div>
        </div>
        {erro && <p role="alert" className="mb-2 rounded-lg px-3 py-2 text-xs">{erro}</p>}
        <div className="space-y-1">
          <Link href="/conta/senha" onClick={onClose} className="flex min-h-9 items-center gap-2.5 rounded-lg px-3 text-xs font-medium opacity-80 transition hover:bg-black/[0.05] hover:opacity-100 dark:hover:bg-white/[0.06]">
            <Icone nome="key" /> Alterar senha
          </Link>
          <button type="button" onClick={sair} disabled={saindo} title="Sair da conta" className="flex min-h-9 w-full items-center gap-2.5 rounded-lg px-3 text-xs font-medium opacity-80 transition hover:bg-black/[0.05] hover:opacity-100 disabled:opacity-50 dark:hover:bg-white/[0.06]">
            <Icone nome="logout" /> {saindo ? "Saindo..." : "Sair da conta"}
          </button>
        </div>
        <div className="mt-2"><ThemeToggle /></div>
      </div>
    </aside>
  );
}
