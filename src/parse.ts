import { readdirSync, readFileSync, statSync } from "node:fs";
import { basename, extname, join, relative, resolve } from "node:path";
import type { Dump, Role, Section } from "./types.js";

const SKIP_DIRS = new Set([
  ".git",
  "node_modules",
  "dist",
  "coverage",
  ".venv",
  "__pycache__",
]);

const TEXT_EXT = new Set([
  ".txt",
  ".md",
  ".json",
  ".jsonl",
  ".js",
  ".ts",
  ".tsx",
  ".jsx",
  ".py",
  ".rb",
  ".go",
  ".rs",
  ".java",
  ".c",
  ".h",
  ".css",
  ".html",
  ".yml",
  ".yaml",
  ".toml",
  ".xml",
  ".csv",
  ".sh",
  ".log",
]);

interface RawMessage {
  role?: string;
  content?: unknown;
  name?: string;
  tool_call_id?: string;
  tool_calls?: Array<{
    id?: string;
    function?: { name?: string; arguments?: string };
    name?: string;
    arguments?: unknown;
  }>;
}

export function loadDump(paths: string[]): Dump {
  if (paths.length === 0) {
    throw new Error("Pass a transcript, a file, or a directory.");
  }

  if (paths.length === 1) {
    return loadOne(paths[0]);
  }

  const sections: Section[] = [];
  for (const path of paths) {
    const dump = loadOne(path);
    for (const section of dump.sections) {
      sections.push({
        ...section,
        id: `${basename(path)}:${section.id}`,
        index: sections.length,
      });
    }
  }

  return {
    title: paths.map((p) => basename(p)).join(", "),
    source: paths.join(", "),
    format: "mixed",
    sections,
  };
}

export function loadOne(inputPath: string): Dump {
  const path = resolve(inputPath);
  const stat = statSync(path);

  if (stat.isDirectory()) {
    return loadDirectory(path);
  }

  const raw = readFileSync(path, "utf8");
  const ext = extname(path).toLowerCase();

  if (ext === ".jsonl") {
    return parseJsonl(raw, path);
  }

  if (ext === ".json" || looksLikeJson(raw)) {
    try {
      return parseJson(JSON.parse(raw), path);
    } catch (error) {
      if (ext === ".json") {
        throw new Error(`Could not parse JSON in ${path}: ${(error as Error).message}`);
      }
    }
  }

  return parsePlain(raw, path);
}

function loadDirectory(dir: string): Dump {
  const files = walk(dir);
  const sections: Section[] = files.map((file, index) => {
    const text = readFileSync(file, "utf8");
    const rel = relative(dir, file) || basename(file);
    return {
      id: `file-${index + 1}`,
      index,
      role: "file" as const,
      label: rel,
      text,
      source: file,
    };
  });

  if (sections.length === 0) {
    throw new Error(`No readable text files in ${dir}`);
  }

  return {
    title: basename(dir),
    source: dir,
    format: "directory",
    sections,
  };
}

function walk(dir: string): string[] {
  const out: string[] = [];
  const entries = readdirSync(dir, { withFileTypes: true }).sort((a, b) =>
    a.name.localeCompare(b.name),
  );

  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) out.push(...walk(full));
      continue;
    }
    if (!entry.isFile()) continue;
    const ext = extname(entry.name).toLowerCase();
    if (ext && !TEXT_EXT.has(ext)) continue;
    try {
      const buf = readFileSync(full);
      if (buf.includes(0)) continue;
      out.push(full);
    } catch {
      // Skip unreadable files.
    }
  }

  return out;
}

