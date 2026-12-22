import type { Analysis } from "./types.js";
import { applyTrim } from "./trim.js";

export function renderReport(analysis: Analysis): string {
  const trim = applyTrim(analysis);
  const payload = JSON.stringify({ analysis, trim }).replace(/</g, "\\u003c");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><rect width='32' height='32' fill='%23f4efe4'/><text x='6' y='24' font-size='22' font-family='Georgia'>m</text></svg>" />
  <title>margin · ${escapeHtml(analysis.dump.title)}</title>
  <style>${css()}</style>
</head>
<body>
  <div class="sheet">
    <header class="mast">
      <div>
        <p class="kicker">Copy desk for the context window</p>
        <h1>margin</h1>
      </div>
      <div class="mast-meta">
        <p class="proof-title">${escapeHtml(analysis.dump.title)}</p>
        <p class="estimate">${analysis.total.value.toLocaleString("en-US")} estimated tokens</p>
        <p class="fine">Heuristic count, not a model tokenizer. No window limit assumed.</p>
      </div>
    </header>

    <section class="strip" id="strip"></section>

    <div class="desk">
      <aside class="measure" id="measure" aria-label="Token measure"></aside>
      <main class="galley" id="galley"></main>
      <aside class="notes" id="notes"></aside>
    </div>

    <section class="trim" id="trim"></section>
  </div>
  <script id="payload" type="application/json">${payload}</script>
  <script>${js()}</script>
</body>
</html>`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function css(): string {
  return `
:root {
  --paper: #f4efe4;
  --paper-2: #ebe4d4;
  --ink: #1d1914;
  --ink-soft: #5c5348;
  --rule: #cbbfaa;
  --stet: #215c38;
  --dele: #b42318;
  --repeat: #8a5a10;
  --stale: #2c4a6e;
  --stub: #6b3f2a;
}
* { box-sizing: border-box; }
html, body { margin: 0; background: #d9d0c1; color: var(--ink); }
body {
  font-family: "Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif;
  line-height: 1.45;
}
.sheet {
  max-width: 1180px;
  margin: 24px auto 64px;
  background: var(--paper);
  border: 1px solid #b7aa96;
  box-shadow: 0 18px 50px rgba(40, 30, 16, 0.18);
  padding: 28px 28px 40px;
}
.mast {
  display: flex;
  justify-content: space-between;
  gap: 24px;
  border-bottom: 2px solid var(--ink);
  padding-bottom: 16px;
}
.kicker {
  margin: 0;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  font-size: 11px;
  color: var(--ink-soft);
}
h1 {
  margin: 0;
  font-size: 56px;
  font-weight: 500;
  letter-spacing: -0.03em;
  line-height: 0.9;
}
.mast-meta { text-align: right; }
.proof-title { margin: 8px 0 0; font-size: 20px; }
.estimate { margin: 4px 0 0; font-variant-numeric: tabular-nums; }
.fine { margin: 4px 0 0; color: var(--ink-soft); font-size: 13px; }
.strip {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
  margin: 18px 0 22px;
}
.stat {
  background: var(--paper-2);
  border-top: 3px solid var(--ink);
  padding: 10px 12px 12px;
}
.stat b { display: block; font-size: 22px; font-weight: 500; font-variant-numeric: tabular-nums; }
.stat span { color: var(--ink-soft); font-size: 13px; }
.desk {
  display: grid;
  grid-template-columns: 92px 1fr 280px;
  gap: 18px;
  align-items: start;
}
.measure { position: sticky; top: 12px; }
.tick {
  display: flex;
  justify-content: space-between;
  font-family: ui-monospace, "SFMono-Regular", Menlo, monospace;
  font-size: 10px;
  color: var(--ink-soft);
  border-top: 1px solid var(--rule);
  padding-top: 2px;
  margin-bottom: 10px;
}
.galley h2, .notes h2, .trim h2 {
  margin: 0 0 10px;
  font-size: 13px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  font-weight: 600;
}
.slip {
  border: 1px solid var(--rule);
  background: #faf6ee;
  margin: 0 0 10px;
  padding: 10px 12px 12px;
  cursor: pointer;
}
.slip.active { outline: 2px solid var(--ink); }
.slip header {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  align-items: baseline;
}
.role {
  font-family: ui-monospace, Menlo, monospace;
  font-size: 11px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--ink-soft);
}
.slip h3 { margin: 2px 0 0; font-size: 18px; font-weight: 500; }
.tokens { font-variant-numeric: tabular-nums; color: var(--ink-soft); font-size: 13px; }
.mark {
  display: inline-block;
  margin-top: 6px;
  font-family: ui-monospace, Menlo, monospace;
  font-size: 12px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}
.mark.stet { color: var(--stet); }
.mark.dele, .mark.drop { color: var(--dele); }
.mark.repeat, .mark.echo { color: var(--repeat); }
.mark.stale { color: var(--stale); }
.body {
  display: none;
  margin: 10px 0 0;
  white-space: pre-wrap;
  font-family: ui-monospace, Menlo, monospace;
  font-size: 12px;
  background: #fffdf8;
  border-top: 1px dashed var(--rule);
  padding-top: 8px;
  max-height: 280px;
  overflow: auto;
}
.slip.open .body { display: block; }
.note {
  border-left: 3px solid var(--rule);
  padding: 0 0 12px 10px;
  margin: 0 0 12px;
}
.note.stet { border-color: var(--stet); }
.note.dele, .note.drop { border-color: var(--dele); }
.note.repeat, .note.echo { border-color: var(--repeat); }
.note.stale { border-color: var(--stale); }
.note p { margin: 4px 0 0; color: var(--ink-soft); font-size: 14px; }
.trim {
  margin-top: 28px;
  border-top: 2px solid var(--ink);
  padding-top: 16px;
}
.trim-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}
.panel {
  background: var(--paper-2);
  padding: 12px 14px;
}
.panel ol { margin: 8px 0 0; padding-left: 18px; }
.panel li { margin: 0 0 6px; }
.filters { margin: 0 0 12px; display: flex; gap: 8px; flex-wrap: wrap; }
.filters button {
  font: inherit;
  background: transparent;
  border: 1px solid var(--ink);
  padding: 3px 8px;
  cursor: pointer;
}
.filters button.on { background: var(--ink); color: var(--paper); }
@media (max-width: 900px) {
  .desk, .strip, .trim-grid, .mast { grid-template-columns: 1fr; display: grid; }
  .mast-meta { text-align: left; }
  h1 { font-size: 42px; }
  .measure {
    position: static;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(72px, 1fr));
    gap: 4px 8px;
    max-height: 140px;
    overflow: auto;
    padding-bottom: 8px;
    border-bottom: 1px solid var(--rule);
  }
  .measure h2 { grid-column: 1 / -1; }
  .tick { margin-bottom: 0; }
  .slip { padding: 12px; }
}
`;
}

function js(): string {
  return `
