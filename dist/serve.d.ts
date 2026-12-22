import type { Analysis } from "./types.js";
export declare function serveReport(analysis: Analysis, port: number): Promise<{
    url: string;
    close: () => void;
}>;