function parseJson(data: unknown, source: string): Dump {
  if (Array.isArray(data)) {
    return messagesToDump(data as RawMessage[], source, "messages", basename(source));
  }

  if (!data || typeof data !== "object") {
    throw new Error(`JSON in ${source} is not a transcript or dump.`);
  }

  const obj = data as Record<string, unknown>;

  if (Array.isArray(obj.sections)) {
    return nativeDump(obj, source);
  }

  if (Array.isArray(obj.messages)) {
    const messages = [...(obj.messages as RawMessage[])];
    if (typeof obj.system === "string" && obj.system.trim()) {
      messages.unshift({ role: "system", content: obj.system });
    }
    const title =
      typeof obj.title === "string" && obj.title.trim()
        ? obj.title
        : basename(source);
    return messagesToDump(messages, source, "chat-messages", title);
  }

  if (typeof obj.system === "string" || typeof obj.prompt === "string") {
    const sections: Section[] = [];
    if (typeof obj.system === "string") {
      sections.push(makeSection(0, "system", "Task instructions", obj.system));
    }
    if (typeof obj.prompt === "string") {
      sections.push(makeSection(sections.length, "user", "Prompt", obj.prompt));
    }
    return {
      title: basename(source),
      source,
      format: "prompt",
      sections,
    };
  }

  throw new Error(
    `Unrecognized JSON in ${source}. Expected messages, sections, or a prompt.`,
  );
}

function nativeDump(obj: Record<string, unknown>, source: string): Dump {
  const rawSections = obj.sections as Array<Record<string, unknown>>;
  const sections = rawSections.map((item, index) => {
    const role = normalizeRole(String(item.role ?? "other"));
    const text = stringifyContent(item.text ?? item.content ?? "");
    return {
      id: String(item.id ?? `s${index + 1}`),
      index,
      role,
      label: String(item.label ?? defaultLabel(role, index)),
      text,
      toolName: item.tool ? String(item.tool) : undefined,
      toolTarget: item.target ? String(item.target) : undefined,
      source,
    };
  });

  return {
    title: typeof obj.title === "string" ? obj.title : basename(source),
    source,
    format: "margin-dump",
    sections,
  };
}

function parseJsonl(raw: string, source: string): Dump {
  const messages: RawMessage[] = [];
  const lines = raw.split(/\r?\n/);
  for (const [i, line] of lines.entries()) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      const obj = JSON.parse(trimmed) as Record<string, unknown>;
      if (obj.message && typeof obj.message === "object") {
        messages.push(obj.message as RawMessage);
      } else if (obj.role || obj.content || obj.type) {
        messages.push(coerceEvent(obj));
      }
    } catch {
      throw new Error(`Invalid JSONL on line ${i + 1} of ${source}`);
    }
  }
  return messagesToDump(messages, source, "jsonl", basename(source));
}

function coerceEvent(obj: Record<string, unknown>): RawMessage {
  if (typeof obj.role === "string") return obj as RawMessage;
  if (obj.type === "user" || obj.type === "assistant" || obj.type === "system") {
    return { role: String(obj.type), content: obj.content ?? obj.text ?? "" };
  }
  return { role: "other", content: JSON.stringify(obj) };
}

function parsePlain(raw: string, source: string): Dump {
  const roleSplit = splitRoleHeadings(raw);
  if (roleSplit.length > 1) {
    return {
      title: basename(source),
      source,
      format: "plain-transcript",
      sections: roleSplit,
    };
  }

  return {
    title: basename(source),
    source,
    format: "plain",
    sections: [makeSection(0, "file", basename(source), raw, source)],
  };
}

