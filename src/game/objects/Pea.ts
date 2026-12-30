import { Scene, GameObjects } from 'phaser';
import { COMBAT, BOARD } from '../settings';

// Горошина летит вправо по своему ряду и бьёт первого зомби на пути.
export class Pea
{
    readonly row: number;
    readonly sprite: GameObjects.Image;

    private dead = false;

    constructor (scene: Scene, x: number, y: number, row: number)
    {
        this.row = row;
        this.sprite = scene.add.image(x, y, 'pea').setDepth(40);
    }

    update (delta: number)
    {
        this.sprite.x += (COMBAT.peaSpeed * delta) / 1000;

        // Улетела за газон — убираем
        if (this.sprite.x > BOARD.right + 40)
        {
            this.destroy();
        }
    }

    destroy ()
    {
        if (this.dead) return;
        this.dead = true;
        this.sprite.destroy();
    }

    get isDead ()
    {
        return this.dead;
    }
}
