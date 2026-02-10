import { describe, it, expect } from "vitest";
import { extractStructural, formatExtractedSections } from "../structuralExtract.js";

describe("extractStructural", () => {
  it("returns signatures without method bodies for a TS class", () => {
    const content = `
export class Calculator {
  add(a: number, b: number): number {
    return a + b;
  }
  subtract(a: number, b: number): number {
    return a - b;
  }
}
`;
    const sections = extractStructural("test.ts", content);
    const out = formatExtractedSections(sections);
    expect(out).toContain("add(a: number, b: number): number");
    expect(out).toContain("subtract(a: number, b: number): number");
    expect(out).not.toContain("return a + b");
    expect(out).not.toContain("return a - b");
    expect(out).toContain("class Calculator");
  });

  it("extracts interface and type", () => {
    const content = `
interface User { id: string; name: string; }
type ID = string;
`;
    const sections = extractStructural("test.ts", content);
    expect(sections.some((s) => s.kind === "type" && s.name === "User")).toBe(true);
    expect(sections.some((s) => s.kind === "type" && s.name === "ID")).toBe(true);
  });

  it("extracts function declaration signature only", () => {
    const content = `
function greet(name: string): string {
  return "Hello, " + name;
}
`;
    const sections = extractStructural("test.ts", content);
    const fn = sections.find((s) => s.kind === "function" && s.name === "greet");
    expect(fn).toBeDefined();
    expect(fn!.signature).toContain("function greet(name: string): string");
    expect(fn!.signature).not.toContain("return ");
  });
});
