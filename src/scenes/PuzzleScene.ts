import Phaser from 'phaser';
import { SCENES } from '../config';
import { text } from '../ui/text';

export class PuzzleScene extends Phaser.Scene {
  constructor() { super(SCENES.puzzle); }
  create(data: object): void {
    text(this, 20, 20, 'Puzzle（仮） ' + JSON.stringify(data));
  }
}
