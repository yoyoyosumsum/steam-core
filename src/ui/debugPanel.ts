// F2 デバッグパネル（DOM）。遊びながら叩き直すための道具一式。
import type Phaser from 'phaser';
import { audio, type BgmKey, type SfxKey } from '../audio/index';
import { SFX_LEVEL } from '../audio/sfx';
import { SONGS } from '../audio/songs';
import { SCENES, type BossData, type PuzzleData, type SceneKey, type TownData } from '../config';
import { state } from '../core/gameState';
import { BALANCE } from '../data/balance';
import { BOSSES } from '../data/bosses';
import { CORE_IDS, CORES } from '../data/cores';
import { NPC_IDS, NPCS } from '../data/npcs';
import { bus, debug, probe, type DebugEvent } from '../systems/debug';
import { input } from '../systems/input';

const TUNE_KEY = 'steam-core-tuning-v1';
const OPEN_KEY = 'steam-core-debug-open-v1';

// ---------------------------------------------------------------- 数値調整
type Obj = Record<string, unknown>;
const TUNABLES: Record<string, Obj> = {
  ...(BALANCE as unknown as Record<string, Obj>),
  giant: BOSSES.giant as unknown as Obj,
};
/** ボスは dialogue 等も持つので、触る項目だけを挙げる */
const ONLY: Record<string, string[]> = { giant: ['hp', 'playerHp'] };
const GROUP_LABEL: Record<string, string> = {
  puzzle: '通常戦', boss: 'ボス戦（攻撃ターン）', defense: 'ボス戦（守備モード）', input: '操作の連続入力', town: '街', field: '街の仕掛け', giant: 'HP（次の戦闘から）',
};
/** 表示名・最小・最大・刻み。ここに無い項目も自動で出る */
const META: Record<string, [label: string, min: number, max: number, step: number]> = {
  'puzzle.gravityMs': ['落下 1マスms', 100, 4000, 50],
  'puzzle.softDropRate': ['下を押したときの落下倍率', 1, 30, 0.5],
  'puzzle.lockDelayMs': ['固定までの猶予 ms', 0, 2000, 20],
  'puzzle.softLockRate': ['下を押したときの固定倍率', 1, 20, 0.5],
  'boss.gravityMs': ['落下 1マスms', 100, 3000, 50],
  'boss.softDropRate': ['下を押したときの落下倍率', 1, 30, 0.5],
  'boss.lockDelayMs': ['固定までの猶予 ms', 0, 1500, 20],
  'boss.softLockRate': ['下を押したときの固定倍率', 1, 20, 0.5],
  'boss.attackMs': ['攻撃ターン ms', 5000, 90000, 500],
  'boss.defenseMs': ['守備ターン ms', 3000, 40000, 500],
  'boss.damagePerCell': ['1マスのダメージ', 1, 10, 1],
  'boss.perfectMultiplier': ['パーフェクト倍率', 1, 5, 0.1],
  'defense.shieldW': ['シールドの幅 px', 16, 140, 2],
  'defense.shieldSpeed': ['シールドの速さ', 60, 700, 10],
  'defense.bulletSpeed': ['弾の速さ', 30, 400, 5],
  'defense.steamDamage': ['蒸気弾のダメージ', 0, 50, 1],
  'defense.voltDamage': ['電撃弾のダメージ', 0, 50, 1],
  'defense.coolBonusMs': ['冷却セルの延長 ms', 0, 6000, 100],
  'defense.coolBonusMaxMs': ['延長の上限 ms', 0, 20000, 500],
  'input.dasMs': ['連続入力の開始 ms', 60, 400, 5],
  'input.arrMs': ['連続入力の間隔 ms', 10, 150, 5],
  'field.pipeHoldMs': ['広場: 格子に乗って飛ぶまで ms', 0, 1500, 20],
  'field.pipeFlyMs': ['広場: 飛んでいる時間 ms', 200, 2000, 10],
  'field.gearQuarterMs': ['時計塔: 四分の一回転 ms', 400, 3000, 20],
  'field.gearHeatQuarters': ['時計塔: 熱の上限（四分の一回転いくつ分）', 2, 12, 0.1],
  'field.shockMs': ['配電街: しびれる時間 ms', 0, 2000, 20],
  'field.shockSafeMs': ['配電街: しびれた後の無敵 ms', 0, 3000, 50],
  'field.steamSpeed': ['溶鉱炉: 蒸気の速さ タイル/秒', 0.5, 8, 0.1],
  'field.steamGapMs': ['溶鉱炉: 蒸気の間隔 ms', 400, 4000, 10],
  'field.steamGapShrinkMs': ['溶鉱炉: 受けるたびに縮む間隔 ms', 0, 200, 5],
  'field.steamGapFloorMs': ['溶鉱炉: 間隔の下限 ms', 300, 3000, 10],
  'field.steamGapFloorAllMs': ['溶鉱炉: 3本そろった後の下限 ms', 300, 3000, 10],
  'field.steamFarMs': ['溶鉱炉: 端から端へのとき足す ms', 0, 1500, 10],
  'field.fireGrow': ['溶鉱炉: 1発の間に広がる火 タイル', 0, 2, 0.05],
  'field.firePush': ['溶鉱炉: 当たると戻る火 タイル', 0, 3, 0.05],
  'field.lidReach': ['溶鉱炉: ふたの幅（片側）タイル', 0.3, 2, 0.02],
  'town.walkSpeed': ['歩く速さ', 40, 400, 2],
  'town.runRate': ['走る倍率', 1, 4, 0.1],
  'giant.hp': ['ボスHP', 20, 2000, 10],
  'giant.playerHp': ['自分のHP', 10, 500, 5],
};
interface Tunable { path: string; label: string; min: number; max: number; step: number; def: number; get(): number; set(v: number): void }

