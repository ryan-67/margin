# margin

A copy desk for the context window.

Margin reads a transcript, or a set of files that were sent to a model, and proofs the galley: what filled the window, what is set twice, which tool output has gone stale, and a suggested trim that keeps the task instructions.

Token counts are **estimates**. Margin uses a deterministic heuristic. It does not call a model, and it does not assume a context-window size.

## Why it exists

Agent sessions fill with repeated listings, yesterday’s test log, and a file read three times. The task is still in there, usually at the top, but it is hard to see under the dumps. Margin is the red pencil in the margin: stet the lede, dele the rest.

## Install

Node 20 or newer.

```bash
git clone https://github.com/ryan-67/margin.git
cd margin
npm install
npm run build
npm test
```

`dist/` is generated locally and is not committed. Run `npm run build` or `npm test` before the CLI.

Run it from the checkout:

```bash
npm install && npm run build
node dist/cli.js demo --no-serve
```

Or, after tests (which also compile):

```bash
npm test
node dist/cli.js demo --no-serve
```

Or link the binary:

```bash
npm install
npm run build
npm link
margin demo --no-serve
```

## Demo

The sample is a fictional Harbor session. No API key. No network.

```bash
npm run build
margin demo
```

That prints the proof, writes `margin-report.html`, and serves the visual report at [http://127.0.0.1:7432](http://127.0.0.1:7432).

Offline, skip the server:

```bash
npm run build
margin demo --no-serve
open margin-report.html
```

Inspect the bundled clippings as files that were sent to a model. Build first if `dist/` is missing:

```bash
npm run build
margin inspect samples/clippings
margin report samples/harbor-session.json --out harbor.html
margin trim samples/harbor-session.json --out harbor-trim.json
```

## What you pass in

| Input | What margin reads |
| --- | --- |
| Chat JSON with `messages` | System, user, assistant, tool calls, tool results |
| JSONL | One message or event per line |
| `{ "sections": [...] }` | Margin’s own dump form |
| A directory | Each text file is a galley slip |
| Plain text | Role headings if present, otherwise one slip |

## Example output

```
margin  ·  copy desk for the context window
────────────────────────────────────────────────────────────────
Proof     Harbor — March timezone failure
Count     9,604 estimated tokens   (heuristic, not a model tokenizer)
Galleys   28 sections

The lede  — kept
  stet  Task instructions            215
  stet  User request                  56
  stet  User follow-up                65

Largest pieces
   1. run_tests → npm test -- test/ti…    3,671  █████░░░░░░░  stale
   2. grep → src                          3,659  █████░░░░░░░  dele

Repeated content
  repeat  ×2  extra 437  import { zoneOffset } from "./zones.js"; ...
  repeat  ×3  extra 196  harbor/ README.md package.json src/ ...

Stale tool output
  stale  run_tests → npm test -- test/ti… 3,671
         A later run_tests result for npm test -- test/tides.test.js replaces this one.

Suggested trim  — task instructions stay
  Keep 1,581 estimated tokens. Mark 6 sections for the cut.
  9,604 → 1,581 estimated tokens.
```

Run `npm run build && node dist/cli.js demo --no-serve` for the live counts. They are estimates from the heuristic, and they can shift if the sample is regenerated.

The visual report is a typeset sheet: a token measure down the left, the galley in the middle, margin notes on the right, and the cut at the foot. Click a slip to read it.

## Marks

| Mark | Meaning |
| --- | --- |
| stet | Let it stand. Task instructions and the latest useful result. |
| repeat | The same text is set again later. |
| stale | A later tool result replaces this one, or nothing after it refers to the target. |
| echo | An assistant note restates a tool dump. |
| dele | Drop or stub. |

## Limitations

- Counts are estimates from `heuristic-v1`. They are not tiktoken, not a vendor tokenizer, and not a bill.
- Margin does not know any model’s context-window limit. It will not print “of 128k” or a similar figure.
- Stale and repeat detection is rule-based. A rewritten tool result with the same target is treated as a replacement. A genuinely new question that happens to reuse a path may be marked stale.
- Directory mode skips binary files, `node_modules`, and `.git`.
- The trim writes stubs. It does not promise the model will behave the same on the shortened galley.
- Margin does not upload transcripts. The visual report is a local HTML file.

## License

MIT
