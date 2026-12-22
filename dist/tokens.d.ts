import type { TokenCount } from "./types.js";
/**
 * Deterministic heuristic. Not a vendor tokenizer.
 *
 * Words of four letters or fewer count as one token. Longer identifiers
 * count as one token per four characters. Punctuation marks count
 * individually. Newlines count. The result is always labeled an estimate.
 */
export declare function estimateTokens(text: string): number;
export declare function countTokens(text: string): TokenCount;
export declare function formatCount(count: TokenCount): string;
export declare function formatNumber(n: number): string;
