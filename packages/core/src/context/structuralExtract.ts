/**
 * REQ-011: Structural extraction for TS/JS. No LLM summaries of code.
 * Use TypeScript compiler API: exports, function signatures, types/interfaces, TODOs. Omit bodies.
 * Caps: 100 lines per file for extracted content.
 */

import * as ts from "typescript";

const MAX_LINES_PER_FILE = 100;

export interface ExtractedSection {
  kind: "export" | "function" | "type" | "todo";
  name?: string;
  signature?: string;
  lines: string[];
}

function signatureWithoutBody(
  sourceFile: ts.SourceFile,
  node: ts.FunctionDeclaration | ts.MethodDeclaration | ts.FunctionExpression
): string {
  const full = sourceFile.getFullText();
  const start = node.getStart(sourceFile);
  const body = node.body;
  const end = body ? body.getStart(sourceFile) : node.getEnd();
  return full.slice(start, end).trim();
}

function nodeText(sourceFile: ts.SourceFile, node: ts.Node): string {
  return sourceFile.getFullText().slice(node.getStart(sourceFile), node.getEnd()).trim();
}

/**
 * Extract structural info from a TS/JS file. Returns sections (exports, functions, types, TODOs);
 * concatenated lines are capped at MAX_LINES_PER_FILE.
 */
export function extractStructural(
  filePath: string,
  content?: string
): ExtractedSection[] {
  const source = content ?? ts.sys.readFile(filePath);
  if (!source) return [];

  const sourceFile = ts.createSourceFile(
    filePath,
    source,
    ts.ScriptTarget.Latest,
    true,
    filePath.endsWith(".tsx") || filePath.endsWith(".jsx")
      ? ts.ScriptKind.TSX
      : filePath.endsWith(".ts") || filePath.endsWith(".js")
        ? ts.ScriptKind.TS
        : ts.ScriptKind.JS
  );

  const sections: ExtractedSection[] = [];
  const allLines: string[] = [];

  function visit(node: ts.Node): void {
    if (allLines.length >= MAX_LINES_PER_FILE) return;

    if (ts.isFunctionDeclaration(node)) {
      const name = node.name?.getText(sourceFile) ?? "(anonymous)";
      const sig = signatureWithoutBody(sourceFile, node);
      const lines = sig.split("\n");
      sections.push({ kind: "function", name, signature: sig, lines });
      allLines.push(...lines);
      return;
    }
    if (ts.isMethodDeclaration(node)) {
      const name = node.name.getText(sourceFile);
      const sig = signatureWithoutBody(sourceFile, node);
      const lines = sig.split("\n");
      sections.push({ kind: "function", name, signature: sig, lines });
      allLines.push(...lines);
      return;
    }
    if (ts.isInterfaceDeclaration(node)) {
      const name = node.name.getText(sourceFile);
      const text = nodeText(sourceFile, node);
      const lines = text.split("\n");
      sections.push({ kind: "type", name, signature: text, lines });
      allLines.push(...lines);
      return;
    }
    if (ts.isTypeAliasDeclaration(node)) {
      const name = node.name.getText(sourceFile);
      const text = nodeText(sourceFile, node);
      const lines = text.split("\n");
      sections.push({ kind: "type", name, signature: text, lines });
      allLines.push(...lines);
      return;
    }
    if (ts.isClassDeclaration(node) && node.name) {
      const name = node.name.getText(sourceFile);
      const header = `class ${name} {`;
      sections.push({ kind: "type", name, signature: header, lines: [header] });
      allLines.push(header);
      ts.forEachChild(node, visit);
      return;
    }
    if (ts.isExportDeclaration(node) || ts.isExportAssignment(node)) {
      const text = nodeText(sourceFile, node);
      const lines = text.split("\n");
      sections.push({ kind: "export", signature: text, lines });
      allLines.push(...lines);
      return;
    }
    if (ts.isVariableStatement(node)) {
      const hasExport = node.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
      if (hasExport) {
        const text = nodeText(sourceFile, node);
        const lines = text.split("\n");
        sections.push({ kind: "export", signature: text, lines });
        allLines.push(...lines);
      }
      return;
    }
    if (ts.isModuleDeclaration(node) && node.name?.getText(sourceFile) === "exports") {
      return;
    }
    ts.forEachChild(node, visit);
  }

  // Collect TODO comments from source
  const commentRanges = ts.getLeadingCommentRanges(source, 0) ?? [];
  for (const range of commentRanges) {
    const comment = source.slice(range.pos, range.end);
    if (/TODO|FIXME|XXX/i.test(comment)) {
      const lines = comment.split("\n");
      sections.push({ kind: "todo", lines });
      allLines.push(...lines);
      if (allLines.length >= MAX_LINES_PER_FILE) break;
    }
  }

  ts.forEachChild(sourceFile, visit);
  return sections;
}

/**
 * Format extracted sections as a single string (for PromptBuilder working set context).
 * Enforces max lines per file.
 */
export function formatExtractedSections(sections: ExtractedSection[]): string {
  const lines: string[] = [];
  for (const s of sections) {
    for (const line of s.lines) {
      if (lines.length >= MAX_LINES_PER_FILE) break;
      lines.push(line);
    }
    if (lines.length >= MAX_LINES_PER_FILE) break;
  }
  return lines.slice(0, MAX_LINES_PER_FILE).join("\n");
}