function collectTunables(): Map<string, Tunable[]> {
  const out = new Map<string, Tunable[]>();
  for (const [group, obj] of Object.entries(TUNABLES)) {
    const keys = ONLY[group] ?? Object.keys(obj).filter((k) => typeof obj[k] === 'number');
    out.set(group, keys.map((k) => {
      const path = `${group}.${k}`;
      const def = obj[k] as number;
      const [label, min, max, step] = META[path] ?? [k, 0, Math.max(1, def * 4), def < 5 ? 0.1 : 1];
      return { path, label, min, max, step, def, get: () => obj[k] as number, set: (v) => { obj[k] = v; } };
    }));
  }
  return out;
}

const readStore = (key: string): Record<string, number> => {
  try { return JSON.parse(localStorage.getItem(key) ?? '{}') as Record<string, number>; } catch { return {}; }
};
const writeStore = (key: string, v: unknown): void => { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* noop */ } };

// ---------------------------------------------------------------- 見た目
const CSS = `
#dbg{position:fixed;top:0;right:0;bottom:0;width:min(330px,94vw);z-index:50;overflow-y:auto;overscroll-behavior:contain;box-sizing:border-box;
 background:rgba(23,19,26,.93);color:#f8efd8;border-left:2px solid #a3762c;font:13px/1.45 system-ui,"Hiragino Sans","Noto Sans JP",sans-serif;
 touch-action:pan-y;user-select:none;-webkit-user-select:none;padding-bottom:24px}
#dbg[hidden]{display:none}
#dbg *{box-sizing:border-box}
#dbg header{position:sticky;top:0;z-index:1;display:flex;gap:8px;align-items:center;padding:8px 10px;background:#241e26;border-bottom:1px solid #6b4a1e}
#dbg header b{color:#f7dc86;font-size:14px;flex:1}
#dbg details{border-bottom:1px solid #3b2f36}
#dbg summary{padding:9px 10px;cursor:pointer;color:#d9a741;font-weight:600;outline:none}
#dbg .in{padding:0 10px 12px}
#dbg h4{margin:10px 0 5px;font-size:12px;font-weight:500;color:#a49a8c}
#dbg .row{display:flex;flex-wrap:wrap;gap:5px;align-items:center}
#dbg button{font:inherit;color:#f8efd8;background:#3b3a45;border:1px solid #5a5a68;border-radius:3px;padding:5px 9px;min-height:30px;cursor:pointer}
#dbg button:hover{background:#4b4a56;border-color:#d9a741}
#dbg button:active{background:#6b4a1e}
#dbg button.on{background:#6b4a1e;border-color:#d9a741;color:#f7dc86}
#dbg button.hot{background:#5b2c22;border-color:#c2703f}
#dbg .npc{display:grid;grid-template-columns:1fr auto auto auto auto;gap:5px;align-items:center;margin-bottom:5px}
#dbg .tune{display:grid;grid-template-columns:1fr 74px;gap:1px 8px;align-items:center;margin-bottom:8px}
#dbg .tune.mod label{color:#ff9350}
#dbg .tune input[type=range]{grid-column:1/3;width:100%;accent-color:#d9a741;margin:0;height:20px}
#dbg input[type=number],#dbg textarea{font:12px ui-monospace,Menlo,Consolas,monospace;color:#f8efd8;background:#0b0a0d;border:1px solid #5a5a68;border-radius:3px;padding:3px 5px;width:100%}
#dbg textarea{height:92px;resize:vertical;user-select:text;-webkit-user-select:text}
#dbg input:focus,#dbg textarea:focus{outline:2px solid #d9a741}
#dbg pre{margin:0;font:12px/1.5 ui-monospace,Menlo,Consolas,monospace;white-space:pre-wrap;overflow-wrap:anywhere;color:#b9f0f5}
#dbg .note{color:#a49a8c;font-size:12px;margin:4px 0 8px}
#dbg .badge{background:#c2703f;color:#17131a;border-radius:8px;padding:1px 7px;font-size:11px;font-weight:700}
#dbg .badge:empty{display:none}
/* 広い画面では、ゲームを左へ縮めて全体が見えるようにする */
@media (min-width:860px){html.dbg-open:not(.touch) #game{right:330px}}
`;

