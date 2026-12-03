import type { Context } from "@deepseek-ai/cordis";
export declare const name: string;
export declare const inject: string[];
export declare function apply(ctx: Context, config?: { directory?: string; sessionPrefix?: string; tmuxSocket?: string; terminals?: boolean }): void;
