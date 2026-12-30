import { Scene } from 'phaser';

// Экран победы: газон на фоне, поздравление и подсказка «нажми».
export class Win extends Scene
{
    // Победа в обучении? Тогда другой заголовок
    private tutorial = false;

    constructor ()
    {
        super('Win');
    }

    init (data: { tutorial?: boolean })
    {
        this.tutorial = !!data?.tutorial;
    }

    create ()
    {
        this.add.image(this.scale.width / 2, this.scale.height / 2, 'lawn');
        this.cameras.main.setBackgroundColor(0x1b4a1b);

        this.add.text(this.scale.width / 2, this.scale.height / 2, this.tutorial ? 'Обучение пройдено!' : 'Ты победил!', {
            fontFamily: 'Arial Black', fontSize: 56, color: '#f7f56b',
            stroke: '#2b4d16', strokeThickness: 10,
            align: 'center'
        }).setOrigin(0.5);

        this.add.text(this.scale.width / 2, this.scale.height / 2 + 75, this.tutorial ? 'Нажми, чтобы выбрать уровень' : 'Нажми, чтобы сыграть ещё раз', {
            fontFamily: 'Arial', fontSize: 24, color: '#ffffff',
            stroke: '#000000', strokeThickness: 5
        }).setOrigin(0.5);

        // Нажми — возврат к выбору уровней (следующий уже открыт)
        this.input.once('pointerdown', () => {
            this.scene.start('LevelSelect');
        });
    }
}
