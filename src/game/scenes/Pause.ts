import { Scene } from 'phaser';

// Экран паузы: показывается поверх замершего боя.
// Можно продолжить, начать уровень заново или выйти к выбору уровней.
export class Pause extends Scene
{
    constructor ()
    {
        super('Pause');
    }

    create ()
    {
        const cx = this.scale.width / 2;
        const cy = this.scale.height / 2;

        // Затемнение боя; перехватывает щелчки, чтобы они не дошли до поля
        this.add.rectangle(cx, cy, this.scale.width, this.scale.height, 0x000000, 0.55)
            .setInteractive();

        this.add.text(cx, cy - 130, 'Пауза', {
            fontFamily: 'Arial Black', fontSize: 52, color: '#ffe95c',
            stroke: '#2b0a06', strokeThickness: 8
        }).setOrigin(0.5);

        this.add.text(cx, cy - 78, 'Нажми P или Esc, чтобы продолжить', {
            fontFamily: 'Arial', fontSize: 20, color: '#ffffff',
            stroke: '#000000', strokeThickness: 4
        }).setOrigin(0.5);

        this.createButton(cx, cy - 16, 'Продолжить', () => this.resumeGame());
        this.createButton(cx, cy + 54, 'Начать заново', () => this.restartLevel());
        this.createButton(cx, cy + 124, 'Настройки', () => this.openSettings());
        this.createButton(cx, cy + 194, 'К выбору уровней', () => this.toLevelSelect());

        // Клавиши P и Esc снимают паузу
        this.input.keyboard?.on('keydown-P', () => this.resumeGame());
        this.input.keyboard?.on('keydown-ESC', () => this.resumeGame());
    }

    // Кнопка: подложка с рамкой и надпись
    private createButton (x: number, y: number, label: string, onClick: () => void)
    {
        const container = this.add.container(x, y);
        const bg = this.add.rectangle(0, 0, 280, 54, 0x6b4423, 0.95).setStrokeStyle(3, 0xd9a441);
        const text = this.add.text(0, 0, label, {
            fontFamily: 'Arial Black', fontSize: 22, color: '#ffe95c',
            stroke: '#3b2b00', strokeThickness: 4
        }).setOrigin(0.5);

        container.add([bg, text]);
        container.setSize(280, 54);
        container.setInteractive({ useHandCursor: true });

        container.on('pointerover', () => bg.setFillStyle(0x85552c, 0.95));
        container.on('pointerout', () => bg.setFillStyle(0x6b4423, 0.95));
        container.on('pointerdown', onClick);
    }

    // Продолжить бой
    private resumeGame ()
    {
        this.scene.resume('Game');
        this.scene.stop();
    }

    // Начать текущий уровень заново
    private restartLevel ()
    {
        const level = this.registry.get('level') ?? 0;
        const tutorial = this.registry.get('tutorial') === true;
        const plants = this.registry.get('plants');
        this.scene.stop('Game');
        this.scene.start('Game', tutorial ? { tutorial: true } : { level, plants });
    }

    // Открыть настройки сложности (бой остаётся на паузе)
    private openSettings ()
    {
        this.scene.start('Settings', { from: 'Pause' });
    }

    // Выйти к выбору уровней
    private toLevelSelect ()
    {
        this.scene.stop('Game');
        this.scene.start('LevelSelect');
    }
}
