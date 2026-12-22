/**
 * Deterministic heuristic. Not a vendor tokenizer.
 *
 * Words of four letters or fewer count as one token. Longer identifiers
 * count as one token per four characters. Punctuation marks count
 * individually. Newlines count. The result is always labeled an estimate.
 */
export function estimateTokens(text) {
    if (!text)
        return 0;
    let tokens = 0;
    const parts = text.split(/(\s+)/u);
    for (const part of parts) {
        if (!part)
            continue;
        if (/^\s+$/u.test(part)) {
            tokens += (part.match(/\n/g) ?? []).length;
            continue;
        }
        const chunks = part.split(/([^\p{L}\p{N}_]+)/u).filter(Boolean);
        for (const chunk of chunks) {
            if (/^[^\p{L}\p{N}_]+$/u.test(chunk)) {
                tokens += [...chunk].length;
            }
            else if ([...chunk].length <= 4) {
                tokens += 1;
            }
            else {
                tokens += Math.ceil([...chunk].length / 4);
            }
        }
    }
    return Math.max(tokens, 1);
}
export function countTokens(text) {
    return {
        value: estimateTokens(text),
        kind: "estimate",
        method: "heuristic-v1",
    };
}
export function formatCount(count) {
    const n = count.value.toLocaleString("en-US");
    return count.kind === "estimate" ? `${n} estimated tokens` : `${n} tokens`;
}
export function formatNumber(n) {
    return n.toLocaleString("en-US");
}
//# sourceMappingURL=tokens.js.map