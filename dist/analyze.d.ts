import type { Analysis, Dump, Section } from "./types.js";
export declare function analyze(dump: Dump): Analysis;
export declare function findLede(sections: Section[]): string[];
export declare function fingerprint(text: string): string;
export declare function normalize(text: string): string;
