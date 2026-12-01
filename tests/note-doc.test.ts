import { describe, expect, it } from "vitest";
import { cleanNoteDoc, noteText } from "@/lib/note-doc";

const p = (text: string, marks?: unknown[]) => ({ type: "paragraph", content: [{ type: "text", text, ...(marks ? { marks } : {}) }] });

describe("documento de una nota", () => {
  it("conserva títulos, listas y casillas", () => {
    const doc = {
      type: "doc",
      content: [
        { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Plan de diciembre" }] },
        { type: "bulletList", content: [{ type: "listItem", content: [p("Reel")] }] },
        { type: "taskList", content: [{ type: "taskItem", attrs: { checked: true }, content: [p("Hecho")] }] },
        { type: "paragraph", content: [{ type: "text", text: "negrita", marks: [{ type: "bold" }] }, { type: "hardBreak" }] },
        { type: "horizontalRule" },
      ],
    };
    expect(cleanNoteDoc(doc)).toEqual(doc);
  });

  it("quita nodos desconocidos con su contenido", () => {
    expect(cleanNoteDoc({ type: "doc", content: [{ type: "script", content: [p("x")] }, p("ok")] })).toEqual({ type: "doc", content: [p("ok")] });
  });

  it("quita enlaces peligrosos pero deja el texto", () => {
    const bad = cleanNoteDoc({ type: "doc", content: [p("pincha", [{ type: "link", attrs: { href: "javascript:alert(1)" } }])] });
    expect(bad).toEqual({ type: "doc", content: [p("pincha")] });
    const good = cleanNoteDoc({ type: "doc", content: [p("web", [{ type: "link", attrs: { href: "https://a.es", target: "_blank", onclick: "x" } }])] });
    expect(good).toEqual({ type: "doc", content: [p("web", [{ type: "link", attrs: { href: "https://a.es" } }])] });
  });

  it("quita atributos que no tocan y corrige niveles imposibles", () => {
    expect(cleanNoteDoc({ type: "doc", content: [{ type: "paragraph", attrs: { style: "x" }, content: [{ type: "text", text: "a" }] }] }))
      .toEqual({ type: "doc", content: [p("a")] });
    expect(cleanNoteDoc({ type: "doc", content: [{ type: "heading", attrs: { level: 7 }, content: [{ type: "text", text: "a" }] }] }))
      .toEqual({ type: "doc", content: [p("a")] });
    expect(cleanNoteDoc({ type: "doc", content: [{ type: "taskList", content: [{ type: "taskItem", attrs: { checked: "sí" }, content: [p("a")] }] }] }))
      .toEqual({ type: "doc", content: [{ type: "taskList", content: [{ type: "taskItem", attrs: { checked: false }, content: [p("a")] }] }] });
  });

  it("rechaza lo que no es un documento o es demasiado grande", () => {
    expect(() => cleanNoteDoc("hola")).toThrow();
    expect(() => cleanNoteDoc([])).toThrow();
    expect(() => cleanNoteDoc({ type: "paragraph" })).toThrow();
    expect(() => cleanNoteDoc({ type: "doc", content: [p("x".repeat(600_000))] })).toThrow();
  });

  it("saca el texto plano por líneas", () => {
    const doc = cleanNoteDoc({
      type: "doc",
      content: [
        { type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: "Weekly" }] },
        { type: "bulletList", content: [{ type: "listItem", content: [p("Uno")] }, { type: "listItem", content: [p("Dos")] }] },
      ],
    });
    expect(noteText(doc)).toBe("Weekly\nUno\nDos");
  });
});
