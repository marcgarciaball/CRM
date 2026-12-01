import { AppError } from "../errors";

/** CSV separado por comas (RFC 4180): comillas, comillas dobladas, saltos de línea dentro de comillas y CRLF. */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^﻿/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  row.push(cell);
  rows.push(row);
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

/**
 * Texto de un CSV subido. Avisa si es un Excel (.xlsx renombrado) y acepta archivos guardados en Windows
 * (Windows-1252) además de UTF-8, para que los acentos no salgan rotos.
 */
export async function readCsvFile(file: Blob): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) {
    throw new AppError("Es un archivo de Excel. Ábrelo y guárdalo como «CSV UTF-8 (delimitado por comas)».");
  }
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

/** Cabecera sin columnas repetidas: si una sale dos veces, no sabríamos cuál leer. */
export function checkHeader(header: string[]): void {
  const dup = header.find((h, i) => h !== "" && header.indexOf(h) !== i);
  if (dup) throw new AppError(`La columna «${dup}» aparece dos veces.`);
}