const data = JSON.parse(document.getElementById("payload").textContent);
const analysis = data.analysis;
const trim = data.trim;
const sections = analysis.dump.sections;
const byId = Object.fromEntries(sections.map(s => [s.id, s]));
const decisions = Object.fromEntries(analysis.decisions.map(d => [d.sectionId, d]));

const strip = document.getElementById("strip");
const drops = analysis.decisions.filter(d => d.action !== "keep");
strip.innerHTML = [
  stat(analysis.total.value, "estimated tokens in the dump"),
  stat(trim.keptTokens, "estimated tokens after the trim"),
  stat(analysis.repeats.length, "repeated passages"),
  stat(analysis.stale.length, "stale tool results"),
].join("");

function stat(n, label) {
  return '<div class="stat"><b>' + Number(n).toLocaleString("en-US") + '</b><span>' + label + '</span></div>';
}

let running = 0;
const measure = document.getElementById("measure");
measure.innerHTML = "<h2>Measure</h2>" + sections.map(section => {
  running += analysis.counts[section.id].value;
  return '<div class="tick"><span>' + section.id + '</span><span>' + running.toLocaleString("en-US") + '</span></div>';
}).join("");

const galley = document.getElementById("galley");
galley.innerHTML = '<h2>The galley</h2><div class="filters" id="filters"></div><div id="slips"></div>';
const staleIds = new Set(analysis.stale.map(item => item.sectionId));
const repeatIds = new Set(analysis.repeats.flatMap(group => group.sectionIds));
const echoIds = new Set(analysis.echoes.map(item => item.sectionId));
const filters = ["all", "stet", "repeat", "stale", "dele", "echo"];

