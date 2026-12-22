import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));

const listing = `harbor/
  README.md
  package.json
  src/
    cli.js
    tides.js
    zones.js
    format.js
  test/
    tides.test.js
    zones.test.js
    fixtures/
      new-york-march.json
      utc-week.json
  scripts/
    refresh-tables.js
  data/
    stations.json
    harmonics.json
`;

const tidesJs = `import { zoneOffset } from "./zones.js";

export function tideAt(station, instant, zone) {
  const utc = instant instanceof Date ? instant : new Date(instant);
  const offset = zoneOffset(zone, utc);
  const local = new Date(utc.getTime() + offset * 60000);
  const hours = local.getUTCHours() + local.getUTCMinutes() / 60;
  const table = station.harmonics;
  let height = station.datum;
  for (const row of table) {
    const angle = (2 * Math.PI * hours) / row.period + row.phase;
    height += row.amplitude * Math.cos(angle);
  }
  return { height, localHour: hours, zone, offset };
}

export function slackWindows(station, day, zone) {
  const windows = [];
  for (let minute = 0; minute < 24 * 60; minute += 10) {
    const instant = new Date(day + "T00:00:00Z");
    instant.setUTCMinutes(minute);
    const now = tideAt(station, instant, zone);
    const next = tideAt(station, new Date(instant.getTime() + 10 * 60000), zone);
    if (Math.sign(now.height - station.datum) !== Math.sign(next.height - station.datum)) {
      windows.push({ at: instant.toISOString(), height: now.height });
    }
  }
  return windows;
}
`;

const zonesJs = `const TABLE = {
  UTC: [{ from: "1900-01-01", offset: 0 }],
  "America/New_York": [
    { from: "2026-03-08T07:00:00Z", offset: -240 },
    { from: "2026-11-01T06:00:00Z", offset: -300 }
  ]
};

export function zoneOffset(zone, instant) {
  const rows = TABLE[zone];
  if (!rows) throw new Error("unknown zone: " + zone);
  const t = instant.getTime();
  let offset = rows[0].offset;
  for (const row of rows) {
    if (t >= Date.parse(row.from)) offset = row.offset;
  }
  return offset;
}
`;

function failingLog() {
  const lines = [
    "TAP version 13",
    "# harbor tides",
    "not ok 1 - America/New_York March morning uses daylight offset",
    "  ---",
    "  expected: -240",
    "  actual:   -300",
    "  zone: America/New_York",
    "  instant: 2026-03-08T12:00:00Z",
    "  ...",
  ];
  for (let i = 0; i < 80; i++) {
    lines.push(
      `# trace ${String(i).padStart(2, "0")}  tides.tideAt  zones.zoneOffset  localHour=${(6 + i / 10).toFixed(1)}  offset=-300  height=${(1.2 + Math.sin(i / 7)).toFixed(3)}`,
    );
  }
  lines.push("not ok 2 - slack windows stay ordered across the spring shift");
  for (let i = 0; i < 40; i++) {
    lines.push(`# window ${i}  2026-03-08T${String(i % 24).padStart(2, "0")}:10:00Z  height=0.04`);
  }
  lines.push("ok 3 - UTC week fixture still matches");
  lines.push("1..3");
  lines.push("# fail 2");
  return lines.join("\n");
}

function laterLog() {
  return [
    "TAP version 13",
    "# harbor tides  (second run, after zones.js edit)",
    "not ok 1 - America/New_York March morning uses daylight offset",
    "  expected: -240",
    "  actual:   -300",
    "  note: offset table still starts daylight at 07:00Z; civil time is 02:00 local.",
    "ok 2 - slack windows stay ordered across the spring shift",
    "ok 3 - UTC week fixture still matches",
    "1..3",
    "# fail 1",
  ].join("\n");
}

function grepDump() {
  const lines = [];
  for (let i = 0; i < 60; i++) {
    lines.push(`src/tides.js:${20 + i}:  const offset = zoneOffset(zone, utc); // hit ${i}`);
    lines.push(`src/zones.js:${8 + (i % 12)}:    { from: "2026-03-08T07:00:00Z", offset: -240 },`);
  }
  return lines.join("\n");
}

