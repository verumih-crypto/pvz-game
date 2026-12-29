import { Scene } from 'phaser';

// Пока это заглушка: газон и надпись. Здесь появится сам бой.
export class Game extends Scene
{
    constructor ()
    {
        super('Game');
    }

    create ()
    {
        this.add.image(this.scale.width / 2, this.scale.height / 2, 'lawn');

        this.add.text(this.scale.width / 2, this.scale.height / 2, 'Здесь скоро будет бой', {
            fontFamily: 'Arial Black', fontSize: 44, color: '#ffffff',
            stroke: '#000000', strokeThickness: 8,
            align: 'center'
        }).setOrigin(0.5);

        this.add.text(this.scale.width / 2, this.scale.height - 40, 'Нажми, чтобы вернуться в меню', {
            fontFamily: 'Arial', fontSize: 22, color: '#ffffff',
            stroke: '#000000', strokeThickness: 5
        }).setOrigin(0.5);

        this.input.once('pointerdown', () => {
            this.scene.start('MainMenu');
        });
    }
}
