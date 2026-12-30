import Phaser from 'phaser';
import { SCENES } from '../config';
import { text } from '../ui/text';

export class TownScene extends Phaser.Scene {
  constructor() { super(SCENES.town); }
  create(data: object): void {
    text(this, 20, 20, 'Town（仮） ' + JSON.stringify(data));
  }
}
