import type { Dump } from "./types.js";
export declare function loadDump(paths: string[]): Dump;
export declare function loadOne(inputPath: string): Dump;
export declare function stringifyContent(content: unknown): string;
export declare function extractTarget(args: unknown): string | undefined;
