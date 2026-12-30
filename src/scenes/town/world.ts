import Phaser from 'phaser';
import { TILE } from '../../config';
import { NPC_IDS } from '../../data/npcs';
import { BOSS_GATE, GATE, LIGHTS, NPC_POS, PROPS, SOLID_TILES, TOWN_H, TOWN_ROWS, TOWN_W, VENTS, type PropDef } from '../../data/townMap';
import { ALL_TEX } from '../../gfx/registry';
import { state } from '../../core/gameState';
import { audio } from '../../audio/index';
import type { NpcId } from '../../types';

export const WORLD_W = TOWN_W * TILE;
export const WORLD_H = TOWN_H * TILE;
export const DEPTH = { water: 1, shadow: 2, actor: 100, light: 5000, over: 5200, hud: 8000, black: 8500 } as const;

export interface Rect { x: number; y: number; w: number; h: number }
/** 明暗の層を画面より広く取る幅。画面が揺れても端が明るく抜けないように */
const LM = 24;
/** 明暗の層の粗さ。1/2解像度で描いて負荷を下げ、ドット絵の粒にも合わせる */
const LS = 2;
interface LiveProp { def: PropDef; img: Phaser.GameObjects.Image; frames: number; t: number; f: number }
interface LiveLight { x: number; y: number; img: Phaser.GameObjects.Image; zone: NpcId; r: number; seed: number }

const lerpColor = (a: number, b: number, t: number): number => {
  const c = (s: number) => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * t);
  return (c(16) << 16) | (c(8) << 8) | c(0);
};

/** 街の見た目と当たり判定。直したNPCの数に応じて灯り・歯車・蒸気・水路が動き出す */
export class TownWorld {
  readonly npcs = {} as Record<NpcId, Phaser.GameObjects.Sprite>;
  readonly boss: Phaser.GameObjects.Image;
  readonly solids: Rect[] = [];
  gateOpen = false;
  bossGateOpen = false;
  private gate: { door: Phaser.GameObjects.Image; arch: Phaser.GameObjects.Image };
  private bossGate: { door: Phaser.GameObjects.Image; arch: Phaser.GameObjects.Image };
  private props: LiveProp[] = [];
  private lights: LiveLight[] = [];
  private waters: Phaser.GameObjects.TileSprite[] = [];
  private lightMap: Phaser.GameObjects.RenderTexture;
  /** WebGLが無い環境用。灯りの計算をあきらめて、全体を暗くするだけの板 */
  private flatShade: Phaser.GameObjects.Rectangle | null = null;
  /** 0..1。区画ごとの点灯ぐあい */
  readonly zoneOn: Record<NpcId, number>;
  /** 0..1。街全体の明るさ */
  mood = { v: 0, alarm: 0, peace: 0 };
  /** 主人公のまわりの、ほのかな灯り */
  heroLight: Phaser.GameObjects.Image;
  private bossLight: Phaser.GameObjects.Image;
  private ventAcc = VENTS.map((_, i) => i * 317);
  private flow = 0;

  constructor(readonly scene: Phaser.Scene) {
    scene.add.image(0, 0, 'town_ground').setOrigin(0, 0).setDepth(0);
    this.zoneOn = Object.fromEntries(NPC_IDS.map((id) => [id, 0])) as Record<NpcId, number>;
    this.buildWater();
    this.buildProps();
    this.gate = this.buildGate('town_gate', GATE);
    this.bossGate = this.buildGate('town_bossgate', BOSS_GATE);

    for (const id of NPC_IDS) {
      const { x, y } = NPC_POS[id];
      this.npcs[id] = scene.add.sprite(x * TILE, y * TILE, `npc_${id}`, 0).setOrigin(0.5, 1).setDepth(DEPTH.actor + y * TILE);
      this.solids.push({ x: x * TILE - 22, y: y * TILE - 15, w: 44, h: 16 });
    }
    const b = NPC_POS.boss;
    this.boss = scene.add.image(b.x * TILE, b.y * TILE, 'boss_town', 0).setOrigin(0.5, 1).setDepth(DEPTH.actor + b.y * TILE);
    this.solids.push({ x: b.x * TILE - 60, y: b.y * TILE - 50, w: 120, h: 50 });

    const mk = (color: number) => scene.make.image({ key: 'town_light', add: false }, false).setBlendMode(Phaser.BlendModes.ADD).setTint(color);
    this.lights = LIGHTS.map((l, i) => ({ x: l.x * TILE, y: l.y * TILE, img: mk(l.color), zone: l.zone, r: l.r, seed: i * 1.7 }));
    this.heroLight = mk(0xffd9a0);
    this.bossLight = mk(0xff4020);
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
    for (const id of NPC_IDS) this.setNpc(id, state.isRepaired(id));
    for (const id of NPC_IDS) this.zoneOn[id] = state.isRepaired(id) ? 1 : 0;
    this.mood.v = state.repairedCount / NPC_IDS.length;
    const awake = state.bossReady && !state.data.bossCleared;
    this.mood.alarm = awake ? 1 : 0;
    this.mood.peace = state.data.bossCleared ? 1 : 0;
    this.setGate(state.isRepaired('boiler') ? 3 : 0);
    this.setBossGate(state.bossReady || state.data.bossCleared ? 3 : 0);
    this.boss.setFrame(awake ? 1 : 0);
    this.applyZones();
    audio.setTownLayers(state.repairedCount);
  }

