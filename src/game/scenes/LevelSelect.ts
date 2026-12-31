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
// Карточек много, поэтому они стоят в два ряда.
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

        this.add.text(this.scale.width / 2, 44, 'Выбери уровень', {
            fontFamily: 'Arial Black', fontSize: 40, color: '#f7f56b',
            stroke: '#2b4d16', strokeThickness: 8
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
                    line: isOpen
                        ? (level.bridges
                            ? `Мостов: ${level.bridges.length} · Волн: ${level.waves.length}`
                            : level.rails
                                ? `Рельс: ${level.rails.length} · Волн: ${level.waves.length}`
                                : level.map === 'frost'
                                    ? `Ветер: раз в 2 мин · Волн: ${level.waves.length}`
                                    : level.sunTiles
                                        ? `Солнечные клетки · Волн: ${level.waves.length}`
                                        : `Волн: ${level.waves.length}`)
                        : 'Пройди прошлый уровень',
                    open: isOpen,
                    onPick: () => level.pickPlants
                        ? this.scene.start('PlantSelect', { level: index })
                        : this.scene.start('Game', { level: index })
                };
            })
        ];

        // В одном ряду не больше семи карточек (обучение и 18 уровней — 7 + 7 + 5)
        const perRow = 7;
        const cardW = 150;
        const cardH = 120;
        const gap = 10;
        const rowY = [148, 276, 404];

        cards.forEach((card, index) => {
            const row = Math.floor(index / perRow);
            const inRow = Math.min(perRow, cards.length - row * perRow);
            const posInRow = index % perRow;
            const total = inRow * cardW + (inRow - 1) * gap;
            const startX = (this.scale.width - total) / 2 + cardW / 2;

            const x = startX + posInRow * (cardW + gap);
            const y = rowY[row];
            const isOpen = card.open;

            // Карточка уровня
            const bg = this.add.rectangle(x, y, cardW, cardH, isOpen ? 0x6b4423 : 0x3a3a3a, 0.95)
                .setStrokeStyle(4, isOpen ? 0xd9a441 : 0x666666);
            bg.setInteractive({ useHandCursor: isOpen });

            this.add.text(x, y - 38, card.title, {
                fontFamily: 'Arial Black', fontSize: 19, color: '#ffe95c',
                stroke: '#3b2b00', strokeThickness: 4
            }).setOrigin(0.5);

            this.add.text(x, y - 6, card.name, {
                fontFamily: 'Arial', fontSize: 16, color: isOpen ? '#ffffff' : '#aaaaaa',
                stroke: '#000000', strokeThickness: 4,
                align: 'center', wordWrap: { width: cardW - 16 }
            }).setOrigin(0.5);

            this.add.text(x, y + 36, card.line, {
                fontFamily: 'Arial', fontSize: 13, color: isOpen ? '#d6ff9e' : '#999999',
                stroke: '#000000', strokeThickness: 3,
                align: 'center', wordWrap: { width: cardW - 16 }
            }).setOrigin(0.5);

            if (isOpen)
            {
                bg.on('pointerdown', card.onPick);
            }
        });

        // Назад в главное меню (кнопка с подложкой — удобно нажимать пальцем)
        const back = this.add.container(this.scale.width / 2, this.scale.height - 30);
        const backBg = this.add.rectangle(0, 0, 260, 44, 0x6b4423, 0.95).setStrokeStyle(3, 0xd9a441);
        const backText = this.add.text(0, 0, 'Назад в меню', {
            fontFamily: 'Arial Black', fontSize: 20, color: '#ffe95c',
            stroke: '#3b2b00', strokeThickness: 4
        }).setOrigin(0.5);

        back.add([backBg, backText]);
        back.setSize(260, 44);
        back.setInteractive({ useHandCursor: true });

        back.on('pointerdown', () => {
            this.scene.start('MainMenu');
        });
    }
}
