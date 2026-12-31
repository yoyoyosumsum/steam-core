import { describe, expect, it } from 'vitest';
import { chordAt, compile, noteToMidi, parseBar, parseChord, STEPS_PER_BAR } from '../../src/audio/notation';
import { SONGS } from '../../src/audio/songs';
import { DRUM_HITS } from '../../src/audio/synth';

describe('楽譜の記法', () => {
  it('音名・コード・小節を読む', () => {
    expect(noteToMidi('A4')).toBe(69);
    expect(noteToMidi('Bb3')).toBe(58);
    expect(parseChord('C/E')).toMatchObject({ root: 0, bass: 4, tones: [0, 4, 7] });
    expect(chordAt('F Fm', 0).tones).toEqual([5, 9, 0]);
    expect(chordAt('F Fm', 8).tones).toEqual([5, 8, 0]);
    expect(parseBar('C4:4 -:12')).toHaveLength(2);
  });
  it('長さが合わない小節は弾く', () => {
    expect(() => parseBar('C4:4 D4:4')).toThrow();
    expect(() => parseBar('C4:12 D4:8')).toThrow();
  });
});

describe.each(Object.entries(SONGS))('曲 %s', (key, def) => {
  const song = compile(def); // 全パートの小節数・拍数が合わなければここで例外になる

  it('全パートが同じ小節数で、展開のある長さを持つ', () => {
    for (const p of song.parts) { expect(p.bars).toHaveLength(song.bars); expect(p.drums).toHaveLength(song.bars); }
    expect(song.bars).toBeGreaterThanOrEqual(key === 'gameover' ? 4 : 16);
    if (def.loopFrom !== null) expect(def.loopFrom).toBeLessThan(song.bars);
  });
  it('音が小節からはみ出さず、鳴らせる音域に収まる', () => {
    for (const p of song.parts) for (const bar of p.bars) for (const n of bar) {
      expect(n.step + n.len).toBeLessThanOrEqual(STEPS_PER_BAR);
      for (const m of n.midi) { expect(m).toBeGreaterThanOrEqual(28); expect(m).toBeLessThanOrEqual(103); }
    }
  });
  it('旋律の長い音は、その場のコードと半音でぶつからない', () => {
    const clashes: string[] = [];
    for (const p of song.parts) {
      if (!p.def.notes) continue;
      const shift = (def.transpose ?? 0) + (p.def.shift ?? 0);
      p.bars.forEach((bar, b) => bar.forEach((n) => {
        if (n.len < 6) return;
        const { tones } = chordAt(def.chords[b], n.step);
        for (const m of n.midi) {
          const pc = ((m - shift) % 12 + 12) % 12;
          // コードの構成音の半音上に長く居座る音（アヴォイド）だけを問題にする
          if (!tones.includes(pc) && tones.includes((pc + 11) % 12)) clashes.push(`${p.def.name} ${b + 1}小節目 ${def.chords[b]} pc=${pc}`);
        }
      }));
    }
    expect(clashes).toEqual([]);
  });
  it('知らない打楽器の文字が無い', () => {
    for (const p of song.parts) for (const bar of p.drums) for (const d of bar) expect(DRUM_HITS).toContain(d.hit);
  });
});

describe('作品としてのつながり', () => {
  it('ボスの攻撃と守備は、テンポ・小節割り・ループ位置が同じ', () => {
    const { boss_attack: a, boss_defense: d } = SONGS;
    expect([d.bpm, d.chords, d.loopFrom, d.group]).toEqual([a.bpm, a.chords, a.loopFrom, a.group]);
  });
  it('街は、直した数が増えるほど音数が増える', () => {
    const { parts } = compile(SONGS.town);
    const count = (n: number) => parts
      .filter(({ def: { layers } }) => !layers || (n >= layers[0] && n <= layers[1]))
      .reduce((s, p) => s + [...p.bars, ...p.drums].flat().length, 0);
    const c = [0, 1, 2, 3, 4, 5, 6].map(count);
    for (let i = 1; i < c.length; i++) expect(c[i]).toBeGreaterThan(c[i - 1]);
  });
});
