// 灯り番が教えてくれること
import { describe, expect, it } from 'vitest';
import { createBoard, dropPiece, parseRows } from '../../src/core/board';
import { PracticeGoal } from '../../src/core/practice';
import { canFinish } from '../../src/core/solver';
import { AREAS } from '../../src/data/areas';
import * as lessons from '../../src/data/lessons';
import { BOSSES } from '../../src/data/bosses';
import { CORES } from '../../src/data/cores';
import { NEED_CORE_TEXT, NPCS, NPC_IDS } from '../../src/data/npcs';
import * as districts from '../../src/data/districtMaps';
import * as town from '../../src/data/townMap';
import * as ways from '../../src/data/wayMaps';
import * as tunnel from '../../src/data/tunnelMap';
import { ACTIONS } from '../../src/systems/input';
import type { DialogLine, Topic } from '../../src/types';

const { LESSONS } = lessons;
const strings = (v: unknown): string[] => (typeof v === 'string' ? [v] : v && typeof v === 'object' ? Object.values(v).flatMap(strings) : []);
const lines = Object.values(LESSONS).flat().flatMap((s) => s.say ?? []);

describe('教える順番', () => {
  it('教えてくれるのは灯り番だけ。1問目=画面 2問目=積みかた 3問目=切替', () => {
    expect(NPC_IDS.filter((id) => NPCS[id].teacher)).toEqual(['lantern']);
    expect(NPCS.lantern.questions.map((q) => q.teach)).toEqual(['screen', 'solid', 'switch']);
    for (const id of NPC_IDS) if (id !== 'lantern') expect(NPCS[id].questions.some((q) => q.teach || q.unlockAfter)).toBe(false);
  });
  it('切替は、新しいコアを手に入れた直後に教わる', () => {
    const { questions } = NPCS.lantern;
    expect(questions[questions.findIndex((q) => q.teach === 'switch') - 1].unlockAfter).toBe('CORE_2');
    expect(NPCS.lantern.dialogue.unlock?.length).toBeGreaterThan(0);
  });
  it('どの操作も、説明を読むだけでなく実際にやってみる', () => {
    const done = (t: Topic) => LESSONS[t].flatMap((s) => (s.practice ? [s.practice.action] : []));
    expect(done('screen')).toEqual(['move', 'rotate']);
    expect(done('switch')).toEqual(['switch']);
    expect(done('retry')).toEqual(['retry']);
  });
  it('左右移動は、動かしてから元の列に戻せたら済み', () => {
    const goal = new PracticeGoal('move', 2);
    expect([3, 4, 3].map((x) => goal.did(x))).toEqual([false, false, false]);
    expect(goal.did(2)).toBe(true);
    const left = new PracticeGoal('move', 2);
    expect([1, 0, 1, 2].map((x) => left.did(x))).toEqual([false, false, false, true]);
  });
  it('ほかの操作は、決めた回数できたら済み', () => {
    const goal = new PracticeGoal('rotate', 2, 2);
    expect([goal.did(2), goal.did(2)]).toEqual([false, true]);
    expect(new PracticeGoal('retry', 2).did(2)).toBe(true);
  });
});

