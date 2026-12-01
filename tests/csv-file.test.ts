import { describe, expect, it } from "vitest";
import { checkHeader, readCsvFile } from "@/lib/results/csv";
import { parseResultsCsv } from "@/lib/results/parse";

describe("leer el archivo subido", () => {
  it("UTF-8 tal cual", async () => {
    expect(await readCsvFile(new Blob([new TextEncoder().encode("concepto\nCampaña")]))).toBe("concepto\nCampaña");
  });
  it("Windows-1252 (CSV guardado con Excel en Windows): los acentos se leen bien", async () => {
    const bytes = new Uint8Array([0x43, 0x61, 0x6d, 0x70, 0x61, 0xf1, 0x61]); // «Campaña» en Windows-1252
    expect(await readCsvFile(new Blob([bytes]))).toBe("Campaña");
  });
  it("un Excel renombrado da un mensaje claro", async () => {
    const zip = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0, 0]);
    await expect(readCsvFile(new Blob([zip]))).rejects.toThrow("Es un archivo de Excel");
  });
});

describe("cabecera", () => {
  it("rechaza columnas repetidas", () => {
    expect(() => checkHeader(["mes", "ventas_brutas", "ventas_brutas"])).toThrow("La columna «ventas_brutas» aparece dos veces.");
    expect(() => parseResultsCsv("mes,ventas_brutas,ventas_brutas\n2026-01,1,2")).toThrow("aparece dos veces");
  });
  it("admite varias columnas sin nombre", () => expect(() => checkHeader(["mes", "", ""])).not.toThrow());
});
