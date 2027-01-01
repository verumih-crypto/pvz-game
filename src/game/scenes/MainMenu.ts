import { Scene, GameObjects } from 'phaser';
import { enterFullscreenOnTouch, isTouchDevice, toggleFullscreen } from '../mobile';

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
        // На телефоне убираем меню по долгому нажатию
        this.input.mouse?.disableContextMenu();

        // Газон на весь экран
        this.background = this.add.image(this.scale.width / 2, this.scale.height / 2, 'lawn');

        this.title = this.add.text(this.scale.width / 2, 90, 'Растения\nпротив Зомби', {
            fontFamily: 'Arial Black', fontSize: 56, color: '#f7f56b',
            stroke: '#2b4d16', strokeThickness: 10,
            align: 'center'
        }).setOrigin(0.5);

        // Кнопка настроек: открывает выбор сложности
        const btnY = this.scale.height - 130;
        const settingsBg = this.add.rectangle(this.scale.width / 2, btnY, 260, 52, 0x6b4423, 0.95)
            .setStrokeStyle(3, 0xd9a441)
            .setInteractive({ useHandCursor: true });
        const settingsText = this.add.text(this.scale.width / 2, btnY, 'Настройки', {
            fontFamily: 'Arial Black', fontSize: 22, color: '#ffe95c',
            stroke: '#3b2b00', strokeThickness: 4
        }).setOrigin(0.5);
        settingsText.setInteractive({ useHandCursor: true });

        this.hint = this.add.text(this.scale.width / 2, this.scale.height - 52, 'Нажми на экран, чтобы выбрать уровень', {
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

        // Щелчок по кнопке настроек открывает настройки, по остальному экрану — выбор уровней
        const openSettings = () => this.scene.start('Settings', { from: 'MainMenu' });
        settingsBg.on('pointerdown', openSettings);
        settingsText.on('pointerdown', openSettings);

        // Кнопка полного экрана для телефонов (как F11 на компьютере):
        // нажал — игра развернулась на весь экран, нажал ещё раз — вернулась как было
        const fsBgX = this.scale.width - 145;
        const fsBgY = 36;
        const fullscreenBounds = { x: fsBgX, y: fsBgY, halfW: 135, halfH: 26 };

        if (isTouchDevice())
        {
            const fsBg = this.add.rectangle(fsBgX, fsBgY, 270, 52, 0x6b4423, 0.95)
                .setStrokeStyle(3, 0xd9a441)
                .setInteractive({ useHandCursor: true });
            const fsText = this.add.text(fsBgX, fsBgY, 'Полноэкранный режим', {
                fontFamily: 'Arial Black', fontSize: 18, color: '#ffe95c',
                stroke: '#3b2b00', strokeThickness: 4
            }).setOrigin(0.5);
            fsText.setInteractive({ useHandCursor: true });

            fsBg.on('pointerdown', () => toggleFullscreen());
            fsText.on('pointerdown', () => toggleFullscreen());
        }

        // На телефоне первое касание разворачивает игру на весь экран
        this.input.once('pointerdown', () => enterFullscreenOnTouch());

        this.input.once('pointerdown', (pointer: { x: number; y: number }) => {
            // Щелчок по кнопке настроек обработан выше — он не открывает выбор уровней
            if (Math.abs(pointer.x - this.scale.width / 2) <= 130 && Math.abs(pointer.y - btnY) <= 26) return;
            // Щелчок по кнопке полного экрана тоже не открывает выбор уровней
            if (Math.abs(pointer.x - fullscreenBounds.x) <= fullscreenBounds.halfW && Math.abs(pointer.y - fullscreenBounds.y) <= fullscreenBounds.halfH) return;
            this.scene.start('LevelSelect');
        });
    }
}
