import { describe, expect, it } from "vitest";
import { readNumber } from "@/lib/numbers";
import { parseDecimal } from "@/lib/profit/form";

describe("readNumber", () => {
  it.each([
    ["1234.5", 1234.5], ["1234,5", 1234.5], ["1.234,5", 1234.5], ["1,234.5", 1234.5], ["1 234,50 €", 1234.5],
    ["-3,25", -3.25], ["35%", 35], ["1.234.567", 1234567], ["1,234,567", 1234567], ["0.125", 0.125], ["1.234", 1.234], ["", null],
  ])("%s → %s", (raw, want) => expect(readNumber(raw)).toBe(want));
  it.each(["abc", "1,2,3.4.5", "1.2.3,4,5", "12a"])("%s no es un número", (raw) => expect(readNumber(raw)).toBeUndefined());
  it("a mano, «1.234» son miles y «0.500» es decimal", () => {
    expect(readNumber("1.234", { dotThousands: true })).toBe(1234);
    expect(readNumber("0.500", { dotThousands: true })).toBe(0.5);
  });
});

describe("parseDecimal (formularios)", () => {
  it("lee «1,234.5» como mil doscientos treinta y cuatro con cinco", () => expect(parseDecimal("1,234.5", "precio")).toBe(1234.5));
  it("da un mensaje con la etiqueta si no es un número", () => expect(() => parseDecimal("doce", "precio")).toThrow("Precio no es un número («doce»)."));
});
