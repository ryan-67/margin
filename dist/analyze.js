import { countTokens } from "./tokens.js";
import { applyTrim } from "./trim.js";
const REPEAT_MIN_TOKENS = 24;
const BLOCK_MIN_CHARS = 180;
export function analyze(dump) {
    const counts = {};
    let totalValue = 0;
    for (const section of dump.sections) {
        const count = countTokens(section.text);
        counts[section.id] = count;
        totalValue += count.value;
    }
    const total = {
        value: totalValue,
        kind: "estimate",
        method: "heuristic-v1",
    };
    const largest = dump.sections
        .map((section) => ({
        sectionId: section.id,
        tokens: counts[section.id].value,
        share: totalValue === 0 ? 0 : counts[section.id].value / totalValue,
    }))
        .sort((a, b) => b.tokens - a.tokens)
        .slice(0, 8);
    const repeats = findRepeats(dump.sections, counts);
    const stale = findStale(dump.sections, counts);
    const echoes = findEchoes(dump.sections, counts);
    const ledeIds = findLede(dump.sections);
    const decisions = decideTrim(dump.sections, counts, repeats, stale, echoes, ledeIds);
    const draft = {
        dump,
        counts,
        total,
        largest,
        repeats,
        stale,
        echoes,
        decisions,
        keptTokens: 0,
        droppedTokens: 0,
        ledeIds,
    };
    const trimmed = applyTrim(draft);
    return {
        ...draft,
        keptTokens: trimmed.keptTokens,
        droppedTokens: Math.max(0, totalValue - trimmed.keptTokens),
    };
}
export function findLede(sections) {
    const ids = [];
    for (const section of sections) {
        if (section.role === "system")
            ids.push(section.id);
    }
    const users = sections.filter((section) => section.role === "user");
    if (users.length > 0)
        ids.push(users[0].id);
    if (users.length > 1)
        ids.push(users[users.length - 1].id);
    if (ids.length === 0 && sections.length > 0) {
        ids.push(sections[0].id);
    }
    return [...new Set(ids)];
}
function findRepeats(sections, counts) {
    const groups = new Map();
    for (const section of sections) {
        const key = fingerprint(section.text);
        if (!key)
            continue;
        if ((counts[section.id]?.value ?? 0) < REPEAT_MIN_TOKENS)
            continue;
        const list = groups.get(key) ?? [];
        list.push(section);
        groups.set(key, list);
    }
    const repeats = [];
    for (const [key, list] of groups) {
        if (list.length < 2)
            continue;
        const tokensEach = counts[list[0].id].value;
        repeats.push({
            fingerprint: key,
            preview: preview(list[0].text),
            sectionIds: list.map((section) => section.id),
            copies: list.length,
            tokensEach,
            extraTokens: tokensEach * (list.length - 1),
        });
    }
    const blockRepeats = findRepeatedBlocks(sections, counts);
    for (const block of blockRepeats) {
        const already = repeats.some((group) => group.sectionIds.length === block.sectionIds.length &&
            group.sectionIds.every((id) => block.sectionIds.includes(id)));
        if (!already)
            repeats.push(block);
    }
    return repeats.sort((a, b) => b.extraTokens - a.extraTokens);
}
function findRepeatedBlocks(sections, counts) {
    const seen = new Map();
    for (const section of sections) {
        const blocks = section.text.split(/\n{2,}/);
        for (const block of blocks) {
            const normalized = normalize(block);
            if (normalized.length < BLOCK_MIN_CHARS)
                continue;
            const key = fingerprint(normalized);
            const entry = seen.get(key) ?? { ids: new Set(), text: block };
            entry.ids.add(section.id);
            seen.set(key, entry);
        }
    }
    const groups = [];
    for (const [key, entry] of seen) {
        if (entry.ids.size < 2)
            continue;
        const tokensEach = countTokens(entry.text).value;
        if (tokensEach < REPEAT_MIN_TOKENS)
            continue;
        const sectionIds = [...entry.ids];
        groups.push({
            fingerprint: `block:${key}`,
            preview: preview(entry.text),
            sectionIds,
            copies: sectionIds.length,
            tokensEach,
            extraTokens: tokensEach * (sectionIds.length - 1),
        });
    }
    return groups.filter((group) => group.sectionIds.some((id) => (counts[id]?.value ?? 0) >= REPEAT_MIN_TOKENS));
}
function findStale(sections, counts) {
    const stale = [];
    const lastByTarget = new Map();
    for (const section of sections) {
        if (section.role !== "tool")
            continue;
        const key = toolKey(section);
        if (!key)
            continue;
        const previous = lastByTarget.get(key);
        if (previous) {
            stale.push({
                sectionId: previous.id,
                keptId: section.id,
                reason: `A later ${section.toolName ?? "tool"} result for ${section.toolTarget ?? "the same target"} replaces this one.`,
                tokens: counts[previous.id].value,
            });
        }
        lastByTarget.set(key, section);
    }
    const laterText = sections
        .filter((section) => section.role === "user" || section.role === "assistant")
        .map((section) => section.text)
        .join("\n");
    for (const section of sections) {
        if (section.role !== "tool")
            continue;
        if (stale.some((item) => item.sectionId === section.id))
            continue;
        if ((counts[section.id]?.value ?? 0) < 80)
            continue;
        const target = section.toolTarget;
        if (!target)
            continue;
        const mentionedLater = sections
            .slice(section.index + 1)
            .some((later) => later.text.includes(target) ||
            (later.toolTarget && later.toolTarget === target));
        const stillLive = laterText.includes(basenameSafe(target));
        if (!mentionedLater && !stillLive && section.index < sections.length - 3) {
            stale.push({
                sectionId: section.id,
                keptId: section.id,
                reason: `Nothing after this turn refers to ${target}.`,
                tokens: counts[section.id].value,
            });
        }
    }
    return stale;
}
function findEchoes(sections, counts) {
    const echoes = [];
    const tools = sections.filter((section) => section.role === "tool" && (counts[section.id]?.value ?? 0) >= 40);
    for (const tool of tools) {
        const needle = normalize(tool.text).slice(0, 240);
        if (needle.length < 80)
            continue;
        for (const later of sections.slice(tool.index + 1)) {
            if (later.role !== "assistant" && later.role !== "user")
                continue;
            if (normalize(later.text).includes(needle)) {
                echoes.push({
                    sectionId: later.id,
                    echoedFrom: tool.id,
                    tokens: counts[later.id].value,
                    preview: preview(later.text),
                });
                break;
            }
        }
    }
    return echoes;
}
function decideTrim(sections, counts, repeats, stale, echoes, ledeIds) {
    const lede = new Set(ledeIds);
    const staleIds = new Set(stale.map((item) => item.sectionId));
    const echoIds = new Set(echoes.map((item) => item.sectionId));
    const dropRepeats = new Set();
    for (const group of repeats) {
        if (group.fingerprint.startsWith("block:"))
            continue;
        const ids = group.sectionIds.filter((id) => !lede.has(id));
        for (const id of ids.slice(0, -1))
            dropRepeats.add(id);
    }
    const lastAssistant = [...sections].reverse().find((s) => s.role === "assistant");
    const lastToolByKey = new Map();
    for (const section of sections) {
        if (section.role === "tool") {
            const key = toolKey(section);
            if (key)
                lastToolByKey.set(key, section.id);
        }
    }
    const latestTools = new Set(lastToolByKey.values());
    return sections.map((section) => {
        if (lede.has(section.id)) {
            return {
                sectionId: section.id,
                action: "keep",
                mark: "stet",
                reason: "Task instructions stay. The trim keeps the lede.",
            };
        }
        if (dropRepeats.has(section.id)) {
            return {
                sectionId: section.id,
                action: "drop",
                mark: "repeat",
                reason: "The same text is set again later. Keep the last impression.",
            };
        }
        if (staleIds.has(section.id) && section.role === "tool") {
            return {
                sectionId: section.id,
                action: "stub",
                mark: "stale",
                reason: "Stale tool output. Leave a one-line stub so the turn still reads.",
            };
        }
        if (echoIds.has(section.id) && (counts[section.id]?.value ?? 0) > 60) {
            return {
                sectionId: section.id,
                action: "stub",
                mark: "echo",
                reason: "This restates a tool result already in the galley.",
            };
        }
        if (section.role === "tool" && !latestTools.has(section.id) && (counts[section.id]?.value ?? 0) > 200) {
            return {
                sectionId: section.id,
                action: "stub",
                mark: "dele",
                reason: "A later result covers this work. Keep a stub, drop the dump.",
            };
        }
        if (section.id === lastAssistant?.id || section.role === "user") {
            return {
                sectionId: section.id,
                action: "keep",
                mark: "stet",
                reason: "Needed to follow the current turn.",
            };
        }
        if (latestTools.has(section.id)) {
            const tokens = counts[section.id]?.value ?? 0;
            if (tokens > 800) {
                return {
                    sectionId: section.id,
                    action: "stub",
                    mark: "dele",
                    reason: "Latest result for this target, but the dump is oversized. Keep a stub.",
                };
            }
            return {
                sectionId: section.id,
                action: "keep",
                mark: "stet",
                reason: "Latest result for this target.",
            };
        }
        return {
            sectionId: section.id,
            action: "keep",
            mark: "stet",
            reason: "Still in play.",
        };
    });
}
export function fingerprint(text) {
    const normalized = normalize(text);
    if (!normalized)
        return "";
    let hash = 2166136261;
    for (let i = 0; i < normalized.length; i++) {
        hash ^= normalized.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
    }
    return (hash >>> 0).toString(16);
}
export function normalize(text) {
    return text.replace(/\s+/g, " ").trim().toLowerCase();
}
function preview(text, length = 88) {
    const flat = text.replace(/\s+/g, " ").trim();
    return flat.length <= length ? flat : `${flat.slice(0, length - 1)}…`;
}
function toolKey(section) {
    if (!section.toolName && !section.toolTarget)
        return undefined;
    return `${section.toolName ?? "tool"}::${section.toolTarget ?? section.label}`;
}
function basenameSafe(target) {
    const parts = target.split(/[\\/]/);
    return parts[parts.length - 1] || target;
}
//# sourceMappingURL=analyze.js.map