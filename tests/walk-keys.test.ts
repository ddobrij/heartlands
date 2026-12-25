import { describe, expect, it } from "vitest";
import { wayOfKey } from "@/app/walk";
import { makeTranslator } from "@/lib/i18n/translate";
import { RU } from "@/lib/i18n/ru";

const press = (key: string, more: object = {}) =>
  wayOfKey({ key, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, target: null, ...more } as KeyboardEvent);

describe("walking with the keyboard arrows", () => {
  it("knows the four arrows and nothing else", () => {
    expect(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].map((k) => press(k))).toEqual(["n", "s", "w", "e"]);
    for (const k of ["a", "Enter", " ", "toString"]) expect(press(k)).toBeNull();
  });

  it("does not walk while you type or use a shortcut", () => {
    for (const tagName of ["INPUT", "TEXTAREA", "SELECT"]) expect(press("ArrowUp", { target: { tagName } })).toBeNull();
    expect(press("ArrowUp", { target: { tagName: "BUTTON" } })).toBe("n");
    expect(press("ArrowLeft", { altKey: true })).toBeNull();
    expect(press("ArrowLeft", { metaKey: true })).toBeNull();
  });

  it("is told in the library in Russian", () => {
    expect(makeTranslator(RU)("On a computer you can also walk with the arrow keys of the keyboard: one press is one step.")).toContain("стрелками клавиатуры");
  });
});
