export type Role = "system" | "user" | "assistant" | "tool" | "file" | "other";
export type Mark = "stet" | "dele" | "repeat" | "stale" | "echo";
export interface Section {
    id: string;
    index: number;
    role: Role;
    label: string;
    text: string;
    toolName?: string;
    toolTarget?: string;
    toolCallId?: string;
    source?: string;
}
export interface Dump {
    title: string;
    source: string;
    format: string;
    sections: Section[];
}
export interface TokenCount {
    value: number;
    kind: "estimate" | "tokenizer";
    method: string;
}
export interface RepeatGroup {
    fingerprint: string;
    preview: string;
    sectionIds: string[];
    copies: number;
    tokensEach: number;
    extraTokens: number;
}
export interface StaleItem {
    sectionId: string;
    keptId: string;
    reason: string;
    tokens: number;
}
export interface EchoItem {
    sectionId: string;
    echoedFrom: string;
    tokens: number;
    preview: string;
}
export interface TrimDecision {
    sectionId: string;
    action: "keep" | "drop" | "stub";
    mark: Mark;
    reason: string;
}
export interface Analysis {
    dump: Dump;
    counts: Record<string, TokenCount>;
    total: TokenCount;
    largest: Array<{
        sectionId: string;
        tokens: number;
        share: number;
    }>;
    repeats: RepeatGroup[];
    stale: StaleItem[];
    echoes: EchoItem[];
    decisions: TrimDecision[];
    keptTokens: number;
    droppedTokens: number;
    ledeIds: string[];
}
export interface TrimResult {
    title: string;
    keptTokens: number;
    originalTokens: number;
    sections: Array<{
        id: string;
        role: Role;
        label: string;
        text: string;
        stubbed: boolean;
    }>;
}
