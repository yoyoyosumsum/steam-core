// 楽譜の記法と、それを「何小節目の何ステップに何の音」へ展開する処理。Web Audio 非依存。
//
//  音符   'C5:4 -:2 E5+G5:10'  … 音名:長さ（16分音符いくつ分か）。- は休符、+ で和音。1小節の合計は必ず 16
//  伴奏   'r:4 x:2 -:2 3:8'    … その小節のコードから音を拾う
//            r=ベース音(分数コードの分母) f=5度 R=ベースの1オクターブ上
//            1〜4=コードの構成音を低い順に / 5〜8=その1オクターブ上 / x=和音まるごと
//  打楽器 'k...s...k.k.s...'   … 1文字=16分音符ひとつ。. は休み
//  コード 'Am7' 'C/E'、1小節に2つなら 'F Fm'
export const STEPS_PER_BAR = 16;

const NAMES: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const QUALITIES: Record<string, number[]> = {
  '': [0, 4, 7], m: [0, 3, 7], '7': [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11],
  '6': [0, 4, 7, 9], add9: [0, 2, 4, 7], '9': [0, 2, 4, 10], sus4: [0, 5, 7], '7sus4': [0, 5, 7, 10], dim: [0, 3, 6],
};

export type InstName =
  | 'musicbox' | 'lead' | 'lead2' | 'whistle' | 'organ' | 'pad' | 'pluck' | 'marimba' | 'bell' | 'brass' | 'reed'
  | 'tuba' | 'bass' | 'growl' | 'drums';

export interface PartDef {
  name: string;
  inst: InstName;
  vol: number;
  /** -1..1 */
  pan?: number;
  /** エコーへ送る量 0..1 */
  echo?: number;
  /** 旋律: 全小節ぶん */
  notes?: readonly string[];
  /** 伴奏: 小節順に繰り返す。長さは曲の小節数の約数 */
  pattern?: readonly string[];
  /** 打楽器: 小節順に繰り返す */
  drum?: readonly string[];
  /** pattern の音域の下端 */
  base?: string;
  /** 半音単位の移調 */
  shift?: number;
  /** 街BGM用: この数以上（以下）のNPCを直していると鳴る */
  layers?: readonly [number, number];
}
export interface SongDef {
  bpm: number;
  /** 小節数。chords の長さと同じ */
  chords: readonly string[];
  /** ループで戻る先の小節。null なら1回で終わる */
  loopFrom: number | null;
  transpose?: number;
  /** 曲ごとの音量そろえ */
  gain: number;
  /** 同じ名前の曲どうしは、切り替えても小節位置を引き継ぐ */
  group?: string;
  parts: readonly PartDef[];
}

export interface NoteEvent { step: number; len: number; midi: number[] }
export interface DrumEvent { step: number; hit: string }
/** bars[小節][] */
export interface CompiledPart { def: PartDef; bars: NoteEvent[][]; drums: DrumEvent[][] }
export interface CompiledSong { def: SongDef; bars: number; parts: CompiledPart[] }

const pitchClass = (s: string): [pc: number, rest: string] => {
  const m = /^([A-G])([#b]?)(.*)$/.exec(s);
  if (!m) throw new Error(`音名を読めない: "${s}"`);
  return [(NAMES[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12) % 12, m[3]];
};
export function noteToMidi(s: string): number {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(s);
  if (!m) throw new Error(`音名を読めない: "${s}"`);
  return NAMES[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (Number(m[3]) + 1) * 12;
}
export const midiToHz = (m: number): number => 440 * 2 ** ((m - 69) / 12);

export interface Chord { root: number; bass: number; fifth: number; tones: number[] }
export function parseChord(s: string): Chord {
  const [body, bass] = s.split('/');
  const [root, q] = pitchClass(body);
  const iv = QUALITIES[q];
  if (!iv) throw new Error(`コードを読めない: "${s}"`);
  return { root, bass: bass ? pitchClass(bass)[0] : root, fifth: (root + (q === 'dim' ? 6 : 7)) % 12, tones: iv.map((i) => (root + i) % 12) };
}
/** その小節の step 時点のコード */
export function chordAt(bar: string, step: number): Chord {
  const list = bar.split(' ').filter(Boolean);
  return parseChord(list[Math.min(list.length - 1, Math.floor((step / STEPS_PER_BAR) * list.length))]);
}

/** 1小節を [記号, 長さ, 開始] に分解し、合計が16であることを確かめる */
export function parseBar(bar: string): { sym: string; len: number; step: number }[] {
  let step = 0;
  const out = bar.trim().split(/\s+/).map((tok) => {
    const m = /^(.+?):(\d+)$/.exec(tok);
    if (!m) throw new Error(`音符を読めない: "${tok}" in "${bar}"`);
    const ev = { sym: m[1], len: Number(m[2]), step };
    step += ev.len;
    return ev;
  });
  if (step !== STEPS_PER_BAR) throw new Error(`小節の長さが ${step}/16: "${bar}"`);
  return out;
}

/** pc を [base, base+12) に収める */
const place = (pc: number, base: number): number => base + ((pc - base) % 12 + 12) % 12;

function resolve(sym: string, chord: Chord, base: number): number[] {
  if (sym === 'r') return [place(chord.bass, base)];
  if (sym === 'R') return [place(chord.bass, base) + 12];
  if (sym === 'f') return [place(chord.fifth, base)];
  const voiced = chord.tones.map((t) => place(t, base)).sort((a, b) => a - b);
  if (sym === 'x') return voiced;
  const n = Number(sym);
  if (!Number.isInteger(n) || n < 1 || n > 8) throw new Error(`伴奏の記号を読めない: "${sym}"`);
  const i = (n - 1) % 4;
  const oct = n > 4 ? 12 : 0;
  // 3和音の4番目は、一番下の音のオクターブ上
  return [(i < voiced.length ? voiced[i] : voiced[i - voiced.length] + 12) + oct];
}

export function compile(def: SongDef): CompiledSong {
  const bars = def.chords.length;
  const tr = def.transpose ?? 0;
  const parts = def.parts.map((p): CompiledPart => {
    const shift = tr + (p.shift ?? 0);
    const src = p.notes ?? p.pattern ?? p.drum;
    if (!src) throw new Error(`${p.name}: 音符が無い`);
    if (p.notes ? src.length !== bars : bars % src.length !== 0) throw new Error(`${p.name}: ${src.length}小節（曲は${bars}小節）`);
    const base = p.base ? noteToMidi(p.base) : 60;
    const out: CompiledPart = { def: p, bars: [], drums: [] };
    for (let b = 0; b < bars; b++) {
      const bar = src[b % src.length];
      if (p.drum) {
        const s = bar.replace(/\s/g, '');
        if (s.length !== STEPS_PER_BAR) throw new Error(`${p.name}: 打楽器の小節が ${s.length}/16: "${bar}"`);
        out.drums.push([...s].flatMap((hit, step) => (hit === '.' ? [] : [{ step, hit }])));
        out.bars.push([]);
        continue;
      }
      out.drums.push([]);
      out.bars.push(parseBar(bar).filter((e) => e.sym !== '-').map((e) => ({
        step: e.step, len: e.len,
        midi: (p.notes ? e.sym.split('+').map(noteToMidi) : resolve(e.sym, chordAt(def.chords[b], e.step), base)).map((m) => m + shift),
      })));
    }
    return out;
  });
  return { def, bars, parts };
}
export const stepSeconds = (bpm: number): number => 60 / bpm / 4;
