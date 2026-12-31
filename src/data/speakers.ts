import type { SpeakerId, VoiceId } from '../types';

export interface Speaker { name: string; face?: string; voice: VoiceId; defaultFace: number }

export const SPEAKERS: Record<SpeakerId, Speaker> = {
  narr: { name: '', voice: 'narr', defaultFace: 0 },
  system: { name: '', voice: 'system', defaultFace: 0 },
  hero: { name: '技師の少年', face: 'face_hero', voice: 'hero', defaultFace: 1 },
  lantern: { name: 'カンテラ', face: 'face_lantern', voice: 'lantern', defaultFace: 1 },
  boiler: { name: 'ボイラー1号', face: 'face_boiler', voice: 'boiler', defaultFace: 1 },
  valve: { name: 'ヴァルヴ', face: 'face_valve', voice: 'valve', defaultFace: 1 },
  spark: { name: 'スパーク', face: 'face_spark', voice: 'spark', defaultFace: 1 },
  clock: { name: 'クロック', face: 'face_clock', voice: 'clock', defaultFace: 1 },
  furnace: { name: 'ファーネス', face: 'face_furnace', voice: 'furnace', defaultFace: 1 },
  giant: { name: '暴走蒸気巨兵', face: 'face_giant', voice: 'giant', defaultFace: 0 },
};