const system = `You are a careful coding agent working in the Harbor repository.

Harbor is a small tide-table CLI. It prints tide height and slack windows for a station, a date, and an IANA time zone.

Task instructions:
- Keep the public CLI flags unchanged.
- Do not rewrite the harmonic parser.
- Fix timezone handling so America/New_York is correct on the March spring-forward morning.
- Prefer a small change in src/zones.js or the call site in src/tides.js.
- Run the existing tests. Do not add a network call.
- When a tool result is large, quote only the failing assertion in later notes.

The user wants the tests green. Preserve these instructions for the whole session.`;

const user = `The Harbor tests fail on the America/New_York fixture for 8 March 2026. Slack windows look shifted by an hour after 02:00 local. Please find the bug and fix it without rewriting the parser.`;

const followUp = `Still failing on America/New_York in March. Do not rewrite the parser. The offset table looks like it starts daylight time at 07:00Z, but the civil clock jumps at 02:00 local. Keep the CLI flags as they are.`;

const messages = [
  { role: "system", content: system },
  { role: "user", content: user },
  {
    role: "assistant",
    content: "I will inspect the repository layout first.",
    tool_calls: [
      {
        id: "call_list_1",
        function: { name: "list_dir", arguments: JSON.stringify({ path: "." }) },
      },
    ],
  },
  { role: "tool", tool_call_id: "call_list_1", content: listing },
  {
    role: "assistant",
    content: "Reading the tide and zone modules.",
    tool_calls: [
      {
        id: "call_read_tides_1",
        function: { name: "read_file", arguments: JSON.stringify({ path: "src/tides.js" }) },
      },
    ],
  },
  { role: "tool", tool_call_id: "call_read_tides_1", content: tidesJs },
  {
    role: "assistant",
    content: null,
    tool_calls: [
      {
        id: "call_read_zones_1",
        function: { name: "read_file", arguments: JSON.stringify({ path: "src/zones.js" }) },
      },
    ],
  },
  { role: "tool", tool_call_id: "call_read_zones_1", content: zonesJs },
  {
    role: "assistant",
    content: "Running the tide tests.",
    tool_calls: [
      {
        id: "call_test_1",
        function: {
          name: "run_tests",
          arguments: JSON.stringify({ command: "npm test -- test/tides.test.js" }),
        },
      },
    ],
  },
  { role: "tool", tool_call_id: "call_test_1", content: failingLog() },
  {
    role: "assistant",
    content:
      "The first run failed. I am listing the tree again and re-reading the tide module before I change anything.\n\n" +
      failingLog().slice(0, 400),
    tool_calls: [
      {
        id: "call_list_2",
        function: { name: "list_dir", arguments: JSON.stringify({ path: "." }) },
      },
    ],
  },
  { role: "tool", tool_call_id: "call_list_2", content: listing },
  {
    role: "assistant",
    content: null,
    tool_calls: [
      {
        id: "call_read_tides_2",
        function: { name: "read_file", arguments: JSON.stringify({ path: "src/tides.js" }) },
      },
    ],
  },
  { role: "tool", tool_call_id: "call_read_tides_2", content: tidesJs },
  {
    role: "assistant",
    content: "Searching for zoneOffset call sites.",
    tool_calls: [
      {
        id: "call_grep_1",
        function: {
          name: "grep",
          arguments: JSON.stringify({ pattern: "zoneOffset", path: "src" }),
        },
      },
    ],
  },
  { role: "tool", tool_call_id: "call_grep_1", content: grepDump() },
  {
    role: "assistant",
    content:
      "I listed the tree a third time and ran the tests again after a tentative edit to the comment in zones.js. The March assertion still fails.",
    tool_calls: [
      {
        id: "call_list_3",
        function: { name: "list_dir", arguments: JSON.stringify({ path: "." }) },
      },
    ],
  },
  { role: "tool", tool_call_id: "call_list_3", content: listing },
  {
    role: "assistant",
    content: null,
    tool_calls: [
      {
        id: "call_test_2",
        function: {
          name: "run_tests",
          arguments: JSON.stringify({ command: "npm test -- test/tides.test.js" }),
        },
      },
    ],
  },
  { role: "tool", tool_call_id: "call_test_2", content: laterLog() },
  { role: "user", content: followUp },
  {
    role: "assistant",
    content:
      "The later test run still fails the March offset. I will keep the parser and correct the daylight boundary in src/zones.js.",
  },
];

const dump = {
  title: "Harbor — March timezone failure",
  note: "Fictional sample transcript for the margin demo. No API key required.",
  messages,
};

writeFileSync(join(here, "harbor-session.json"), JSON.stringify(dump, null, 2) + "\n");
console.log("wrote samples/harbor-session.json");
