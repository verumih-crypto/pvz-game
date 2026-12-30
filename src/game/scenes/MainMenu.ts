import { Scene, GameObjects } from 'phaser';

// Главное меню: газон на фоне, название игры и подсказка «нажми».
export class MainMenu extends Scene
{
    background: GameObjects.Image;
    title: GameObjects.Text;
    hint: GameObjects.Text;

    constructor ()
    {
        super('MainMenu');
    }

    create ()
    {
        // Газон на весь экран
        this.background = this.add.image(this.scale.width / 2, this.scale.height / 2, 'lawn');

        this.title = this.add.text(this.scale.width / 2, 90, 'Растения\nпротив Зомби', {
            fontFamily: 'Arial Black', fontSize: 56, color: '#f7f56b',
            stroke: '#2b4d16', strokeThickness: 10,
            align: 'center'
        }).setOrigin(0.5);

        this.hint = this.add.text(this.scale.width / 2, this.scale.height - 70, 'Нажми на экран, чтобы выбрать уровень', {
            fontFamily: 'Arial', fontSize: 26, color: '#ffffff',
            stroke: '#000000', strokeThickness: 6
        }).setOrigin(0.5);

        // Подсказка плавно мигает
        this.tweens.add({
            targets: this.hint,
            alpha: 0.3,
            duration: 900,
            yoyo: true,
            repeat: -1
        });

        this.input.once('pointerdown', () => {
            this.scene.start('LevelSelect');
        });
    }
}
