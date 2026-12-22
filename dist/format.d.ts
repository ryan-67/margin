import type { Analysis, Section } from "./types.js";
export declare function formatProof(analysis: Analysis): string;
export declare function formatHelp(): string;
export declare function sectionById(analysis: Analysis, id: string): Section | undefined;
