import Phaser from 'phaser';
import { SCENES } from '../config';
import { text } from '../ui/text';

export class BossScene extends Phaser.Scene {
  constructor() { super(SCENES.boss); }
  create(data: object): void {
    text(this, 20, 20, 'Boss（仮） ' + JSON.stringify(data));
  }
}
