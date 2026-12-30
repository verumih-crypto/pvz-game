import { Scene } from 'phaser';
import { LEVELS, unlockedCount } from '../levels';

// Одна карточка на экране выбора: обучение или уровень
type SelectCard = {
    title: string;
    name: string;
    line: string;
    open: boolean;
    onPick: () => void;
};

// Выбор уровней: карточки уровней на фоне двора.
// Первым идёт обучение, затем уровни; следующие открываются после победы на прошлом.
export class LevelSelect extends Scene
{
    constructor ()
    {
        super('LevelSelect');
    }

    create ()
    {
        this.add.image(this.scale.width / 2, this.scale.height / 2, 'lawn');
        this.cameras.main.setBackgroundColor(0x20361b);

        this.add.text(this.scale.width / 2, 78, 'Выбери уровень', {
            fontFamily: 'Arial Black', fontSize: 46, color: '#f7f56b',
            stroke: '#2b4d16', strokeThickness: 9
        }).setOrigin(0.5);

        const unlocked = unlockedCount();

        // Сначала обучение (открыто всегда), потом уровни
        const cards: SelectCard[] = [
            {
                title: 'Обучение',
                name: 'Как играть',
                line: '5 растений по очереди',
                open: true,
                onPick: () => this.scene.start('Game', { tutorial: true })
            },
            ...LEVELS.map((level, index) => {
                const isOpen = index < unlocked;
                return {
                    title: `Уровень ${index + 1}`,
                    name: isOpen ? level.name : 'Закрыто',
                    line: isOpen ? `Волн: ${level.waves.length}` : 'Пройди прошлый уровень',
                    open: isOpen,
                    onPick: () => this.scene.start('Game', { level: index })
                };
            })
        ];

        const cardW = 240;
        const cardH = 210;
        const gap = 24;
        const total = cards.length * cardW + (cards.length - 1) * gap;
        const startX = (this.scale.width - total) / 2 + cardW / 2;
        const y = 280;

        cards.forEach((card, index) => {
            const x = startX + index * (cardW + gap);
            const isOpen = card.open;

            // Карточка уровня
            const bg = this.add.rectangle(x, y, cardW, cardH, isOpen ? 0x6b4423 : 0x3a3a3a, 0.95)
                .setStrokeStyle(4, isOpen ? 0xd9a441 : 0x666666);
            bg.setInteractive({ useHandCursor: isOpen });

            this.add.text(x, y - 62, card.title, {
                fontFamily: 'Arial Black', fontSize: 26, color: '#ffe95c',
                stroke: '#3b2b00', strokeThickness: 5
            }).setOrigin(0.5);

            this.add.text(x, y - 14, card.name, {
                fontFamily: 'Arial', fontSize: 22, color: isOpen ? '#ffffff' : '#aaaaaa',
                stroke: '#000000', strokeThickness: 4,
                align: 'center', wordWrap: { width: cardW - 24 }
            }).setOrigin(0.5);

            this.add.text(x, y + 48, card.line, {
                fontFamily: 'Arial', fontSize: 18, color: isOpen ? '#d6ff9e' : '#999999',
                stroke: '#000000', strokeThickness: 3,
                align: 'center', wordWrap: { width: cardW - 24 }
            }).setOrigin(0.5);

            if (isOpen)
            {
                bg.on('pointerdown', card.onPick);
            }
        });

        // Назад в главное меню
        const back = this.add.text(this.scale.width / 2, this.scale.height - 36, 'Назад в меню', {
            fontFamily: 'Arial', fontSize: 22, color: '#ffffff',
            stroke: '#000000', strokeThickness: 5
        }).setOrigin(0.5).setInteractive({ useHandCursor: true });

        back.on('pointerdown', () => {
            this.scene.start('MainMenu');
        });
    }
}
