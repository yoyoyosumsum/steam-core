import Phaser from 'phaser';
import { SCENES } from '../config';
import { text } from '../ui/text';

export class TitleScene extends Phaser.Scene {
  constructor() { super(SCENES.title); }
  create(data: object): void {
    text(this, 20, 20, 'Title（仮） ' + JSON.stringify(data));
  }
}