type Child = Node | string;
function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...kids: Child[]): HTMLElementTagNameMap[K] {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids);
  return e;
}

export function installDebugPanel(game: Phaser.Game): void {
  if (typeof document === 'undefined') return;
  const tunables = collectTunables();
  const all = [...tunables.values()].flat();
  // 前回いじった値を最初に戻す（各シーンが読む前）
  const saved = readStore(TUNE_KEY);
  for (const t of all) if (typeof saved[t.path] === 'number' && Number.isFinite(saved[t.path])) t.set(saved[t.path]);

  let panel: HTMLElement | null = null;
  const refreshers: (() => void)[] = [];
  const refresh = (): void => refreshers.forEach((f) => f());

  const toggle = (): void => {
    if (!panel) { panel = build(); document.body.append(panel); } else panel.hidden = !panel.hidden;
    if (!panel.hidden) refresh();
    else (document.activeElement as HTMLElement | null)?.blur();
    document.documentElement.classList.toggle('dbg-open', !panel.hidden);
    requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));
  };
  window.addEventListener('keydown', (e) => {
    if (e.repeat || (e.code !== 'F2' && e.code !== 'Backquote')) return;
    e.preventDefault();
    toggle();
  });
  window.addEventListener('steamcore:toggle-debug', toggle);
  setInterval(() => { if (panel && !panel.hidden) refresh(); }, 250);

  // ---------------- 部品
  /** 押してもフォーカスを持たないボタン（直後の Space/Enter で二度押しにならないように） */
  const btn = (label: string, fn: () => void, cls = ''): HTMLButtonElement => {
    const b = el('button', { type: 'button', textContent: label, className: cls, tabIndex: -1 });
    b.addEventListener('mousedown', (e) => e.preventDefault());
    b.addEventListener('click', () => { fn(); b.blur(); refresh(); });
    return b;
  };
  const toggleBtn = (label: string, get: () => boolean, set: (v: boolean) => void): HTMLButtonElement => {
    const b = btn(label, () => set(!get()));
    refreshers.push(() => { const on = get(); b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    return b;
  };
  const row = (...kids: Child[]): HTMLElement => el('div', { className: 'row' }, ...kids);
  const h = (t: string): HTMLElement => el('h4', { textContent: t });

  const openSet = new Set(Object.keys(readStore(OPEN_KEY)));
  const firstTime = openSet.size === 0;
  const section = (title: string, open: boolean, ...kids: Child[]): HTMLElement => {
    const d = el('details', { open: firstTime ? open : openSet.has(title) }, el('summary', { textContent: title, tabIndex: -1 }), el('div', { className: 'in' }, ...kids));
    d.firstElementChild!.addEventListener('mousedown', (e) => e.preventDefault());
    d.addEventListener('toggle', () => {
      (document.activeElement as HTMLElement | null)?.blur?.();
      if (d.open) openSet.add(title); else openSet.delete(title);
      writeStore(OPEN_KEY, Object.fromEntries([...openSet].map((k) => [k, 1])));
    });
    return d;
  };

  // ---------------- 動作
  const warp = (key: SceneKey, data: object = {}): void => {
    for (const s of game.scene.getScenes(true)) game.scene.stop(s.scene.key);
    probe.ready = false;
    input.flush();
    audio.stopBgm(150);
    game.scene.start(key, data);
  };
  const town = (warpTo: TownData['warpTo']): void => warp(SCENES.town, { warpTo } satisfies TownData);
  const fire = (label: string, ev: DebugEvent, cls = ''): HTMLButtonElement => btn(label, () => bus.emit(ev), cls);
  const mutate = (fn: () => void): void => { fn(); state.save(); bus.emit('stateChanged'); };
  const flag = (label: string, k: keyof typeof debug): HTMLButtonElement => toggleBtn(label, () => debug[k], (v) => { debug[k] = v; });

  function build(): HTMLElement {
    document.head.append(el('style', { textContent: CSS }));
    const changed = el('span', { className: 'badge' });
    refreshers.push(() => {
      const n = all.filter((t) => t.get() !== t.def).length;
      changed.textContent = n ? `数値変更 ${n}` : '';
    });

    const info = el('pre');
    refreshers.push(() => {
      let p: Record<string, unknown> = {};
      try { p = probe.get(); } catch { /* シーン切替の途中 */ }
      const lines = Object.entries(p).map(([k, v]) => {
        const s = typeof v === 'number' ? String(Math.round(v * 100) / 100) : typeof v === 'string' ? v : JSON.stringify(v);
        return `${k}: ${s && s.length > 90 ? `${s.slice(0, 90)}…` : s}`;
      });
      info.textContent = [`シーン ${probe.scene || '-'}   ${Math.round(game.loop.actualFps)} fps`, ...lines].join('\n');
    });

    return el('aside', { id: 'dbg', ariaLabel: 'デバッグパネル' },
      el('header', {}, el('b', { textContent: 'デバッグ' }), changed, btn('閉じる (F2)', toggle)),
      section('いまの状態', true, info),
      section('ワープ', true, ...warpSection()),
      section('戦闘', true,
        h('通常戦'), row(fire('この問題を即クリア', 'solve', 'hot'), fire('模範解答を見る', 'autoplay')),
        h('ボス戦'), row(fire('ボスを即撃破', 'winBoss', 'hot'), fire('ターンを終える', 'skipTurn'), fire('HP全回復', 'heal'), fire('模範解答を見る', 'autoplay')),
        h('切り替え'), row(
          flag('無敵', 'invincible'), flag('自然落下なし', 'noGravity'), flag('タイマー停止', 'freezeTimer'), flag('着地予測', 'showGhost'),
          flag('やり直し無限', 'infiniteRetries'), flag('会話を高速に', 'fastText'), flag('壁抜け', 'noclip'))),
      section('進行状況', false, ...stateSection()),
      section('数値の調整', false, ...tuneSection()),
      section('音の試聴', false, ...audioSection()));
  }

  const warpSection = (): Child[] => [
    row(btn('タイトル', () => warp(SCENES.title)), btn('地下の小部屋', () => town('start')), btn('門前広場', () => town('gate')), btn('汽車の広場', () => town('station')), btn('機関車', () => town('loco')), btn('バルブ広場', () => town('plaza')), btn('時計塔への廊下', () => town('wayTower')), btn('時計塔', () => town('tower')), btn('配電街への廊下', () => town('wayAlley')), btn('配電街', () => town('alley')), btn('溶鉱炉への廊下', () => town('wayFoundry')), btn('溶鉱炉', () => town('foundry')), btn('オープニング', () => warp(SCENES.town, { intro: true } satisfies TownData)), btn('エンディング', () => warp(SCENES.ending))),
    h('NPC（街で目の前へ ／ 問題へ直行）'),
    ...NPC_IDS.map((id) => el('div', { className: 'npc' },
      el('span', { textContent: NPCS[id].name }), btn('街', () => town(id)),
      ...NPCS[id].questions.map((_, q) => btn(`Q${q + 1}`, () => warp(SCENES.puzzle, { npcId: id, question: q } satisfies PuzzleData))))),
    h('ボス'),
    row(btn('大ボイラーの間', () => town('boss')),
      btn('最初から', () => warp(SCENES.boss, { bossId: 'giant' } satisfies BossData)),
      btn('攻撃ターン', () => warp(SCENES.boss, { bossId: 'giant', skipIntro: true, startPhase: 'attack' } satisfies BossData)),
      btn('守備モード', () => warp(SCENES.boss, { bossId: 'giant', skipIntro: true, startPhase: 'defense' } satisfies BossData))),
  ];

  const stateSection = (): Child[] => [
    h('モジュール'),
    row(...CORE_IDS.map((id) => toggleBtn(`${CORES[id].name} ${CORES[id].nick}`, () => state.hasCore(id), (v) => mutate(() => { if (v) state.unlockCore(id); else state.lockCore(id); })))),
    h('修理済みのNPC'),
    row(...NPC_IDS.map((id) => toggleBtn(NPCS[id].name, () => state.isRepaired(id), (v) => mutate(() => state.setRepaired(id, v))))),
    h('街の仕掛け（登った歯車の壁 ／ とかした氷）'),
    row(...[0, 1, 2, 3].map((n) => toggleBtn(`壁${n}`, () => state.data.field.tower === n, () => mutate(() => { state.data.field.tower = n; }))),
      ...[0, 1, 2].map((n) => toggleBtn(`氷${n}`, () => state.data.field.foundry === n, () => mutate(() => { state.data.field.foundry = n; })))),
    h('まとめて'),
    row(btn('モジュールを全部解放', () => mutate(() => CORE_IDS.forEach((c) => state.unlockCore(c)))),
      btn('全員直す', () => mutate(() => NPC_IDS.forEach((n) => state.completeNpc(NPCS[n])))),
      btn('最初の状態へ', () => mutate(() => state.reset())),
      btn('セーブを消してタイトルへ', () => { state.reset(); state.clearSave(); warp(SCENES.title); }, 'hot')),
    el('p', { className: 'note', textContent: '街にいるときは、その場で見た目に反映されます。' }),
  ];

  const tuneSection = (): Child[] => {
    const out = el('textarea', { readOnly: true, spellcheck: false, ariaLabel: '変更した値' });
    out.addEventListener('focus', () => out.select());
    const copied = el('span', { className: 'note' });
    const diff = (): string => {
      const o: Record<string, Record<string, number>> = {};
      for (const t of all) if (t.get() !== t.def) { const [g, k] = t.path.split('.'); (o[g] ??= {})[k] = t.get(); }
      return Object.keys(o).length ? JSON.stringify(o, null, 1) : '（変更なし）';
    };
    const persist = (): void => writeStore(TUNE_KEY, Object.fromEntries(all.filter((t) => t.get() !== t.def).map((t) => [t.path, t.get()])));
    refreshers.push(() => { const d = diff(); if (out.value !== d) out.value = d; });

    const item = (t: Tunable): HTMLElement => {
      const range = el('input', { type: 'range', min: String(t.min), max: String(t.max), step: String(t.step), tabIndex: -1, ariaLabel: t.label });
      const num = el('input', { type: 'number', step: String(t.step), ariaLabel: `${t.label}（数値）` });
      const box = el('div', { className: 'tune' }, el('label', { textContent: t.label, title: `${t.path}（初期値 ${t.def}）` }), num, range);
      const set = (v: number): void => { if (!Number.isFinite(v)) return; t.set(Math.max(0, v)); persist(); refresh(); };
      range.addEventListener('input', () => set(Number(range.value)));
      // 離したらすぐゲームへ操作を返す
      range.addEventListener('change', () => range.blur());
      num.addEventListener('change', () => { if (num.value !== '') set(Number(num.value)); });
      num.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === 'Escape') num.blur(); });
      box.querySelector('label')!.addEventListener('dblclick', () => set(t.def));
      refreshers.push(() => {
        const v = t.get();
        if (document.activeElement !== num) num.value = String(v);
        range.value = String(v);
        box.classList.toggle('mod', v !== t.def);
      });
      return box;
    };
    return [
      el('p', { className: 'note', textContent: '動かした瞬間から効きます。この端末のブラウザに記憶され、再読み込みしても残ります。名前をダブルクリックすると、その項目だけ初期値に戻ります。' }),
      ...[...tunables].flatMap(([g, list]) => [h(GROUP_LABEL[g] ?? g), ...list.map(item)]),
      row(btn('すべて初期値へ戻す', () => { all.forEach((t) => t.set(t.def)); persist(); }, 'hot'),
        btn('変更した値をコピー', () => {
          const done = (ok: boolean): void => { copied.textContent = ok ? 'コピーしました' : '下の欄を選択しました。手でコピーしてください'; if (!ok) { out.focus(); out.select(); } setTimeout(() => { copied.textContent = ''; }, 4000); };
          try { navigator.clipboard.writeText(diff()).then(() => done(true), () => done(false)); } catch { done(false); }
        }), copied),
      el('p', { className: 'note', textContent: '気に入った値は、この文をそのまま開発チャットに貼れば本採用できます。' }),
      out,
    ];
  };

  const audioSection = (): Child[] => {
    const vol = el('input', { type: 'range', min: '0', max: '1', step: '0.05', tabIndex: -1, ariaLabel: '音量' });
    vol.style.width = '150px';
    vol.addEventListener('input', () => { audio.volume = Number(vol.value); });
    vol.addEventListener('change', () => { vol.blur(); audio.sfx('confirm'); });
    refreshers.push(() => { vol.value = String(audio.volume); });
    const names: Record<BgmKey, string> = { title: 'タイトル', town: '街', puzzle: '通常戦', boss_attack: 'ボス攻撃', boss_defense: 'ボス守備', ending: 'エンディング', gameover: 'やられた' };
    return [
      row('音量', vol, toggleBtn('消音 (M)', () => audio.muted, () => { audio.toggleMute(); })),
      h('BGM'), row(...(Object.keys(SONGS) as BgmKey[]).map((k) => btn(names[k], () => audio.playBgm(k))), btn('止める', () => audio.stopBgm())),
      h('街BGMの楽器（直した数）'), row(...[0, 1, 2, 3, 4, 5, 6].map((n) => btn(String(n), () => { audio.playBgm('town'); audio.setTownLayers(n); }))),
      h('効果音'), row(...(Object.keys(SFX_LEVEL) as SfxKey[]).map((k) => btn(k, () => audio.sfx(k)))),
    ];
  };
}
