#!/usr/bin/env node
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { analyze } from "./analyze.js";
import { formatHelp, formatProof } from "./format.js";
import { loadDump } from "./parse.js";
import { renderReport } from "./report.js";
import { serveReport } from "./serve.js";
import { applyTrim, trimToJson } from "./trim.js";
const here = dirname(fileURLToPath(import.meta.url));
const samplePath = join(here, "..", "samples", "harbor-session.json");
async function main(argv) {
    const args = parseArgs(argv);
    if (args.help || args.command === "help") {
        process.stdout.write(formatHelp());
        return 0;
    }
    if (args.command === "demo") {
        return runDemo(args);
    }
    if (args.paths.length === 0) {
        process.stderr.write("Pass a transcript, a file, or a directory.\n\n");
        process.stdout.write(formatHelp());
        return 1;
    }
    const dump = loadDump(args.paths);
    const analysis = analyze(dump);
    if (args.command === "inspect") {
        if (args.json) {
            process.stdout.write(`${JSON.stringify(publicAnalysis(analysis), null, 2)}\n`);
        }
        else {
            process.stdout.write(formatProof(analysis));
        }
        return 0;
    }
    if (args.command === "report") {
        const out = args.out ?? "margin-report.html";
        writeFileSync(out, renderReport(analysis), "utf8");
        process.stdout.write(`Wrote ${out}\n`);
        return 0;
    }
    if (args.command === "serve") {
        const hosted = await serveReport(analysis, args.port);
        process.stdout.write(formatProof(analysis));
        process.stdout.write(`Proof  ${hosted.url}\n`);
        await waitForever();
        return 0;
    }
    if (args.command === "trim") {
        const trimmed = applyTrim(analysis);
        const out = args.out ?? "margin-trim.json";
        writeFileSync(out, trimToJson(trimmed), "utf8");
        process.stdout.write(`Wrote ${out}  ${trimmed.originalTokens.toLocaleString("en-US")} → ${trimmed.keptTokens.toLocaleString("en-US")} estimated tokens\n`);
        return 0;
    }
    process.stderr.write(`Unknown command: ${args.command}\n`);
    process.stdout.write(formatHelp());
    return 1;
}
async function runDemo(args) {
    const dump = loadDump([samplePath]);
    const analysis = analyze(dump);
    process.stdout.write(formatProof(analysis));
    const out = args.out ?? "margin-report.html";
    writeFileSync(out, renderReport(analysis), "utf8");
    process.stdout.write(`Wrote ${out}\n`);
    if (!args.serve) {
        process.stdout.write("Open the report in a browser, or run: margin serve samples/harbor-session.json\n");
        return 0;
    }
    const hosted = await serveReport(analysis, args.port);
    process.stdout.write(`Proof  ${hosted.url}\n`);
    await waitForever();
    return 0;
}
function parseArgs(argv) {
    const args = {
        command: "help",
        paths: [],
        json: false,
        port: 7432,
        serve: true,
        help: false,
    };
    const rest = [...argv];
    if (rest[0] && !rest[0].startsWith("-")) {
        args.command = rest.shift() ?? "help";
    }
    else if (rest.length === 0) {
        args.help = true;
    }
    while (rest.length > 0) {
        const token = rest.shift() ?? "";
        if (token === "-h" || token === "--help")
            args.help = true;
        else if (token === "--json")
            args.json = true;
        else if (token === "--no-serve")
            args.serve = false;
        else if (token === "--out" || token === "-o")
            args.out = rest.shift();
        else if (token === "--port")
            args.port = Number(rest.shift() ?? "7432");
        else if (token.startsWith("-")) {
            throw new Error(`Unknown flag: ${token}`);
        }
        else {
            args.paths.push(token);
        }
    }
    return args;
}
function publicAnalysis(analysis) {
    return {
        title: analysis.dump.title,
        source: analysis.dump.source,
        format: analysis.dump.format,
        count: {
            value: analysis.total.value,
            kind: analysis.total.kind,
            method: analysis.total.method,
            note: "Estimate from a deterministic heuristic. Not a model tokenizer. No window limit assumed.",
        },
        lede: analysis.ledeIds,
        largest: analysis.largest,
        repeats: analysis.repeats,
        stale: analysis.stale,
        echoes: analysis.echoes,
        trim: {
            keptEstimatedTokens: analysis.keptTokens,
            droppedEstimatedTokens: analysis.droppedTokens,
            decisions: analysis.decisions,
        },
        sections: analysis.dump.sections.map((section) => ({
            id: section.id,
            role: section.role,
            label: section.label,
            estimatedTokens: analysis.counts[section.id].value,
        })),
    };
}
function waitForever() {
    return new Promise(() => {
        // Keep the proof server open until the process is stopped.
    });
}
main(process.argv.slice(2)).then((code) => {
    if (code !== 0)
        process.exit(code);
}, (error) => {
    process.stderr.write(`${error.message}\n`);
    process.exit(1);
});
//# sourceMappingURL=cli.js.map