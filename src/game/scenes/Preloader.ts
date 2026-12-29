import { Scene } from 'phaser';

// Экран загрузки: показывает полоску, пока грузятся картинки, потом идёт в меню.
export class Preloader extends Scene
{
    constructor ()
    {
        super('Preloader');
    }

    init ()
    {
        // Тёмная подложка и простая полоска загрузки
        this.cameras.main.setBackgroundColor(0x20361b);

        const barWidth = 400;
        const centerX = this.scale.width / 2;
        const centerY = this.scale.height / 2;

        this.add.rectangle(centerX, centerY, barWidth + 8, 32).setStrokeStyle(2, 0xffffff);

        const bar = this.add.rectangle(centerX - barWidth / 2 + 2, centerY, 4, 24, 0x9be15d).setOrigin(0, 0.5);

        this.add.text(centerX, centerY - 50, 'Загружаем двор…', {
            fontFamily: 'Arial', fontSize: 24, color: '#ffffff'
        }).setOrigin(0.5);

        this.load.on('progress', (progress: number) => {
            bar.width = 4 + (barWidth - 8) * progress;
        });
    }

    preload ()
    {
        // Картинки игры лежат в папке public/assets
        this.load.setPath('assets');
        this.load.image('lawn', 'lawn.png');
    }

    create ()
    {
        this.scene.start('MainMenu');
    }
}