function matchesFilter(section, filter) {
  const decision = decisions[section.id];
  if (filter === "all") return true;
  if (filter === "stale") return staleIds.has(section.id);
  if (filter === "repeat") return repeatIds.has(section.id);
  if (filter === "echo") return echoIds.has(section.id) || decision.mark === "echo";
  if (filter === "stet") return decision.action === "keep";
  if (filter === "dele") return decision.action !== "keep";
  return decision.mark === filter;
}

document.getElementById("filters").innerHTML = filters.map(name => {
  const count = sections.filter(section => matchesFilter(section, name)).length;
  return '<button data-filter="' + name + '"' + (name === "all" ? ' class="on"' : "") + ">" + name + " " + count + "</button>";
}).join("");

function renderSlips(filter) {
  document.getElementById("slips").innerHTML = sections.map(section => {
    const decision = decisions[section.id];
    if (!matchesFilter(section, filter)) return "";
    const tokens = analysis.counts[section.id].value.toLocaleString("en-US");
    return '<article class="slip" data-id="' + section.id + '">' +
      "<header><div><div class=\\"role\\">" + section.role + " · " + section.id + "</div><h3>" +
      escapeHtml(section.label) + "</h3></div><div class=\\"tokens\\">" + tokens + " est.</div></header>" +
      '<div class="mark ' + decision.mark + '">' + decision.mark + " · " + decision.action + "</div>" +
      '<pre class="body">' + escapeHtml(section.text) + "</pre></article>";
  }).join("");
}
renderSlips("all");

document.getElementById("filters").addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  document.querySelectorAll(".filters button").forEach(b => b.classList.remove("on"));
  button.classList.add("on");
  renderSlips(button.dataset.filter);
});

document.getElementById("galley").addEventListener("click", (event) => {
  const slip = event.target.closest(".slip");
  if (!slip) return;
  slip.classList.toggle("open");
  document.querySelectorAll(".slip").forEach(s => s.classList.remove("active"));
  slip.classList.add("active");
  if (window.matchMedia("(min-width: 901px)").matches) {
    const note = document.querySelector('.note[data-id="' + slip.dataset.id + '"]');
    if (note) note.scrollIntoView({ block: "nearest" });
  }
});

const notes = document.getElementById("notes");
notes.innerHTML = "<h2>Margin notes</h2>" + analysis.decisions.map(decision => {
  const section = byId[decision.sectionId];
  return '<div class="note ' + decision.mark + '" data-id="' + decision.sectionId + '"><strong>' +
    decision.mark + "</strong> · " + escapeHtml(section.label) + "<p>" + escapeHtml(decision.reason) + "</p></div>";
}).join("");

const trimRoot = document.getElementById("trim");
trimRoot.innerHTML = "<h2>The cut</h2><div class=\\"trim-grid\\">" +
  '<div class="panel"><strong>Keep the lede</strong><ol>' +
  analysis.ledeIds.map(id => "<li>" + escapeHtml(byId[id].label) + "</li>").join("") +
  "</ol></div>" +
  '<div class="panel"><strong>After the trim</strong><p>' +
  trim.originalTokens.toLocaleString("en-US") + " → " + trim.keptTokens.toLocaleString("en-US") +
  " estimated tokens. Dropped passages become stubs or leave the galley. Task instructions stay.</p><ol>" +
  trim.sections.map(section => "<li>" + escapeHtml(section.label) + (section.stubbed ? " · stub" : "") + "</li>").join("") +
  "</ol></div></div>";

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}
`;
}
