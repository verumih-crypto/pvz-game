import { Scene } from 'phaser';
import { DIFFICULTIES, DIFFICULTY_ORDER, DifficultyId, getDifficulty, setDifficulty } from '../difficulty';
import { isTouchDevice, toggleFullscreen } from '../mobile';

// Настройки игры: выбор сложности.
// Открываются из главного меню или с экрана паузы; кнопка «Назад» возвращает туда же.
export class Settings extends Scene
{
    // Откуда пришли: 'MainMenu' или 'Pause'
    private from = 'MainMenu';

    // Кнопки сложности, чтобы перекрашивать выбранную
    private buttons: { id: DifficultyId; bg: Phaser.GameObjects.Rectangle }[] = [];

    constructor ()
    {
        super('Settings');
    }

    init (data: { from?: string })
    {
        this.from = data?.from === 'Pause' ? 'Pause' : 'MainMenu';
    }

    create ()
    {
        this.buttons = [];

        const cx = this.scale.width / 2;

        // Затемнение и перехват щелчков, чтобы они не дошли до боя
        this.add.rectangle(cx, this.scale.height / 2, this.scale.width, this.scale.height, 0x000000, 0.6)
            .setInteractive();

        this.add.text(cx, 70, 'Настройки', {
            fontFamily: 'Arial Black', fontSize: 46, color: '#ffe95c',
            stroke: '#2b0a06', strokeThickness: 8
        }).setOrigin(0.5);

        this.add.text(cx, 130, 'Сложность игры', {
            fontFamily: 'Arial', fontSize: 24, color: '#ffffff',
            stroke: '#000000', strokeThickness: 4
        }).setOrigin(0.5);

        // Три кнопки в ряд: лёгкая, обычная, сложная
        const cardW = 220;
        const cardH = 150;
        const gap = 24;
        const total = cardW * 3 + gap * 2;
        const startX = cx - total / 2 + cardW / 2;

        const hints: Record<DifficultyId, string> = {
            easy: 'Зомби слабее и идут медленнее.\nСолнца на старте больше.',
            normal: 'Как задумано в игре.',
            hard: 'Зомби крепче и идут быстрее.\nСолнца на старте меньше.'
        };

        DIFFICULTY_ORDER.forEach((id, index) => {
            const x = startX + index * (cardW + gap);
            const y = 250;

            const bg = this.add.rectangle(x, y, cardW, cardH, 0x6b4423, 0.95).setStrokeStyle(4, 0xd9a441);
            bg.setInteractive({ useHandCursor: true });

            this.add.text(x, y - 40, DIFFICULTIES[id].name, {
                fontFamily: 'Arial Black', fontSize: 26, color: '#ffe95c',
                stroke: '#3b2b00', strokeThickness: 5
            }).setOrigin(0.5);

            this.add.text(x, y + 22, hints[id], {
                fontFamily: 'Arial', fontSize: 15, color: '#ffffff',
                stroke: '#000000', strokeThickness: 3,
                align: 'center', wordWrap: { width: cardW - 24 }
            }).setOrigin(0.5);

            bg.on('pointerdown', () => {
                setDifficulty(id);
                this.refreshButtons();
            });

            this.buttons.push({ id, bg });
        });

        // На телефоне сверху справа — кнопка полного экрана (как F11 на компьютере)
        if (isTouchDevice())
        {
            const fsX = this.scale.width - 145;
            const fsY = 36;
            const fsBg = this.add.rectangle(fsX, fsY, 270, 52, 0x6b4423, 0.95)
                .setStrokeStyle(3, 0xd9a441)
                .setInteractive({ useHandCursor: true });
            const fsText = this.add.text(fsX, fsY, 'Полноэкранный режим', {
                fontFamily: 'Arial Black', fontSize: 18, color: '#ffe95c',
                stroke: '#3b2b00', strokeThickness: 4
            }).setOrigin(0.5);
            fsText.setInteractive({ useHandCursor: true });

            fsBg.on('pointerdown', () => toggleFullscreen());
            fsText.on('pointerdown', () => toggleFullscreen());
        }

        // Кнопка «Назад» возвращает в меню или на паузу
        const back = this.add.container(cx, 410);
        const backBg = this.add.rectangle(0, 0, 280, 54, 0x6b4423, 0.95).setStrokeStyle(3, 0xd9a441);
        const backText = this.add.text(0, 0, 'Назад', {
            fontFamily: 'Arial Black', fontSize: 22, color: '#ffe95c',
            stroke: '#3b2b00', strokeThickness: 4
        }).setOrigin(0.5);

        back.add([backBg, backText]);
        back.setSize(280, 54);
        back.setInteractive({ useHandCursor: true });
        back.on('pointerdown', () => this.goBack());

        this.refreshButtons();
    }

    // Подсветить выбранную сложность
    private refreshButtons ()
    {
        const current = getDifficulty();

        this.buttons.forEach(({ id, bg }) => {
            if (id === current)
            {
                bg.setFillStyle(0x8a6a1f, 0.98);
                bg.setStrokeStyle(5, 0xffe95c);
            }
            else
            {
                bg.setFillStyle(0x6b4423, 0.95);
                bg.setStrokeStyle(4, 0xd9a441);
            }
        });
    }

    // Вернуться туда, откуда открыли настройки
    private goBack ()
    {
        if (this.from === 'Pause')
        {
            this.scene.start('Pause');
        }
        else
        {
            this.scene.start('MainMenu');
        }
    }
}
