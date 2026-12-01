import { AppError } from "../errors";
import { readNumber } from "../numbers";

/**
 * Número escrito a mano, en formato español o con punto decimal: «1.234,5», «1234,5», «1234.5», «1,234.5» y «1.234» (miles).
 * Vacío → null (sin dato).
 */
export function parseDecimal(raw: string, label: string): number | null {
  const n = readNumber(raw, { dotThousands: true });
  if (n === undefined) throw new AppError(`${label[0].toUpperCase()}${label.slice(1)} no es un número («${raw.trim()}»).`);
  return n;
}

export function decimal(fd: FormData, key: string, label: string): number | null {
  const v = fd.get(key);
  return parseDecimal(typeof v === "string" ? v : "", label);
}

/** Porcentaje escrito como «35» → 0,35. */
export function percent(fd: FormData, key: string, label: string): number | null {
  const n = decimal(fd, key, label);
  return n === null ? null : n / 100;
}
