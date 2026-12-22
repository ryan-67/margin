import { estimateTokens } from "./tokens.js";
export function applyTrim(analysis) {
    const byId = new Map(analysis.dump.sections.map((section) => [section.id, section]));
    const sections = [];
    for (const decision of analysis.decisions) {
        const section = byId.get(decision.sectionId);
        if (!section)
            continue;
        if (decision.action === "drop")
            continue;
        if (decision.action === "stub") {
            const stub = stubText(section.label, analysis.counts[section.id].value, decision.reason);
            sections.push({
                id: section.id,
                role: section.role,
                label: section.label,
                text: stub,
                stubbed: true,
            });
            continue;
        }
        sections.push({
            id: section.id,
            role: section.role,
            label: section.label,
            text: section.text,
            stubbed: false,
        });
    }
    const keptTokens = sections.reduce((sum, section) => sum + estimateTokens(section.text), 0);
    return {
        title: analysis.dump.title,
        keptTokens,
        originalTokens: analysis.total.value,
        sections,
    };
}
function stubText(label, tokens, reason) {
    return `[margin stub] ${label} — ${tokens.toLocaleString("en-US")} estimated tokens dropped. ${reason}`;
}
export function trimToJson(result) {
    return JSON.stringify({
        title: result.title,
        note: "Trimmed by margin. Token counts are estimates. Task instructions were kept.",
        originalEstimatedTokens: result.originalTokens,
        keptEstimatedTokens: result.keptTokens,
        messages: result.sections.map((section) => ({
            role: section.role === "tool" ? "tool" : section.role === "file" ? "user" : section.role,
            name: section.label,
            content: section.text,
        })),
    }, null, 2);
}
//# sourceMappingURL=trim.js.map