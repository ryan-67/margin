import { formatNumber } from "./tokens.js";
import type { Analysis, Section } from "./types.js";

const useColor = process.stdout.isTTY && !process.env.NO_COLOR;

const ink = {
  dim: (s: string) => paint("2", s),
  bold: (s: string) => paint("1", s),
  stet: (s: string) => paint("32", s),
  dele: (s: string) => paint("31", s),
  repeat: (s: string) => paint("33", s),
  stale: (s: string) => paint("36", s),
  rule: (s: string) => paint("2", s),
};

function paint(code: string, text: string): string {
  return useColor ? `\u001b[${code}m${text}\u001b[0m` : text;
}

export function formatProof(analysis: Analysis): string {
  const { dump, total } = analysis;
  const lines: string[] = [];
  const sectionById = new Map(dump.sections.map((section) => [section.id, section]));

  lines.push("");
  lines.push(ink.bold("margin") + ink.dim("  ·  copy desk for the context window"));
  lines.push(ink.rule("─".repeat(64)));
  lines.push(`Proof     ${dump.title}`);
  lines.push(`Source    ${dump.source}`);
  lines.push(`Form      ${dump.format}`);
  lines.push(
    `Count     ${ink.bold(formatNumber(total.value))} estimated tokens   ${ink.dim("(heuristic, not a model tokenizer)")}`,
  );
  lines.push(`Galleys   ${dump.sections.length} sections`);
  lines.push("");

  lines.push(ink.bold("The lede") + ink.dim("  — kept"));
  for (const id of analysis.ledeIds) {
    const section = sectionById.get(id);
    if (!section) continue;
    lines.push(
      `  ${ink.stet("stet")}  ${pad(section.label, 28)} ${formatNumber(analysis.counts[id].value)}`,
    );
  }
  lines.push("");

  lines.push(ink.bold("Largest pieces"));
  for (const [i, item] of analysis.largest.entries()) {
    const section = sectionById.get(item.sectionId);
    if (!section) continue;
    const mark = markFor(analysis, section.id);
    lines.push(
      `  ${String(i + 1).padStart(2, " ")}. ${pad(section.label, 32)} ${padLeft(formatNumber(item.tokens), 8)}  ${bar(item.share)}  ${colorMark(mark)}`,
    );
  }
  lines.push("");

  lines.push(ink.bold("Repeated content"));
  if (analysis.repeats.length === 0) {
    lines.push(ink.dim("  None found."));
  } else {
    for (const group of analysis.repeats.slice(0, 6)) {
      lines.push(
        `  ${ink.repeat("repeat")}  ×${group.copies}  extra ${formatNumber(group.extraTokens)}  ${ink.dim(group.preview)}`,
      );
      lines.push(ink.dim(`         ${group.sectionIds.join(" · ")}`));
    }
  }
  lines.push("");

  lines.push(ink.bold("Stale tool output"));
  if (analysis.stale.length === 0) {
    lines.push(ink.dim("  None found."));
  } else {
    for (const item of analysis.stale.slice(0, 8)) {
      const section = sectionById.get(item.sectionId);
      lines.push(
        `  ${ink.stale("stale")}  ${pad(section?.label ?? item.sectionId, 32)} ${formatNumber(item.tokens)}`,
      );
      lines.push(ink.dim(`         ${item.reason}`));
    }
  }
  lines.push("");

  if (analysis.echoes.length > 0) {
    lines.push(ink.bold("Echoes"));
    for (const echo of analysis.echoes.slice(0, 5)) {
      const section = sectionById.get(echo.sectionId);
      lines.push(
        `  ${ink.repeat("echo")}   ${pad(section?.label ?? echo.sectionId, 32)} restates ${echo.echoedFrom}`,
      );
    }
    lines.push("");
  }

  lines.push(ink.bold("Suggested trim") + ink.dim("  — task instructions stay"));
  const drops = analysis.decisions.filter((d) => d.action !== "keep");
  lines.push(
    `  Keep ${formatNumber(analysis.keptTokens)} estimated tokens. Mark ${drops.length} sections for the cut.`,
  );
  lines.push(
    `  ${formatNumber(analysis.total.value)} → ${formatNumber(analysis.keptTokens)} estimated tokens.`,
  );
  for (const decision of drops.slice(0, 10)) {
    const section = sectionById.get(decision.sectionId);
    lines.push(
      `  ${colorMark(decision.mark)}  ${pad(section?.label ?? decision.sectionId, 32)} ${decision.action}`,
    );
  }
  if (drops.length > 10) {
    lines.push(ink.dim(`  … ${drops.length - 10} more`));
  }
  lines.push("");
  lines.push(ink.dim("These counts are estimates. Margin does not assume a model window size."));
  lines.push("");

  return lines.join("\n");
}

export function formatHelp(): string {
  return `
margin — a copy desk for the context window

See what filled an agent context, and what can be dropped.
Task instructions stay. Token counts are estimates unless noted.

Usage
  margin demo [--no-serve] [--out report.html]
  margin inspect <path...> [--json]
  margin report  <path...> [--out report.html]
  margin serve   <path...> [--port 7432]
  margin trim    <path...> [--out trimmed.json]

Paths may be a transcript (.json, .jsonl, text), a file, or a directory
of files that were sent to a model.

  margin demo          Run the bundled Harbor sample. No API key.
  margin inspect       Print the proof in the terminal.
  margin report        Write a local visual proof.
  margin serve         Open the proof on localhost.
  margin trim          Write a trimmed transcript with stubs.

Counts are estimates from a deterministic heuristic. Margin does not
invent a context-window limit for any model.
`.trimStart();
}

function markFor(analysis: Analysis, id: string): string {
  return analysis.decisions.find((decision) => decision.sectionId === id)?.mark ?? "stet";
}

function colorMark(mark: string): string {
  if (mark === "stet") return ink.stet(mark);
  if (mark === "repeat" || mark === "echo") return ink.repeat(mark);
  if (mark === "stale") return ink.stale(mark);
  return ink.dele(mark);
}

function pad(text: string, width: number): string {
  const clipped = text.length > width ? `${text.slice(0, width - 1)}…` : text;
  return clipped.padEnd(width, " ");
}

function padLeft(text: string, width: number): string {
  return text.padStart(width, " ");
}

function bar(share: number): string {
  const width = 12;
  const filled = Math.max(0, Math.min(width, Math.round(share * width)));
  return "█".repeat(filled) + "░".repeat(width - filled);
}

export function sectionById(analysis: Analysis, id: string): Section | undefined {
  return analysis.dump.sections.find((section) => section.id === id);
}
