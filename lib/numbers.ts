const THOUSANDS_DOT = /^-?[1-9]\d{0,2}(\.\d{3})+$/;

/**
 * Lee un número escrito con punto o coma decimal: «1234.5», «1234,5», «1.234,5», «1,234.5», «1 234,5 €».
 * Si aparecen los dos separadores, el último es el decimal. Varios del mismo tipo son de miles.
 * Un solo punto es decimal salvo `dotThousands` (texto escrito a mano en España: «1.234» = mil doscientos…).
 * Vacío → null; texto que no es un número → undefined.
 */
export function readNumber(raw: string, opts: { dotThousands?: boolean } = {}): number | null | undefined {
  let v = raw.trim().replace(/[\s €%]/g, "");
  if (!v) return null;
  const lastDot = v.lastIndexOf("."), lastComma = v.lastIndexOf(",");
  const count = (ch: string) => v.split(ch).length - 1;
  if (lastDot >= 0 && lastComma >= 0) {
    const [thousands, decimal] = lastComma > lastDot ? [".", ","] : [",", "."];
    if (count(decimal) > 1) return undefined;
    v = v.split(thousands).join("").replace(decimal, ".");
  } else if (lastComma >= 0) {
    v = count(",") > 1 ? v.split(",").join("") : v.replace(",", ".");
  } else if (lastDot >= 0 && (count(".") > 1 || (opts.dotThousands && THOUSANDS_DOT.test(v)))) {
    v = v.split(".").join("");
  }
  return /^-?\d+(\.\d+)?$/.test(v) ? Number(v) : undefined;
}