  setNpc(id: NpcId, alive: boolean): void {
    const s = this.npcs[id];
    if (alive) s.play(`npc-${id}-idle`, true); else { s.stop(); s.setTexture(`npc_${id}`, 0); }
  }

  /** 1体直ったときに、その区画の灯りを順番につけていく */
  async wakeZone(id: NpcId): Promise<void> {
    const { scene } = this;
    scene.tweens.add({ targets: this.mood, v: state.repairedCount / NPC_IDS.length, duration: 1600 });
    const lamps = this.props.filter((p) => p.def.zone === id && p.def.tex === 'town_lamp');
    for (const p of lamps) {
      p.img.setFrame(1);
      audio.sfx('lamp', { pitch: 0.95 + Math.random() * 0.15 });
      await new Promise<void>((r) => { scene.time.delayedCall(150, () => r()); });
    }
    await new Promise<void>((r) => { scene.tweens.addCounter({ from: 0, to: 1, duration: 700, ease: 'Bounce.easeOut', onUpdate: (t) => { this.zoneOn[id] = t.getValue() ?? 1; }, onComplete: () => r() }); });
    this.zoneOn[id] = 1;
    this.applyZones();
    audio.setTownLayers(state.repairedCount);
  }

  setGate(frame: number): void {
    this.gate.door.setFrame(frame);
    this.gate.arch.setFrame(frame > 0 ? 1 : 0);
    this.gateOpen = frame >= 3;
  }
  setBossGate(frame: number): void {
    this.bossGate.door.setFrame(frame);
    this.bossGate.arch.setFrame(frame > 0 && !state.data.bossCleared ? 1 : 0);
    this.bossGateOpen = frame >= 3;
  }

