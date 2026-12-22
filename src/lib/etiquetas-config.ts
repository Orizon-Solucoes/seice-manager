export const CAMPOS_ETIQUETA = [
  { id: "nome", label: "Nome do equipamento", descricao: "Tipo, fabricante e modelo juntos." },
  { id: "patrimonio", label: "Patrimônio", descricao: "Número de identificação patrimonial." },
  { id: "numeroEtiqueta", label: "Número da etiqueta", descricao: "Número físico impresso ou colado no equipamento." },
  { id: "numeroSerie", label: "Número de série", descricao: "Número de série informado no cadastro do equipamento." },
  { id: "mac", label: "Endereço MAC", descricao: "Endereço MAC de rede cadastrado no equipamento." },
  { id: "setor", label: "Setor / localização", descricao: "Sala ou setor onde está instalado." },
  { id: "fabricante", label: "Fabricante", descricao: "Marca do equipamento." },
  { id: "modelo", label: "Modelo", descricao: "Modelo específico do equipamento." },
  { id: "identificador", label: "ID interno", descricao: "Identificador interno do cadastro." },
] as const;
export type CampoEtiquetaId = string;
export type ConfiguracaoEtiqueta = { campos: CampoEtiquetaId[]; rodape: string };
export const CONFIGURACAO_ETIQUETA_PADRAO: ConfiguracaoEtiqueta = { campos: ["nome", "patrimonio", "setor"], rodape: "EQUIPE DE TECNOLOGIA • COLÉGIO SEICE" };
export function normalizarTipoEtiqueta(tipo: string) { return tipo.trim().toLowerCase().replace(/\s+/g, "-"); }
export function nomeTipoEtiqueta(tipo: string) { return tipo.replace(/[-_]/g, " ").replace(/\b\w/g, letra => letra.toUpperCase()); }
const NOMES_TIPOS: Record<string, string> = { chromebook: "CHROMEBOOK", notebook: "NOTEBOOK", computador: "COMPUTADOR", projetor: "PROJETOR", catraca: "CATRACA", impressora: "IMPRESSORA", "access-point": "ACCESS POINT" };
export type DadosEtiqueta = { id: string; token: string; patrimonio?: string; numeroEtiqueta?: string; numeroSerie?: string; mac?: string; tipo: string; fabricante?: string; modelo?: string; unidade: "CE" | "JP"; setor?: string; detalhes?: Record<string, unknown> };
export function normalizarConfiguracaoEtiqueta(valor: unknown): ConfiguracaoEtiqueta {
  if (!valor || typeof valor !== "object" || Array.isArray(valor)) return CONFIGURACAO_ETIQUETA_PADRAO;
  const entrada = valor as Record<string, unknown>;
  const permitidos = new Set<string>(CAMPOS_ETIQUETA.map(campo => campo.id));
  const campos = Array.isArray(entrada.campos) ? entrada.campos.filter((campo): campo is CampoEtiquetaId => typeof campo === "string" && (permitidos.has(campo) || /^detalhes\\.[a-zA-Z0-9_-]{1,80}$/.test(campo))) : [...CONFIGURACAO_ETIQUETA_PADRAO.campos];
  const unicos = [...new Set(campos)].slice(0, 40);
  if (!unicos.includes("nome")) unicos.unshift("nome");
  return { campos: unicos, rodape: typeof entrada.rodape === "string" && entrada.rodape.trim() ? entrada.rodape.trim().slice(0, 70) : CONFIGURACAO_ETIQUETA_PADRAO.rodape };
}
export function nomeCompletoEquipamento(item: Pick<DadosEtiqueta, "tipo" | "fabricante" | "modelo">): string {
  return [NOMES_TIPOS[item.tipo] ?? item.tipo.toUpperCase(), item.fabricante, item.modelo].filter(Boolean).join(" ").toUpperCase();
}
export function obterCamposEtiqueta(item: DadosEtiqueta, configuracao: ConfiguracaoEtiqueta) {
  const valores: Record<string, string> = {
    nome: nomeCompletoEquipamento(item), patrimonio: "PATRIMÔNIO: " + (item.patrimonio || "NÃO INFORMADO"),
    numeroEtiqueta: item.numeroEtiqueta ? "Nº ETIQUETA: " + item.numeroEtiqueta : "",
    numeroSerie: item.numeroSerie ? "Nº SÉRIE: " + item.numeroSerie : "",
    mac: item.mac ? "MAC: " + item.mac : "",
    setor: "SETOR: " + (item.setor || "NÃO INFORMADO"), fabricante: "FABRICANTE: " + (item.fabricante || "NÃO INFORMADO"),
    modelo: "MODELO: " + (item.modelo || "NÃO INFORMADO"), identificador: "ID: " + item.id,
  };
  return configuracao.campos.map(id => {
    if (id.startsWith("detalhes.")) {
      const chave = id.slice("detalhes.".length);
      const valor = item.detalhes?.[chave];
      const texto = valor === null || valor === undefined || typeof valor === "object" ? "" : String(valor).trim();
      return { id, texto: texto ? chave.replace(/([A-Z])/g, " $1").replace(/[_-]/g, " ").toUpperCase() + ": " + texto : "" };
    }
    return { id, texto: valores[id] ?? "" };
  }).filter(campo => campo.texto.trim());
}
export function urlQrEtiqueta(token: string) {
  const origem = typeof window === "undefined" ? "" : window.location.origin;
  const destino = origem + "/q/" + encodeURIComponent(token);
  return "https://api.qrserver.com/v1/create-qr-code/?size=420x420&format=png&margin=8&data=" + encodeURIComponent(destino);
}
