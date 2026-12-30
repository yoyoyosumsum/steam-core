import Phaser from 'phaser';
import { SCENES } from '../config';
import { text } from '../ui/text';

export class EndingScene extends Phaser.Scene {
  constructor() { super(SCENES.ending); }
  create(data: object): void {
    text(this, 20, 20, 'Ending（仮） ' + JSON.stringify(data));
  }
}