describe('文面', () => {
  it('「チュートリアル」という言葉は、ゲームのどこにも出さない', () => {
    const all = strings([NPCS, lessons, town, ways, districts, tunnel, AREAS]);
    expect(all.length).toBeGreaterThan(300);
    expect(all.filter((s) => /チュートリアル|tutorial/i.test(s))).toEqual([]);
  });
  it('「お題」「ツモ」は作る側の言葉。画面とセリフには出さない', () => {
    expect(strings([NPCS, lessons, town, ways, districts, tunnel, AREAS, BOSSES, CORES]).filter((s) => /お題|ツモ/.test(s))).toEqual([]);
    // 画面のコードに直接書いた文字も、コメントを除いて調べる
    const files = import.meta.glob<string>('../../src/{scenes,ui,systems,data}/**/*.ts', { query: '?raw', import: 'default', eager: true });
    expect(Object.keys(files).length).toBeGreaterThan(30);
    const code = Object.entries(files).map(([f, src]) => [f, src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '')]);
    expect(code.filter(([, src]) => /お題|ツモ|チュートリアル/.test(src)).map(([f]) => f)).toEqual([]);
  });
  it('積んでいく四角は「モジュール」。「コア」は機械に渡すもののほうだけ', () => {
    expect(Object.values(CORES).map((c) => c.name)).toEqual(['モジュール1', 'モジュール2', 'モジュール3', 'モジュール4']);
    expect(strings(CORES).filter((s) => /コア/.test(s))).toEqual([]);
    expect(strings([NPCS, lessons, town, ways, districts, tunnel, AREAS, BOSSES]).filter((s) => /コア ?[0-9０-９]|[熱点角]コア/.test(s))).toEqual([]);
    expect(NEED_CORE_TEXT).toBe('まだモジュールが足りていないようだ');
  });
  it('灯り番は、本来の形のコアを新しく作って渡すことを、頼む前に話す', () => {
    const wake = strings(NPCS.lantern.dialogue.wake).join('');
    expect(wake).toMatch(/本来の/);
    expect(wake).toMatch(/新しい コア/);
  });
  it('ボタン名の差しこみは、実在する操作だけ', () => {
    const used = strings(lessons).flatMap((s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]));
    expect(used).toContain('select');
    for (const a of used) expect(ACTIONS).toContain(a);
  });
  it('会話箱・左の枠・吹き出しに収まる長さ（全角1・半角0.5で数える）', () => {
    const width = (s: string) => [...s].reduce((n, c) => n + (/[ -~]/.test(c) ? 0.5 : 1), 0);
    const over = (ls: readonly DialogLine[], max: number, rows: number) => ls.map((l) => l.text.replace(/\{select\}/g, '『やり直し』').replace(/\{\w+\}/g, 'L1')).filter((t) => t.split('\n').length > rows || t.split('\n').some((r) => width(r) > max));
    expect(over([...lines, ...Object.values(NPCS.lantern.dialogue).flat(2) as DialogLine[]], 29, 3)).toEqual([]);
    for (const id of NPC_IDS) for (const q of NPCS[id].questions) expect(over([{ text: q.hint ?? '' }], 11.5, 2)).toEqual([]);
    const prompts = Object.values(LESSONS).flat().flatMap((s) => (s.practice ? [{ text: s.practice.prompt }] : []));
    expect(over(prompts, 11, 2)).toEqual([]);
    expect(over([lessons.STUCK_NOTICE, lessons.STUCK_LAST_NOTICE, lessons.AFTER_RETRY_NOTICE].map((text) => ({ text })), 10, 4)).toEqual([]);
  });
});

describe('置き間違いの見分け', () => {
  const { rows, deck, solution } = NPCS.lantern.questions[2];
  const target = parseRows(rows);
  it('正しい途中経過では、一度も声をかけない', () => {
    let b = createBoard();
    for (const [c, r, x] of solution) { expect(canFinish(b, target, deck)).toBe(true); b = dropPiece(b, c, r, x)!; }
    expect(canFinish(b, target, deck)).toBe(true);
  });
  it('色ちがい・はみ出しは、置いた時点で気づく', () => {
    expect(canFinish(dropPiece(createBoard(), 'CORE_1', 0, 1)!, target, deck)).toBe(false);
    expect(canFinish(dropPiece(createBoard(), 'CORE_1', 3, 0)!, target, deck)).toBe(false);
  });
  it('見た目はお題どおりでも、先が続かない置き方に気づく', () => {
    const t = parseRows(['..RR..', '..BB..', '.BRRB.', '.BRRB.', '..BB..', '..RR..']);
    let b = createBoard();
    for (const [c, r, x] of NPCS.lantern.questions[1].solution.slice(0, 2)) b = dropPiece(b, c, r, x)!;
    expect(canFinish(b, t, ['CORE_1'])).toBe(true);
    expect(canFinish(b, t, ['CORE_2'])).toBe(false);
  });
});