function splitRoleHeadings(raw: string): Section[] {
  const pattern =
    /^(?:#{1,3}\s*)?(system|user|assistant|tool|human|ai)\s*:?\s*$/gim;
  const matches = [...raw.matchAll(pattern)];
  if (matches.length < 2) return [];

  const sections: Section[] = [];
  for (let i = 0; i < matches.length; i++) {
    const match = matches[i];
    const start = (match.index ?? 0) + match[0].length;
    const end = i + 1 < matches.length ? (matches[i + 1].index ?? raw.length) : raw.length;
    const role = normalizeRole(match[1]);
    const text = raw.slice(start, end).trim();
    sections.push(makeSection(sections.length, role, defaultLabel(role, sections.length), text));
  }
  return sections;
}

function messagesToDump(
  messages: RawMessage[],
  source: string,
  format: string,
  title: string,
): Dump {
  const callIndex = new Map<string, { name: string; target?: string }>();
  const sections: Section[] = [];

  for (const message of messages) {
    const role = normalizeRole(message.role ?? "other");

    if (message.tool_calls?.length) {
      const prose = stringifyContent(message.content).trim();
      if (prose) {
        sections.push(
          makeSection(sections.length, "assistant", "Assistant", prose, source),
        );
      }
      for (const call of message.tool_calls) {
        const name = call.function?.name ?? call.name ?? "tool";
        const args = call.function?.arguments ?? stringifyContent(call.arguments);
        const target = extractTarget(args);
        if (call.id) callIndex.set(call.id, { name, target });
        sections.push({
          id: `s${sections.length + 1}`,
          index: sections.length,
          role: "assistant",
          label: target ? `${name} ${target}` : name,
          text: typeof args === "string" ? args : JSON.stringify(args, null, 2),
          toolName: name,
          toolTarget: target,
          toolCallId: call.id,
          source,
        });
      }
      continue;
    }

    if (role === "tool" || message.tool_call_id) {
      const linked = message.tool_call_id
        ? callIndex.get(message.tool_call_id)
        : undefined;
      const name = linked?.name ?? message.name ?? "tool";
      const target = linked?.target;
      sections.push({
        id: `s${sections.length + 1}`,
        index: sections.length,
        role: "tool",
        label: target ? `${name} → ${target}` : `${name} result`,
        text: stringifyContent(message.content),
        toolName: name,
        toolTarget: target,
        toolCallId: message.tool_call_id,
        source,
      });
      continue;
    }

    const text = stringifyContent(message.content);
    if (!text.trim() && role !== "system") continue;
    const priorUsers = sections.filter((section) => section.role === "user").length;
    sections.push(
      makeSection(
        sections.length,
        role,
        defaultLabel(role, priorUsers),
        text,
        source,
      ),
    );
  }

  if (sections.length === 0) {
    throw new Error(`No messages found in ${source}`);
  }

  return { title, source, format, sections };
}

function makeSection(
  index: number,
  role: Role,
  label: string,
  text: string,
  source?: string,
): Section {
  return {
    id: `s${index + 1}`,
    index,
    role,
    label,
    text,
    source,
  };
}

function defaultLabel(role: Role, index: number): string {
  switch (role) {
    case "system":
      return "Task instructions";
    case "user":
      return index === 0 ? "User request" : "User follow-up";
    case "assistant":
      return "Assistant";
    case "tool":
      return "Tool result";
    case "file":
      return "File";
    default:
      return "Section";
  }
}

function normalizeRole(role: string): Role {
  const value = role.toLowerCase();
  if (value === "system" || value === "developer") return "system";
  if (value === "user" || value === "human") return "user";
  if (value === "assistant" || value === "ai" || value === "model") return "assistant";
  if (value === "tool" || value === "function") return "tool";
  if (value === "file") return "file";
  return "other";
}

export function stringifyContent(content: unknown): string {
  if (content == null) return "";
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === "string") return part;
        if (!part || typeof part !== "object") return "";
        const block = part as Record<string, unknown>;
        if (typeof block.text === "string") return block.text;
        if (typeof block.content === "string") return block.content;
        if (block.type === "tool_result") return stringifyContent(block.content);
        if (block.type === "tool_use") {
          return `${block.name ?? "tool"} ${stringifyContent(block.input)}`;
        }
        return JSON.stringify(block);
      })
      .filter(Boolean)
      .join("\n");
  }
  if (typeof content === "object") return JSON.stringify(content, null, 2);
  return String(content);
}

export function extractTarget(args: unknown): string | undefined {
  if (args == null) return undefined;
  let obj: Record<string, unknown> | undefined;
  if (typeof args === "string") {
    try {
      obj = JSON.parse(args) as Record<string, unknown>;
    } catch {
      const pathMatch = args.match(
        /(?:[\w./-]+\.[A-Za-z0-9]+|\/[\w./-]+)/,
      );
      return pathMatch?.[0];
    }
  } else if (typeof args === "object") {
    obj = args as Record<string, unknown>;
  }
  if (!obj) return undefined;

  for (const key of [
    "path",
    "file",
    "file_path",
    "filepath",
    "target",
    "command",
    "cmd",
    "query",
    "pattern",
    "url",
  ]) {
    const value = obj[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return undefined;
}

function looksLikeJson(raw: string): boolean {
  const trimmed = raw.trim();
  return trimmed.startsWith("{") || trimmed.startsWith("[");
}
