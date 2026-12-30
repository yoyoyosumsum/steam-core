import type { TexDef } from './contract';
import type { Painter } from './pixelCanvas';

/** 街専用のタイル・建物・小物（町担当が定義する） */
export const TOWN_TEX: Record<string, TexDef> = {};
export const townPainters: Record<string, Painter> = {};
