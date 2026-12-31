import { Scene } from 'phaser';

// Экран поражения: пока простая надпись, дальше добавим кнопку «ещё раз».
export class GameOver extends Scene
{
    constructor ()
    {
        super('GameOver');
    }

    create ()
    {
        this.add.image(this.scale.width / 2, this.scale.height / 2, 'lawn');
        this.cameras.main.setBackgroundColor(0x4a0f0f);

        this.add.text(this.scale.width / 2, this.scale.height / 2, 'Зомби съели твой мозг', {
            fontFamily: 'Arial Black', fontSize: 48, color: '#ff6b6b',
            stroke: '#000000', strokeThickness: 8,
            align: 'center'
        }).setOrigin(0.5);

        this.add.text(this.scale.width / 2, this.scale.height / 2 + 70, 'Нажми, чтобы попробовать снова', {
            fontFamily: 'Arial', fontSize: 24, color: '#ffffff',
            stroke: '#000000', strokeThickness: 5
        }).setOrigin(0.5);

        this.input.once('pointerdown', () => {
            // Пробуем тот же уровень ещё раз с теми же растениями
            this.scene.start('Game', { level: this.registry.get('level') ?? 0, plants: this.registry.get('plants') });
        });
    }
}
