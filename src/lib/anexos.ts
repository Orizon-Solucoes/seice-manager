export type AnexoAnalisado = {
  bytes: Buffer;
  tamanhoBytes: number;
  tipoMime: string;
};

/** Valida a data URL e identifica o MIME pelo conteúdo, nunca pelo cliente. */
export function analisarAnexo(dados: unknown): AnexoAnalisado | null {
  if (typeof dados !== "string") return null;

  const correspondencia = /^data:[^;,]+;base64,([A-Za-z0-9+/]+={0,2})$/.exec(dados);
  if (!correspondencia) return null;

  const base64 = correspondencia[1];
  const bytes = Buffer.from(base64, "base64");
  if (!bytes.length || bytes.toString("base64") !== base64) return null;

  let tipoMime = "application/octet-stream";

  if (
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  ) {
    tipoMime = "image/jpeg";
  } else if (
    bytes.length >= 8 &&
    bytes.subarray(0, 8).equals(
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    )
  ) {
    tipoMime = "image/png";
  } else if (
    bytes.length >= 6 &&
    ["GIF87a", "GIF89a"].includes(bytes.subarray(0, 6).toString("ascii"))
  ) {
    tipoMime = "image/gif";
  } else if (
    bytes.length >= 12 &&
    bytes.subarray(0, 4).toString("ascii") === "RIFF" &&
    bytes.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    tipoMime = "image/webp";
  } else if (bytes.subarray(0, 5).toString("ascii") === "%PDF-") {
    tipoMime = "application/pdf";
  }

  return { bytes, tamanhoBytes: bytes.length, tipoMime };
}