  /** 足元の矩形が何かにぶつかるか */
  blocked(r: Rect): boolean {
    if (r.x < 4 || r.y < 0 || r.x + r.w > WORLD_W - 4 || r.y + r.h > WORLD_H) return true;
    for (const px of [r.x, r.x + r.w / 2, r.x + r.w]) for (const py of [r.y, r.y + r.h]) {
      const ch = TOWN_ROWS[Math.floor(py / TILE)]?.[Math.floor(px / TILE)] ?? '#';
      if (SOLID_TILES.includes(ch)) return true;
    }
    const hit = (o: Rect) => r.x < o.x + o.w && r.x + r.w > o.x && r.y < o.y + o.h && r.y + r.h > o.y;
    if (this.solids.some(hit)) return true;
    const g = (d: typeof GATE) => ({ x: d.x * TILE, y: d.y * TILE, w: d.w * TILE, h: d.h * TILE });
    return (!this.gateOpen && hit(g(GATE))) || (!this.bossGateOpen && hit(g(BOSS_GATE)));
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

  update(dt: number, heroX: number, heroY: number): void {
    const cam = this.scene.cameras.main;
    const now = this.scene.time.now;
    for (const p of this.props) {
      if (!p.def.spin || !p.def.zone || this.zoneOn[p.def.zone] < 1 || p.frames < 2) continue;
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
    VENTS.forEach((d, i) => {
      if (this.zoneOn[d.zone] < 1) return;
      this.ventAcc[i] += dt;
      if (this.ventAcc[i] < d.every) return;
      this.ventAcc[i] = Math.random() * 300;
      const x = d.x * TILE; const y = d.y * TILE;
      if (!Phaser.Geom.Rectangle.Contains(v, x, y) && !Phaser.Geom.Rectangle.Contains(v, x, y - 40)) return;
      if (d.big) this.puff(x, y, { scale: 2, rise: 70, ms: 1900, dx: 26, depth: DEPTH.actor + WORLD_H, alpha: 0.7 });
      else for (let k = 0; k < 3; k++) this.scene.time.delayedCall(k * 130, () => this.puff(x + Phaser.Math.Between(-5, 5), y, { rise: 40, ms: 900 }));
    });
    this.drawLights(now, cam, heroX, heroY);
  }

  private drawLights(now: number, cam: Phaser.Cameras.Scene2D.Camera, hx: number, hy: number): void {
    const { v, alarm, peace } = this.mood;
    if (this.flatShade) { this.flatShade.setAlpha(peace ? 0 : 0.52 - 0.42 * v); return; }
    let amb = lerpColor(0x686c98, 0xf4e6d4, v);
    if (alarm) amb = lerpColor(amb, 0xc98a86, alarm * (0.62 + 0.16 * Math.sin(now / 420)));
    if (peace) amb = lerpColor(amb, 0xfff6e8, peace);
    const rt = this.lightMap;
    rt.clear();
    rt.fill(amb, 1);
    rt.beginDraw();
    const sx = Math.round(cam.scrollX); const sy = Math.round(cam.scrollY);
    const put = (img: Phaser.GameObjects.Image, x: number, y: number, r: number, a: number) => {
      if (x + r < sx || x - r > sx + cam.width || y + r < sy || y - r > sy + cam.height || a <= 0.01) return;
      img.setScale((r * 2) / 256 / LS).setAlpha(a);
      rt.batchDraw(img, Math.round((x - sx + LM) / LS), Math.round((y - sy + LM) / LS));
    };
    // 昼に近づくほど灯りは控えめに
    const k = 0.78 - 0.38 * v;
    for (const l of this.lights) put(l.img, l.x, l.y, l.r, this.zoneOn[l.zone] * k * (0.94 + 0.06 * Math.sin(now / 170 + l.seed * 5)));
    put(this.heroLight, hx, hy - 20, 74, 0.34 * (1 - v));
    if (alarm) put(this.bossLight, this.boss.x, this.boss.y - 60, 190, 0.6 + 0.25 * Math.sin(now / 260));
    rt.endDraw();
  }

  private applyZones(): void {
    for (const p of this.props) {
      if (!p.def.zone || p.def.tex.startsWith('town_gear') || p.frames < 2) continue;
      const on = this.zoneOn[p.def.zone] >= 1;
      p.img.setFrame(on ? Math.max(1, p.f) : 0);
    }
    this.waters.forEach((w) => w.setAlpha(this.zoneOn.valve >= 1 ? 1 : 0.55).setTint(this.zoneOn.valve >= 1 ? 0xffffff : 0x9a8f78));
  }

  private buildWater(): void {
    const row = TOWN_ROWS[18];
    let x = 0;
    while (x < row.length) {
      if (row[x] !== '~') { x++; continue; }
      let e = x;
      while (row[e] === '~') e++;
      this.waters.push(this.scene.add.tileSprite(x * TILE, 18 * TILE + 18, (e - x) * TILE, 40, 'town_water').setOrigin(0, 0).setDepth(DEPTH.water));
      x = e;
    }
  }

  private buildProps(): void {
    const g = this.scene.add.graphics().setDepth(DEPTH.shadow);
    for (const def of PROPS) {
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
    for (const id of NPC_IDS) g.fillStyle(0x17131a, 0.36).fillEllipse(NPC_POS[id].x * TILE + 3, NPC_POS[id].y * TILE - 3, 56, 16);
    g.fillStyle(0x17131a, 0.45).fillEllipse(NPC_POS.boss.x * TILE, NPC_POS.boss.y * TILE - 4, 150, 30);
  }

  private buildGate(tex: string, d: typeof GATE) {
    const y = (d.y + d.h) * TILE;
    const door = this.scene.add.image(d.x * TILE, y, tex, 0).setOrigin(0, 1).setDepth(DEPTH.actor + y - 2);
    const arch = this.scene.add.image(d.x * TILE, y, `${tex}_arch`, 0).setOrigin(0, 1).setDepth(DEPTH.actor + y - 1);
    return { door, arch };
  }
}
