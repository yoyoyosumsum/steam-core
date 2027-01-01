import Phaser from 'phaser';
import { TILE } from '../../config';
import { NPC_IDS, NPCS } from '../../data/npcs';
import { NPC_POS } from '../../data/areas';
import { driftAt, patchedRows, SOLID_TILES, type AmbientDef, type AreaDef, type Done, type PropDef, type TilePos, type TileRect } from '../../data/areaTypes';
import { GATE, GUESTS } from '../../data/townMap';
import { ALL_TEX, ensureTexture } from '../../gfx/registry';
import { state } from '../../core/gameState';
import { audio } from '../../audio/index';
import { text } from '../../ui/text';
import type { NpcId } from '../../types';

export const DEPTH = { water: 1, shadow: 2, actor: 100, light: 5000, over: 5200, hud: 8000, black: 8500 } as const;

export interface Rect { x: number; y: number; w: number; h: number }
/** 明暗の層を画面より広く取る幅。画面が揺れても端が明るく抜けないように */
const LM = 24;
/** 明暗の層の粗さ。1/2解像度で描いて負荷を下げ、ドット絵の粒にも合わせる */
const LS = 2;
/** until が済んだら無くなる当たり判定 */
type Solid = Rect & { until?: Done };
export const toPx = (r: TileRect): Rect => ({ x: r.x * TILE, y: r.y * TILE, w: r.w * TILE, h: r.h * TILE });
interface LiveProp { def: PropDef; img: Phaser.GameObjects.Image; frames: number; t: number; f: number }
interface LiveLight { x: number; y: number; img: Phaser.GameObjects.Image; zone?: NpcId; flicker?: NpcId; r: number; seed: number }

const lerpColor = (a: number, b: number, t: number): number => {
  const c = (s: number) => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * t);
  return (c(16) << 16) | (c(8) << 8) | c(0);
};

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
/** 切れかけの街灯。ときどき ふっと消えて、また灯る。x が同じなら、灯りと街灯の絵がそろう */
const flickers = (now: number, x: number): boolean => Math.sin(now / 73 + x) + Math.sin(now / 410 + x * 2) + Math.sin(now / 1130 + x * 3) > -0.5;
/** 廊下の曲。欠けたオルゴールと遠い風だけが残る数 */
const HUSHED = 1;
/** 霜のおりた物の色 */
const ICY = 0xa9d4f4;

type Gate = { door: Phaser.GameObjects.Image; arch: Phaser.GameObjects.Image };

/** 起きているカンテラの頭の灯り。直って通路の灯りがつくまでは、ここだけが明るい */
const HEAD = { up: 56, r: 118, color: 0xffb868 } as const;

