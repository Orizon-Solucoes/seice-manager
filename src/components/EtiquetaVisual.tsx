"use client";
import type { ConfiguracaoEtiqueta, DadosEtiqueta } from "@/lib/etiquetas-config";
import { obterCamposEtiqueta, urlQrEtiqueta } from "@/lib/etiquetas-config";
export default function EtiquetaVisual({ item, configuracao, className = "" }: { item: DadosEtiqueta; configuracao: ConfiguracaoEtiqueta; className?: string }) {
  return <>
    <article className={`etiqueta ${className}`}>
      <header className="etiqueta-cabecalho"><strong>SEICE MANAGER</strong><span>UNIDADE {item.unidade}</span></header>
      <div className="etiqueta-corpo">
        <img className="etiqueta-qr" src={urlQrEtiqueta(item.token)} alt={`QR Code de ${item.patrimonio || item.id}`} />
        <div className="etiqueta-dados">{obterCamposEtiqueta(item, configuracao).map((campo, indice) => <span className={indice === 0 ? "etiqueta-nome" : ""} key={campo.id}>{campo.texto}</span>)}</div>
      </div>
      <footer>{configuracao.rodape}</footer>
    </article>
    <style jsx global>{`
      /* Mantém a etiqueta legível em todas as prévias, inclusive no tema escuro. */
      main:not(.seice-login-v2) article.etiqueta {
        background: #ffffff !important;
        color: #000000 !important;
        border: 0 !important;
        box-shadow: none !important;
        filter: none !important;
        color-scheme: light;
      }
      main:not(.seice-login-v2) article.etiqueta .etiqueta-cabecalho {
        background: #e8edf2 !important;
        color: #172b43 !important;
      }
      main:not(.seice-login-v2) article.etiqueta .etiqueta-cabecalho strong {
        background: transparent !important;
        color: #172b43 !important;
      }
      main:not(.seice-login-v2) article.etiqueta .etiqueta-cabecalho span {
        background: transparent !important;
        color: #8a6d00 !important;
      }
      main:not(.seice-login-v2) article.etiqueta .etiqueta-corpo,
      main:not(.seice-login-v2) article.etiqueta .etiqueta-dados,
      main:not(.seice-login-v2) article.etiqueta .etiqueta-dados *,
      main:not(.seice-login-v2) article.etiqueta footer {
        background: transparent !important;
        color: #000000 !important;
      }
      main:not(.seice-login-v2) article.etiqueta .etiqueta-qr {
        background: #ffffff !important;
      }
      /* A etiqueta é um material de impressão: não herda superfícies do tema da aplicação. */
      main:not(.seice-login-v2) .etiquetas-impressao article.etiqueta {
        background: #ffffff !important;
        background-color: #ffffff !important;
        color: #000000 !important;
        box-shadow: none !important;
        filter: none !important;
      }
      main:not(.seice-login-v2) .etiquetas-impressao .etiqueta-cabecalho {
        background: #e8edf2 !important;
        color: #172b43 !important;
      }
      main:not(.seice-login-v2) .etiquetas-impressao .etiqueta-cabecalho *,
      main:not(.seice-login-v2) .etiquetas-impressao .etiqueta-dados,
      main:not(.seice-login-v2) .etiquetas-impressao .etiqueta-dados *,
      main:not(.seice-login-v2) .etiquetas-impressao .etiqueta footer {
        color: #000000 !important;
      }
      main:not(.seice-login-v2) .etiquetas-impressao .etiqueta-cabecalho strong {
        color: #172b43 !important;
      }
      main:not(.seice-login-v2) .etiquetas-impressao .etiqueta-cabecalho span {
        color: #8a6d00 !important;
      }
      .etiqueta { box-sizing: border-box; width: 100%; max-width: 700px; aspect-ratio: 63.5 / 38.1; padding: 1.7%; overflow: hidden; display: flex; flex-direction: column; background: #fff; color: #000; border: 0; outline: 0; box-shadow: none !important; filter: none !important; font-family: Arial, sans-serif; }
      .etiqueta-cabecalho { display: flex; justify-content: space-between; align-items: center; flex: 0 0 auto; background: #e8edf2; padding: 1.1% 1.6%; font-size: clamp(8px, 1.1vw, 15px); color: #172b43; }
      .etiqueta-cabecalho strong { color: #172b43 !important; font-size: 1em; font-weight: 800 !important; opacity: 1 !important; visibility: visible !important; }
      .etiqueta-cabecalho span { color: #8a6d00; font-weight: 800; }
      .etiqueta-corpo { display: flex; align-items: flex-start; gap: 2%; flex: 1 1 auto; min-height: 0; padding: 2.5% 0 1%; }
      .etiqueta-qr { display: block; width: 35%; aspect-ratio: 1; flex: 0 0 35%; background: #fff; padding: 1%; object-fit: contain; }
      .etiqueta-dados { min-width: 0; align-self: flex-start; display: flex; flex-direction: column; justify-content: flex-start; align-items: flex-start; gap: 1.3%; padding: 1% 0 0; overflow-wrap: anywhere; color: #000; font-size: clamp(7px, 1vw, 14px); line-height: 1.15; }
      .etiqueta-dados > * { font-size: inherit; line-height: inherit; font-weight: 400; }
      .etiqueta-dados .etiqueta-nome { font-weight: 700; }
      .etiqueta footer { flex: 0 0 auto; border-top: .25mm solid #cbd5df; padding-top: .8%; color: #000; font-size: clamp(6px, .8vw, 11px); font-weight: 800; text-align: center; }
    `}</style>
  </>;
}
