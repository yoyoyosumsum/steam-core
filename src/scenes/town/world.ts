import Phaser from 'phaser';
import { TILE } from '../../config';
import { NPC_IDS, NPCS } from '../../data/npcs';
import { NPC_POS } from '../../data/areas';
import { SOLID_TILES, type AreaDef, type PropDef } from '../../data/areaTypes';
import { BOSS_GATE, GATE } from '../../data/townMap';
import { ALL_TEX } from '../../gfx/registry';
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
interface LiveProp { def: PropDef; img: Phaser.GameObjects.Image; frames: number; t: number; f: number }
interface LiveLight { x: number; y: number; img: Phaser.GameObjects.Image; zone?: NpcId; r: number; seed: number }

const lerpColor = (a: number, b: number, t: number): number => {
  const c = (s: number) => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * t);
  return (c(16) << 16) | (c(8) << 8) | c(0);
};

type Gate = { door: Phaser.GameObjects.Image; arch: Phaser.GameObjects.Image };

/** 起きているカンテラの頭の灯り。直って通路の灯りがつくまでは、ここだけが明るい */
const HEAD = { up: 56, r: 118, color: 0xffb868 } as const;

/** 1つの場所（街・地下の通路）の見た目と当たり判定。直したNPCの数に応じて灯り・歯車・蒸気・水路が動き出す */
export class TownWorld {
  readonly w: number;
  readonly h: number;
  /** この場所にいる機械だけが入る */
  readonly npcs: Partial<Record<NpcId, Phaser.GameObjects.Sprite>> = {};
  /** 大ボイラーと門は街にしかない */
  readonly boss: Phaser.GameObjects.Image | null = null;
  readonly solids: Rect[] = [];
  gateOpen = false;
  bossGateOpen = false;
  private gate: Gate | null = null;
  private bossGate: Gate | null = null;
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
  private ventAcc: number[];
  /** 居眠り中の相手。頭の上に寝息が出る */
  private dozing: NpcId | null = null;
  private snoreAcc = 0;
  /** 居眠りする相手の頭の灯り。level 0=眠っている 1=起きている */
  private head: { x: number; y: number; level: number; img: Phaser.GameObjects.Image; halo: Phaser.GameObjects.Image } | null = null;
  private flow = 0;

