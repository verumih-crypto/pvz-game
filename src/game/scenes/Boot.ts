import { Scene } from 'phaser';

// Первый экран: ничего не грузим, сразу переходим к загрузке картинок.
export class Boot extends Scene
{
    constructor ()
    {
        super('Boot');
    }

    create ()
    {
        this.scene.start('Preloader');
    }
}