/** 1つの場所（街・廊下・地下の通路）の見た目と当たり判定。直したNPCの数に応じて灯り・歯車・蒸気・水路が動き出す */
export class TownWorld {
  readonly w: number;
  readonly h: number;
  /** この場所にいる機械だけが入る */
  readonly npcs: Partial<Record<NpcId, Phaser.GameObjects.Sprite>> = {};
  /** この場所で話しかけられる相手の足元 */
  readonly spots: Partial<Record<NpcId, TilePos>> = {};
  /** 大ボイラーの間だけ */
  readonly boss: Phaser.GameObjects.Image | null = null;
  /** 機関車（車体と、直った数だけ重なる灯り） */
  readonly loco: Phaser.GameObjects.Image[] = [];
  readonly solids: Solid[] = [];
  gateOpen = false;
  /** 小島の上など、いつもの地形の代わりに使う「動けるか」。null ならふつうに歩く */
  confine: ((r: Rect) => boolean) | null = null;
  /** 済んだ節目に合わせて入れ替わる地形 */
  private rows: string[];
  private gate: Gate | null = null;
  private bridges: Phaser.GameObjects.Image[] = [];
  /** 済むと消えるもの（柵・氷など） */
  private fading: { until: Done; objs: Phaser.GameObjects.Image[] }[] = [];
  /** この一瞬だけ光るもの。毎フレーム積みなおす */
  private flashes: { x: number; y: number; r: number; color: number; a: number }[] = [];
  private flashPool: Phaser.GameObjects.Image[] = [];
  private steamAcc = 0;
  private props: LiveProp[] = [];
  private lights: LiveLight[] = [];
  private waters: Phaser.GameObjects.TileSprite[] = [];
  private lightMap: Phaser.GameObjects.RenderTexture;
  private lightBase: Phaser.GameObjects.Image;
  /** WebGLが無い環境用。灯りの計算をあきらめて、全体を暗くするだけの板 */
  private flatShade: Phaser.GameObjects.Rectangle | null = null;
  /** 0..1。区画ごとの点灯ぐあい */
  readonly zoneOn: Record<NpcId, number>;
  /** 0..1。街全体の明るさ */
  mood = { v: 0, alarm: 0, peace: 0 };
  /** 主人公のまわりの、ほのかな灯り */
  heroLight: Phaser.GameObjects.Image;
  private bossLight: Phaser.GameObjects.Image;
  /** 廊下の奥ほど濃くなる、灯りの色の重ね */
  private ramp: Phaser.GameObjects.Image | null = null;
  private chillAcc = { breath: 0, snow: 0 };
  private ventAcc: number[];
  /** 居眠り中の相手。頭の上に寝息が出る */
  private dozing: NpcId | null = null;
  private snoreAcc = 0;
  /** 居眠りする相手の頭の灯り。level 0=眠っている 1=起きている */
  private head: { x: number; y: number; level: number; img: Phaser.GameObjects.Image; halo: Phaser.GameObjects.Image } | null = null;
  private flow = 0;