  constructor(readonly scene: Phaser.Scene, readonly area: AreaDef) {
    this.w = area.rows[0].length * TILE;
    this.h = area.rows.length * TILE;
    this.ventAcc = area.vents.map((_, i) => i * 317);
    scene.add.image(0, 0, area.ground).setOrigin(0, 0).setDepth(0);
    this.zoneOn = Object.fromEntries(NPC_IDS.map((id) => [id, 0])) as Record<NpcId, number>;
    this.buildWater();
    this.buildProps();

    for (const id of area.npcs) {
      const { x, y } = NPC_POS[id];
      this.npcs[id] = scene.add.sprite(x * TILE, y * TILE, `npc_${id}`, 0).setOrigin(0.5, 1).setDepth(DEPTH.actor + y * TILE);
      this.solids.push({ x: x * TILE - 22, y: y * TILE - 15, w: 44, h: 16 });
    }
    if (area.isTown) {
      this.gate = this.buildGate('town_gate', GATE);
      this.bossGate = this.buildGate('town_bossgate', BOSS_GATE);
      const b = NPC_POS.boss;
      this.boss = scene.add.image(b.x * TILE, b.y * TILE, 'boss_town', 0).setOrigin(0.5, 1).setDepth(DEPTH.actor + b.y * TILE);
      this.solids.push({ x: b.x * TILE - 60, y: b.y * TILE - 50, w: 120, h: 50 });
    }

    const mk = (color: number) => scene.make.image({ key: 'town_light', add: false }, false).setBlendMode(Phaser.BlendModes.ADD).setTint(color);
    this.lights = area.lights.map((l, i) => ({ x: l.x * TILE, y: l.y * TILE, img: mk(l.color), zone: l.zone, r: l.r, seed: i * 1.7 }));
    this.heroLight = mk(0xffd9a0);
    this.bossLight = mk(0xff4020);
    const sleeper = area.npcs.find((id) => NPCS[id].dialogue.wake);
    if (sleeper) {
      const x = NPC_POS[sleeper].x * TILE;
      const y = NPC_POS[sleeper].y * TILE - HEAD.up;
      const halo = scene.add.image(x, y, 'fx_glow').setTint(HEAD.color).setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.light + 1).setAlpha(0);
      this.head = { x, y, level: 0, img: mk(HEAD.color), halo };
    }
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
    for (const id of this.area.npcs) this.setNpc(id, state.isRepaired(id));
    for (const id of NPC_IDS) this.zoneOn[id] = state.isRepaired(id) ? 1 : 0;
    this.mood.v = this.brightness();
    const awake = !!this.area.isTown && state.bossReady && !state.data.bossCleared;
    this.mood.alarm = awake ? 1 : 0;
    this.mood.peace = this.area.isTown && state.data.bossCleared ? 1 : 0;
    this.setGate(state.isRepaired('boiler') ? 3 : 0);
    this.setBossGate(state.bossReady || state.data.bossCleared ? 3 : 0);
    this.boss?.setFrame(awake ? 1 : 0);
    this.applyZones();
    audio.setTownLayers(state.repairedCount);
  }

  /** 灯りの土台の明るさ 0..1。地下は灯り番しだい、街は直した数しだい */
  private brightness(): number {
    const { by } = this.area.ambient;
    return by ? (state.isRepaired(by) ? 1 : 0) : state.townRestored;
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
    audio.setTownLayers(state.repairedCount);
  }

  setGate(frame: number): void {
    this.gate?.door.setFrame(frame);
    this.gate?.arch.setFrame(frame > 0 ? 1 : 0);
    this.gateOpen = frame >= 3;
  }
  setBossGate(frame: number): void {
    this.bossGate?.door.setFrame(frame);
    this.bossGate?.arch.setFrame(frame > 0 && !state.data.bossCleared ? 1 : 0);
    this.bossGateOpen = frame >= 3;
  }

  /** 足元の矩形が何かにぶつかるか */
  blocked(r: Rect): boolean {
    if (r.x < 4 || r.y < 0 || r.x + r.w > this.w - 4 || r.y + r.h > this.h) return true;
    for (const px of [r.x, r.x + r.w / 2, r.x + r.w]) for (const py of [r.y, r.y + r.h]) {
      const ch = this.area.rows[Math.floor(py / TILE)]?.[Math.floor(px / TILE)] ?? '#';
      if (SOLID_TILES.includes(ch)) return true;
    }
    const hit = (o: Rect) => r.x < o.x + o.w && r.x + r.w > o.x && r.y < o.y + o.h && r.y + r.h > o.y;
    if (this.solids.some(hit)) return true;
    if (!this.area.isTown) return false;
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
    this.snore(dt);
    this.drawLights(now, cam, heroX, heroY);
  }

  private lit(zone?: NpcId): boolean { return !zone || this.zoneOn[zone] >= 1; }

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
    const { off, on, by } = this.area.ambient;
    const v = by ? this.zoneOn[by] : this.mood.v;
    const glow = this.head ? this.head.level * (0.95 + 0.05 * Math.sin(now / 130)) : 0;
    this.head?.halo.setAlpha(glow * 0.4);
    if (this.flatShade) { this.flatShade.setAlpha(peace ? 0 : 0.52 - 0.42 * v); return; }
    let amb = lerpColor(off, on, v);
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
    // 街では、昼に近づくほど灯りは控えめに
    const k = by ? 0.72 : 0.78 - 0.38 * v;
    for (const l of this.lights) put(l.img, l.x, l.y, l.r, (l.zone ? this.zoneOn[l.zone] : 1) * k * (0.94 + 0.06 * Math.sin(now / 170 + l.seed * 5)));
    if (this.head) put(this.head.img, this.head.x, this.head.y, HEAD.r, glow);
    put(this.heroLight, hx, hy - 20, 74, 0.34 * (1 - v));
    if (alarm && this.boss) put(this.bossLight, this.boss.x, this.boss.y - 60, 190, 0.6 + 0.25 * Math.sin(now / 260));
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
    const row = this.area.isTown ? this.area.rows[18] : '';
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
    for (const id of this.area.npcs) g.fillStyle(0x17131a, 0.36).fillEllipse(NPC_POS[id].x * TILE + 3, NPC_POS[id].y * TILE - 3, 56, 16);
    if (this.area.isTown) g.fillStyle(0x17131a, 0.45).fillEllipse(NPC_POS.boss.x * TILE, NPC_POS.boss.y * TILE - 4, 150, 30);
  }

  private buildGate(tex: string, d: typeof GATE) {
    const y = (d.y + d.h) * TILE;
    const door = this.scene.add.image(d.x * TILE, y, tex, 0).setOrigin(0, 1).setDepth(DEPTH.actor + y - 2);
    const arch = this.scene.add.image(d.x * TILE, y, `${tex}_arch`, 0).setOrigin(0, 1).setDepth(DEPTH.actor + y - 1);
    return { door, arch };
  }
}