  /** gathered=全員直ったあとで、3体が機関車のそばに集まっている */
  constructor(readonly scene: Phaser.Scene, readonly area: AreaDef, gathered = false) {
    this.rows = patchedRows(area, (d) => state.done(d));
    this.w = area.rows[0].length * TILE;
    this.h = area.rows.length * TILE;
    this.ventAcc = area.vents.map((_, i) => i * 317);
    scene.add.image(0, 0, ensureTexture(scene, area.before && !state.done(area.before.until) ? area.before.ground : area.ground)).setOrigin(0, 0).setDepth(0);
    this.zoneOn = Object.fromEntries(NPC_IDS.map((id) => [id, 0])) as Record<NpcId, number>;
    this.buildWater();
    for (const id of area.npcs) if (!gathered || !GUESTS.some((g) => g.id === id)) this.spots[id] = NPC_POS[id];
    if (gathered && area.id === 'station') for (const { id, x, y } of GUESTS) this.spots[id] = { x, y };
    this.buildProps();
    this.buildSteady();
    for (const id of this.crew) {
      const { x, y } = this.spots[id]!;
      this.npcs[id] = scene.add.sprite(x * TILE, y * TILE, `npc_${id}`, 0).setOrigin(0.5, 1).setDepth(DEPTH.actor + y * TILE);
      this.solids.push({ x: x * TILE - 22, y: y * TILE - 15, w: 44, h: 16 });
    }
    if (area.id === 'gate') this.gate = this.buildGate('town_gate', GATE);
    if (area.id === 'hall') {
      const b = NPC_POS.boss;
      this.boss = scene.add.image(b.x * TILE, b.y * TILE, 'boss_town', 0).setOrigin(0.5, 1).setDepth(DEPTH.actor + b.y * TILE);
      this.solids.push({ x: b.x * TILE - 60, y: b.y * TILE - 50, w: 120, h: 50 });
    }

    const mk = (color: number) => scene.make.image({ key: 'town_light', add: false }, false).setBlendMode(Phaser.BlendModes.ADD).setTint(color);
    this.lights = area.lights.map((l, i) => ({ x: l.x * TILE, y: l.y * TILE, img: mk(l.color), zone: l.zone, flicker: l.flicker, r: l.r, seed: i * 1.7 }));
    this.heroLight = mk(0xffd9a0);
    this.bossLight = mk(0xff4020);
    if (area.drift) {
      const { axis, from, to } = area.drift;
      // 絵は左から右へ濃くなる。右から左、下から上の廊下では向きを変える
      this.ramp = scene.make.image({ key: 'town_ramp', add: false }, false).setAngle(axis === 'x' ? (to > from ? 0 : 180) : to > from ? 90 : -90);
    }
    const sleeper = area.npcs.find((id) => NPCS[id].dialogue.wake);
    if (sleeper) {
      const x = NPC_POS[sleeper].x * TILE;
      const y = NPC_POS[sleeper].y * TILE - HEAD.up;
      const halo = scene.add.image(x, y, 'fx_glow').setTint(HEAD.color).setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.light + 1).setAlpha(0);
      this.head = { x, y, level: 0, img: mk(HEAD.color), halo };
    }
    this.lightBase = scene.make.image({ key: '__WHITE', add: false }, false).setOrigin(0, 0);
    this.lightMap = scene.add.renderTexture(-LM, -LM, (scene.scale.width + LM * 2) / LS, (scene.scale.height + LM * 2) / LS).setScale(LS).setOrigin(0, 0).setScrollFactor(0)
      .setDepth(DEPTH.light).setBlendMode(Phaser.BlendModes.MULTIPLY);
    if (scene.game.renderer.type === Phaser.CANVAS) {
      this.lightMap.setVisible(false);
      this.flatShade = scene.add.rectangle(-LM, -LM, scene.scale.width + LM * 2, scene.scale.height + LM * 2, 0x17142a).setOrigin(0, 0).setScrollFactor(0).setDepth(DEPTH.light);
    }
    this.refresh();
  }

  /** state の内容どおりの見た目に、一瞬で合わせる */
  refresh(): void {
    for (const id of this.crew) this.setNpc(id, state.isRepaired(id));
    for (const id of NPC_IDS) this.zoneOn[id] = state.isRepaired(id) ? 1 : 0;
    this.mood.v = this.brightness();
    const awake = this.area.id === 'hall' && state.bossReady && !state.data.bossCleared;
    this.mood.alarm = awake ? 1 : 0;
    this.mood.peace = this.area.isTown && state.data.bossCleared ? 1 : 0;
    this.setGate(state.isRepaired('boiler') ? 3 : 0);
    this.repatch();
    this.boss?.setFrame(awake ? 1 : 0);
    this.applyZones();
    this.score();
  }
  /** 曲の楽器の数。直した数だけ増えるが、静かな廊下では、その先の相手を直すまで減らす */
  private score(): void { audio.setTownLayers(this.area.hush && !state.isRepaired(this.area.hush) ? Math.min(HUSHED, state.repairedCount) : state.repairedCount); }

  /** 灯りの土台の明るさ 0..1。地下は灯り番しだい、街は直した数しだい */
  private brightness(): number {
    const { by } = this.area.ambient;
    return by ? (state.isRepaired(by) ? 1 : 0) : state.townRestored;
  }

  /** この場所にいる相手 */
  get crew(): NpcId[] { return Object.keys(this.spots) as NpcId[]; }

  /** 済んだ節目に、地形・柵・橋を合わせる */
  repatch(): void {
    this.rows = patchedRows(this.area, (d) => state.done(d));
    for (const f of this.fading) f.objs.forEach((o) => o.setVisible(!state.done(f.until)));
    this.bridges.forEach((b) => b.setFrame(state.done('valve') ? 1 : 0));
    const { chill, drift } = this.area;
    if (!chill) return;
    // 寒いあいだは、置き物にも霜がおりる。廊下では奥ほど白い
    const k = state.done(chill.until) ? 0 : 1;
    for (const { def, img } of this.props) if (drift || def.zone === 'furnace') img.setTint(lerpColor(0xffffff, ICY, k * (drift ? driftAt(drift, def.x, def.y) : 1)));
    this.npcs.furnace?.setTint(k ? ICY : 0xffffff);
  }

  setNpc(id: NpcId, alive: boolean): void {
    const s = this.npcs[id];
    if (!s) return;
    if (alive) { this.dozing = null; s.play(`npc-${id}-idle`, true); }
    else if (NPCS[id].dialogue.wake) this.doze(id, true);
    else { s.stop(); s.setTexture(`npc_${id}`, 0); }
    if (this.head && NPCS[id].dialogue.wake) this.head.level = alive ? 1 : 0;
  }
  /** 居眠りする相手を、眠らせる・起こす。起きると頭と周りだけが明るくなる（通路の灯りは、直るまでつかない） */
  doze(id: NpcId, asleep: boolean): void {
    this.dozing = asleep ? id : null;
    this.snoreAcc = 0;
    this.npcs[id]?.play(`npc-${id}-${asleep ? 'doze' : 'awake'}`, true);
    this.lightHead(!asleep);
  }
  /** 起きるときは ぽっ、ぽっ、と灯り、眠るときは ゆっくり消える */
  private lightHead(on: boolean): void {
    const { head } = this;
    if (!head) return;
    this.scene.tweens.killTweensOf(head);
    this.scene.tweens.add({ targets: head, level: on ? 1 : 0, duration: on ? 420 : 1100, ease: on ? 'Bounce.easeOut' : 'Sine.easeInOut' });
  }
  /** 頭の灯りの強さ 0..1（E2E とデバッグ用） */
  get headLight(): number { return this.head?.level ?? 0; }

  /** 1体直ったときに、その区画の灯りを順番につけていく */
  async wakeZone(id: NpcId): Promise<void> {
    const { scene } = this;
    scene.tweens.add({ targets: this.mood, v: this.brightness(), duration: 1600 });
    const lamps = this.props.filter((p) => p.def.zone === id && p.def.tex.endsWith('_lamp'));
    for (const p of lamps) {
      p.img.setFrame(1);
      audio.sfx('lamp', { pitch: 0.95 + Math.random() * 0.15 });
      await new Promise<void>((r) => { scene.time.delayedCall(150, () => r()); });
    }
    await new Promise<void>((r) => { scene.tweens.addCounter({ from: 0, to: 1, duration: 700, ease: 'Bounce.easeOut', onUpdate: (t) => { this.zoneOn[id] = t.getValue() ?? 1; }, onComplete: () => r() }); });
    this.zoneOn[id] = 1;
    this.applyZones();
    // 橋だけは、このあと落ちてくるところを見せる
    if (id !== 'valve') this.repatch();
    this.score();
  }

  /** 2本の橋が、上から順に落ちてくる */
  async dropBridges(): Promise<void> {
    const { scene } = this;
    for (const b of this.bridges) {
      const { y } = b;
      b.setFrame(1).setY(y - 300).setDepth(DEPTH.actor + 3000);
      audio.sfx('gate');
      await new Promise<void>((r) => { scene.tweens.add({ targets: b, y, duration: 420, ease: 'Quad.easeIn', onComplete: () => r() }); });
      b.setDepth(DEPTH.shadow - 0.5);
      audio.sfx('harddrop');
      scene.cameras.main.shake(220, 0.008);
      for (const dy of [0, 4, 8]) for (const dx of [-10, 74, 138]) this.puff(b.x + dx, y + dy * TILE, { rise: 26, ms: 700, scale: 2 });
      await new Promise<void>((r) => { scene.time.delayedCall(220, () => r()); });
    }
    this.repatch();
  }

  setGate(frame: number): void {
    this.gate?.door.setFrame(frame);
    this.gate?.arch.setFrame(frame > 0 ? 1 : 0);
    this.gateOpen = frame >= 3;
  }
  /** 足元の矩形が何かにぶつかるか */
  blocked(r: Rect): boolean {
    if (this.confine) return !this.confine(r);
    if (r.x < 4 || r.y < 0 || r.x + r.w > this.w - 4 || r.y + r.h > this.h) return true;
    for (const px of [r.x, r.x + r.w / 2, r.x + r.w]) for (const py of [r.y, r.y + r.h]) {
      const ch = this.rows[Math.floor(py / TILE)]?.[Math.floor(px / TILE)] ?? '#';
      if (SOLID_TILES.includes(ch)) return true;
    }
    const hit = (o: Rect) => r.x < o.x + o.w && r.x + r.w > o.x && r.y < o.y + o.h && r.y + r.h > o.y;
    if (this.solids.some((o) => hit(o) && !(o.until && state.done(o.until)))) return true;
    return !!this.gate && !this.gateOpen && hit(toPx(GATE));
  }

  /** ふわっと昇る蒸気 */
  puff(x: number, y: number, o: { rise?: number; scale?: number; ms?: number; depth?: number; dx?: number; alpha?: number } = {}): void {
    const { rise = 46, scale = 1, ms = 1100, dx = Phaser.Math.Between(-8, 8), alpha = 0.8 } = o;
    const img = this.scene.add.image(x, y, 'fx_steam', 0).setDepth(o.depth ?? DEPTH.actor + y + 1).setAlpha(alpha).setScale(scale);
    const p = { t: 0 };
    this.scene.tweens.add({
      targets: p, t: 1, duration: ms, ease: 'Sine.easeOut',
      onUpdate: () => { img.setPosition(Math.round(x + dx * p.t), Math.round(y - rise * p.t)).setFrame(Math.min(3, Math.floor(p.t * 4))).setAlpha(alpha * (1 - p.t * p.t)); },
      onComplete: () => img.destroy(),
    });
  }
  burst(x: number, y: number, n: number, spread = 40): void {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      this.scene.time.delayedCall(i * 18, () => this.puff(x + Math.cos(a) * 14, y - 20 + Math.sin(a) * 8, { dx: Math.cos(a) * spread, rise: 24 + Math.random() * 46, scale: Math.random() > 0.5 ? 2 : 1, ms: 800 + Math.random() * 500 }));
    }
  }

  /** この一瞬だけ、まわりを照らす */
  flash(x: number, y: number, r: number, color: number, a: number): void { this.flashes.push({ x, y, r, color, a }); }

  update(dt: number, heroX: number, heroY: number): void {
    const cam = this.scene.cameras.main;
    const now = this.scene.time.now;
    for (const p of this.props) {
      if (p.def.flicker && !this.lit(p.def.flicker)) p.img.setFrame(flickers(now, p.def.x) ? 1 : 0);
      if (!p.def.spin || !this.lit(p.def.zone) || p.frames < 2) continue;
      p.t += dt * Math.abs(p.def.spin);
      if (p.t < 1000) continue;
      p.t -= 1000;
      const isGear = p.def.tex.startsWith('town_gear');
      const n = isGear ? p.frames : p.frames - 1;
      p.f = (p.f + (p.def.spin > 0 ? 1 : -1) + n) % n;
      p.img.setFrame(isGear ? p.f : p.f + 1);
    }
    if (this.zoneOn.valve >= 1) {
      this.flow += dt * 0.022;
      this.waters.forEach((w) => { w.tilePositionX = -Math.floor(this.flow) * 2; });
    }
    const v = cam.worldView;
    this.area.vents.forEach((d, i) => {
      if (!this.lit(d.zone)) return;
      this.ventAcc[i] += dt;
      if (this.ventAcc[i] < d.every) return;
      this.ventAcc[i] = Math.random() * 300;
      const x = d.x * TILE; const y = d.y * TILE;
      if (!Phaser.Geom.Rectangle.Contains(v, x, y) && !Phaser.Geom.Rectangle.Contains(v, x, y - 40)) return;
      if (d.big) this.puff(x, y, { scale: 2, rise: 70, ms: 1900, dx: 26, depth: DEPTH.actor + this.h, alpha: 0.7 });
      else for (let k = 0; k < 3; k++) this.scene.time.delayedCall(k * 130, () => this.puff(x + Phaser.Math.Between(-5, 5), y, { rise: 40, ms: 900 }));
    });
    this.steamAcc += dt;
    if (this.steamAcc > 90) {
      this.steamAcc = 0;
      for (const { at, until } of this.area.steams ?? []) {
        if (state.done(until)) continue;
        const r = toPx(at);
        if (!Phaser.Geom.Rectangle.Overlaps(v, new Phaser.Geom.Rectangle(r.x - 32, r.y - 32, r.w + 64, r.h + 64))) continue;
        for (let k = 0; k < 2; k++) this.puff(r.x + Math.random() * r.w, r.y + Math.random() * r.h + 12, { rise: 34, ms: 700, scale: 2, alpha: 0.9 });
      }
    }
    this.chill(dt, heroX, heroY);
    this.snore(dt);
    this.drawLights(now, cam, heroX, heroY);
  }

  private lit(zone?: NpcId): boolean { return !zone || this.zoneOn[zone] >= 1; }

  /** 廊下のどこまで来たか。廊下でなければ 0 */
  drift(x: number, y: number): number { return this.area.drift ? driftAt(this.area.drift, x / TILE, y / TILE) : 0; }
  /** 足音の高さ。鉄板の床では高く響き、雪の上ではこもる */
  footing(x: number, y: number): number {
    const { drift, step, chill } = this.area;
    return !drift ? step ?? 1 : chill && state.done(chill.until) ? 1 : mix(1, step ?? 1, this.drift(x, y));
  }
  /** 寒いところでは息が白い。廊下では、奥へ行くほど粉雪も舞う */
  private chill(dt: number, x: number, y: number): void {
    const { chill, drift } = this.area;
    if (!chill || state.done(chill.until)) return;
    const { within: w } = chill;
    const k = drift ? this.drift(x, y) : !w || (x > w.x * TILE && x < (w.x + w.w) * TILE && y > w.y * TILE && y < (w.y + w.h) * TILE) ? 1 : 0;
    const { chillAcc: acc } = this;
    acc.breath += dt;
    if (k > 0.25 && acc.breath > 2100) { acc.breath = 0; this.puff(x, y - 24, { rise: 12, ms: 900, dx: 12, alpha: 0.25 + 0.4 * k }); }
    if (!drift) return;
    acc.snow += dt * k;
    if (acc.snow < 130) return;
    acc.snow = 0;
    const v = this.scene.cameras.main.worldView;
    const sx = v.x + Math.random() * v.width; const sy = v.y - 8 + Math.random() * v.height * 0.6;
    const f = this.scene.add.rectangle(Math.round(sx), Math.round(sy), 2, 2, 0xf2faff).setDepth(DEPTH.over - 2).setAlpha(0);
    if (Math.random() < 0.25) f.setSize(4, 4);
    const p = { t: 0 };
    this.scene.tweens.add({ targets: p, t: 1, duration: 3600 + Math.random() * 1800, onUpdate: () => f.setPosition(Math.round(sx + Math.sin(p.t * 7 + sx) * 12 - p.t * 26), Math.round(sy + p.t * 190)).setAlpha(Math.min(1, p.t * 6, (1 - p.t) * 4) * 0.85), onComplete: () => f.destroy() });
  }

  /** 頭の上へ、大きくなりながら昇る寝息 */
  private snore(dt: number): void {
    const s = this.dozing && this.npcs[this.dozing];
    if (!s) return;
    this.snoreAcc += dt;
    if (this.snoreAcc < 1300) return;
    this.snoreAcc = 0;
    ['z', 'z', 'Z'].forEach((ch, i) => this.scene.time.delayedCall(i * 240, () => {
      if (!this.dozing) return;
      const t = text(this.scene, s.x + 16 + i * 8, s.y - 66 - i * 12, ch, { color: '#b9f0f5', outline: '#17131a' }).setDepth(DEPTH.over);
      this.scene.tweens.add({ targets: t, y: t.y - 18, alpha: 0, duration: 900, onComplete: () => t.destroy() });
    }));
  }

  private drawLights(now: number, cam: Phaser.Cameras.Scene2D.Camera, hx: number, hy: number): void {
    const { alarm, peace } = this.mood;
    const { drift } = this.area;
    /** 灯りの土台の色と、街灯の強さ。街では、昼に近づくほど灯りは控えめに */
    const tone = ({ off, on, by }: AmbientDef) => {
      const v = by ? this.zoneOn[by] : this.mood.v;
      const c = lerpColor(off, on, v);
      return { v, c: peace ? lerpColor(c, 0xfff6e8, peace) : c, k: by ? 0.72 : 0.78 - 0.38 * v };
    };
    const near = tone(this.area.ambient);
    const far = drift ? tone(drift.ambient) : near;
    const here = this.drift(hx, hy);
    const v = mix(near.v, far.v, here);
    const glow = this.head ? this.head.level * (0.95 + 0.05 * Math.sin(now / 130)) : 0;
    this.head?.halo.setAlpha(glow * 0.4);
    if (this.flatShade) { this.flashes.length = 0; this.flatShade.setAlpha(peace ? 0 : 0.52 - 0.42 * v); return; }
    const rt = this.lightMap;
    rt.clear();
    rt.beginDraw();
    // 灯りより先に、必ず不透明な下地をここで敷く。beginDraw 中の絵は別の透明な紙に描かれるので、
    // fill() で先に塗っても、灯りが重なる所だけ暗く四角く見えたり、色の重ねが足し算になったりする
    rt.batchDraw(this.lightBase.setDisplaySize(rt.width, rt.height).setTint(alarm ? lerpColor(near.c, 0xc98a86, alarm * (0.62 + 0.16 * Math.sin(now / 420))) : near.c), 0, 0);
    const sx = Math.round(cam.scrollX); const sy = Math.round(cam.scrollY);
    if (this.ramp) {
      const long = (drift!.axis === 'x' ? this.w : this.h) + LM * 4;
      this.ramp.setScale(long / this.ramp.width / LS, 60).setTint(far.c);
      rt.batchDraw(this.ramp, Math.round((this.w / 2 - sx + LM) / LS), Math.round((this.h / 2 - sy + LM) / LS));
    }
    const put = (img: Phaser.GameObjects.Image, x: number, y: number, r: number, a: number) => {
      if (x + r < sx || x - r > sx + cam.width || y + r < sy || y - r > sy + cam.height || a <= 0.01) return;
      img.setScale((r * 2) / 256 / LS).setAlpha(a);
      rt.batchDraw(img, Math.round((x - sx + LM) / LS), Math.round((y - sy + LM) / LS));
    };
    const k = mix(near.k, far.k, here);
    for (const l of this.lights) put(l.img, l.x, l.y, l.r, (l.zone ? this.zoneOn[l.zone] : l.flicker && !this.lit(l.flicker) && !flickers(now, l.x / TILE) ? 0.12 : 1) * k * (0.94 + 0.06 * Math.sin(now / 170 + l.seed * 5)));
    if (this.head) put(this.head.img, this.head.x, this.head.y, HEAD.r, glow);
    const g0 = this.area.heroGlow ?? { r: 74, a: 0.34 };
    const g1 = drift?.heroGlow ?? g0;
    put(this.heroLight, hx, hy - 20, mix(g0.r, g1.r, here), mix(g0.a, g1.a, here) * (1 - v));
    this.flashes.forEach((f, i) => {
      this.flashPool[i] ??= this.scene.make.image({ key: 'town_light', add: false }, false).setBlendMode(Phaser.BlendModes.ADD);
      put(this.flashPool[i].setTint(f.color), f.x, f.y, f.r, f.a);
    });
    this.flashes.length = 0;
    if (alarm && this.boss) put(this.bossLight, this.boss.x, this.boss.y - 60, 190, 0.6 + 0.25 * Math.sin(now / 260));
    rt.endDraw();
  }

  private applyZones(): void {
    for (const p of this.props) {
      if (p.def.lit || (p.def.flicker && this.lit(p.def.flicker))) p.img.setFrame(1);
      if (!p.def.zone || p.def.tex.startsWith('town_gear') || p.frames < 2) continue;
      const on = this.zoneOn[p.def.zone] >= 1;
      p.img.setFrame(on ? Math.max(1, p.f) : 0);
    }
    const flowing = this.zoneOn.valve >= 1;
    this.waters.forEach((w) => w.setAlpha(flowing ? 0.72 : 0.5).setTint(flowing ? 0xffffff : 0x9a8f78));
    this.loco.slice(1).forEach((o, i) => o.setVisible(this.zoneOn[(['spark', 'clock', 'furnace'] as const)[i]] >= 1));
  }

  /** 水路ひとつぶんの四角ごとに、流れる水面を敷く。上の9ドットは護岸の正面 */
  private buildWater(): void {
    const { rows } = this.area;
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        if (row[x] !== '~' || row[x - 1] === '~' || rows[y - 1]?.[x] === '~') continue;
        let w = 0; let h = 0;
        while (row[x + w] === '~') w++;
        while (rows[y + h]?.[x] === '~') h++;
        this.waters.push(this.scene.add.tileSprite(x * TILE, y * TILE + 18, w * TILE, h * TILE - 22, 'town_water').setOrigin(0, 0).setDepth(DEPTH.water));
      }
    });
  }

  /** 柵・橋・仕掛けの置き物 */
  private buildSteady(): void {
    const { scene, area } = this;
    for (const f of area.fences ?? []) {
      const r = toPx(f.at);
      this.solids.push({ ...r, until: f.until });
      const objs: Phaser.GameObjects.Image[] = [];
      if (r.w > r.h) scene.add.tileSprite(r.x, r.y + r.h, r.w, f.rail ? 28 : 36, f.rail ? 'field_rail' : 'field_fence_h').setOrigin(0, 1).setDepth(DEPTH.actor + r.y + r.h);
      else for (let y = r.y; y < r.y + r.h; y += TILE) objs.push(scene.add.image(r.x + r.w / 2, y + TILE, 'field_fence_v').setOrigin(0.5, 1).setDepth(DEPTH.actor + y + TILE - 2));
      if (f.until) this.fading.push({ until: f.until, objs });
    }
    for (const b of area.blocks ?? []) this.solids.push({ ...toPx(b.at), until: b.until });
    for (const s of area.steams ?? []) this.solids.push({ ...toPx(s.at), until: s.until });
    for (const p of area.patches ?? []) if (p.to === 'H') this.bridges.push(scene.add.image(p.at.x * TILE, p.at.y * TILE, 'field_bridge').setOrigin(0, 0).setDepth(DEPTH.shadow - 0.5));
    if (area.id === 'station') {
      const img = this.props.find((p) => p.def.tex === 'town_loco')!.img;
      this.loco.push(img, ...[0, 1, 2].map((f) => scene.add.image(img.x, img.y, 'town_loco_on', f).setOrigin(0.5, 1).setDepth(img.depth + 0.1).setVisible(false)));
    }
  }

  private buildProps(): void {
    const g = this.scene.add.graphics().setDepth(DEPTH.shadow);
    for (const def of this.area.props) {
      const x = Math.round(def.x * TILE); const y = Math.round(def.y * TILE);
      const img = this.scene.add.image(x, y, def.tex, 0).setOrigin(0.5, 1).setFlipX(!!def.flip).setDepth(def.flat ? DEPTH.shadow : DEPTH.actor + y + (def.depth ?? 0));
      this.props.push({ def, img, frames: ALL_TEX[def.tex]?.frames ?? 1, t: 0, f: 0 });
      if (def.solid) {
        const { w, h, dx = 0 } = def.solid;
        this.solids.push({ x: x - w / 2 + dx, y: y - h, w, h });
        g.fillStyle(0x17131a, 0.34);
        if (h > 40) g.fillRect(x - w / 2 + 2, y - 2, w + 6, 8).fillRect(x + w / 2, y - h, 8, h + 6);
        else g.fillEllipse(x + 4, y - 2, w + 12, Math.max(10, h * 0.7));
      } else if (def.tex.startsWith('town_gear')) g.fillStyle(0x17131a, 0.3).fillCircle(x + 5, y - img.height / 2 + 6, img.width / 2 - 4);
    }
    for (const id of this.crew) g.fillStyle(0x17131a, 0.36).fillEllipse(this.spots[id]!.x * TILE + 3, this.spots[id]!.y * TILE - 3, 56, 16);
    if (this.area.id === 'hall') g.fillStyle(0x17131a, 0.45).fillEllipse(NPC_POS.boss.x * TILE, NPC_POS.boss.y * TILE - 4, 150, 30);
  }

  private buildGate(tex: string, d: typeof GATE) {
    const y = (d.y + d.h) * TILE;
    const door = this.scene.add.image(d.x * TILE, y, tex, 0).setOrigin(0, 1).setDepth(DEPTH.actor + y - 2);
    const arch = this.scene.add.image(d.x * TILE, y, `${tex}_arch`, 0).setOrigin(0, 1).setDepth(DEPTH.actor + y - 1);
    return { door, arch };
  }
}
