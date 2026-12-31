import { Scene } from 'phaser';
import { LEVELS } from '../levels';
import { PLANTS, PLANT_SLOTS, PlantId } from '../settings';

// Одна карточка растения на экране выбора
type PickCard = {
    id: PlantId;
    bg: Phaser.GameObjects.Rectangle;
    check: Phaser.GameObjects.Text;
};

// Выбор растений перед боем (с 7 уровня):
// игрок отмечает, какие растения взять с собой — не больше PLANT_SLOTS.
export class PlantSelect extends Scene
{
    // Номер уровня, для которого выбираем растения
    private levelIndex = 0;
    // Какие растения есть на уровне
    private available: PlantId[] = [];
    // Какие растения игрок уже отметил
    private selected: PlantId[] = [];
    private cards: PickCard[] = [];
    private counter!: Phaser.GameObjects.Text;
    private startBg!: Phaser.GameObjects.Rectangle;
    private startText!: Phaser.GameObjects.Text;

    constructor ()
    {
        super('PlantSelect');
    }

    init (data: { level?: number })
    {
        this.levelIndex = Math.max(0, Math.min(data?.level ?? 0, LEVELS.length - 1));
        this.available = [...LEVELS[this.levelIndex].plants];
        this.selected = [];
        this.cards = [];
    }

    create ()
    {
        const level = LEVELS[this.levelIndex];
        const cx = this.scale.width / 2;

        // Фон карты уровня и затемнение
        const bgKey = level.map === 'pirate' && this.textures.exists('pirate-bg')
            ? 'pirate-bg'
            : level.map === 'wildwest' && this.textures.exists('wild-west-bg')
                ? 'wild-west-bg'
                : level.map === 'frost' && this.textures.exists('frost-bg')
                    ? 'frost-bg'
                    : level.map === 'lostcity' && this.textures.exists('lostcity-bg')
                        ? 'lostcity-bg'
                        : level.map;
        this.add.image(cx, this.scale.height / 2, bgKey)
            .setDisplaySize(this.scale.width, this.scale.height);
        this.add.rectangle(cx, this.scale.height / 2, this.scale.width, this.scale.height, 0x000000, 0.6);

        this.add.text(cx, 36, 'Выбери растения', {
            fontFamily: 'Arial Black', fontSize: 38, color: '#ffe95c',
            stroke: '#2b0a06', strokeThickness: 7
        }).setOrigin(0.5);

        // Подсказка-счётчик: сколько уже выбрано
        this.counter = this.add.text(cx, 76, '', {
            fontFamily: 'Arial', fontSize: 21, color: '#ffffff',
            stroke: '#000000', strokeThickness: 4
        }).setOrigin(0.5);

        // Карточки растений: не больше восьми в ряд (всего растений может быть 15)
        const perRow = 8;
        const cardW = 132;
        const cardH = 128;
        const gap = 12;
        const rowY = [186, 336];

        this.available.forEach((id, index) => {
            const row = Math.floor(index / perRow);
            const inRow = Math.min(perRow, this.available.length - row * perRow);
            const posInRow = index % perRow;
            const total = inRow * cardW + (inRow - 1) * gap;
            const startX = cx - total / 2 + cardW / 2;

            const x = startX + posInRow * (cardW + gap);
            const y = rowY[row];
            const def = PLANTS[id];

            const bg = this.add.rectangle(x, y, cardW, cardH, 0x6b4423, 0.95)
                .setStrokeStyle(3, 0xd9a441)
                .setInteractive({ useHandCursor: true });

            // Картинка растения
            const image = this.add.image(x, y - 26, def.texture);
            image.setScale(Math.min(78 / image.width, 54 / image.height));

            // Название
            this.add.text(x, y + 18, def.name, {
                fontFamily: 'Arial', fontSize: 14, color: '#ffffff',
                stroke: '#000000', strokeThickness: 3,
                align: 'center', wordWrap: { width: cardW - 14 }
            }).setOrigin(0.5);

            // Цена: солнышко и число
            const costText = this.add.text(x + 12, y + 48, `${def.cost}`, {
                fontFamily: 'Arial Black', fontSize: 16, color: '#ffe95c',
                stroke: '#3b2b00', strokeThickness: 3
            }).setOrigin(0, 0.5);
            this.add.image(x + 10 - costText.width, y + 48, 'sun').setScale(0.3);

            // Галочка выбора в правом верхнем углу карточки
            const check = this.add.text(x + cardW / 2 - 16, y - cardH / 2 + 16, '✓', {
                fontFamily: 'Arial Black', fontSize: 24, color: '#9be15d',
                stroke: '#12300a', strokeThickness: 4
            }).setOrigin(0.5).setVisible(false);

            bg.on('pointerdown', () => this.togglePlant(id));

            this.cards.push({ id, bg, check });
        });

        // Кнопка «Назад» — к выбору уровней
        const back = this.add.container(cx - 210, 462);
        const backBg = this.add.rectangle(0, 0, 220, 48, 0x6b4423, 0.95).setStrokeStyle(3, 0xd9a441);
        const backText = this.add.text(0, 0, 'Назад', {
            fontFamily: 'Arial Black', fontSize: 20, color: '#ffe95c',
            stroke: '#3b2b00', strokeThickness: 4
        }).setOrigin(0.5);
        back.add([backBg, backText]);
        back.setSize(220, 48);
        back.setInteractive({ useHandCursor: true });
        back.on('pointerdown', () => this.scene.start('LevelSelect'));

        // Кнопка «В бой!» — начинает уровень с выбранными растениями
        const start = this.add.container(cx + 210, 462);
        this.startBg = this.add.rectangle(0, 0, 280, 52, 0x6b4423, 0.95).setStrokeStyle(3, 0xd9a441);
        this.startText = this.add.text(0, 0, 'В бой!', {
            fontFamily: 'Arial Black', fontSize: 22, color: '#ffe95c',
            stroke: '#3b2b00', strokeThickness: 4
        }).setOrigin(0.5);
        start.add([this.startBg, this.startText]);
        start.setSize(280, 52);
        start.setInteractive({ useHandCursor: true });
        start.on('pointerdown', () => this.startBattle());

        this.refresh();
    }

    // Отметить или снять растение (больше PLANT_SLOTS взять нельзя)
    private togglePlant (id: PlantId)
    {
        if (this.selected.includes(id))
        {
            this.selected = this.selected.filter((item) => item !== id);
        }
        else if (this.selected.length < PLANT_SLOTS)
        {
            this.selected.push(id);
        }
        else
        {
            // Лимит: коротко покачиваем счётчик и красим его в красный
            this.counter.setColor('#ff6b6b');
            this.tweens.add({
                targets: this.counter,
                scale: 1.15,
                duration: 110,
                yoyo: true,
                onComplete: () => this.counter.setColor('#ffffff')
            });
            return;
        }

        this.refresh();
    }

    // Обновить вид карточек, счётчик и кнопку «В бой!»
    private refresh ()
    {
        this.cards.forEach(({ id, bg, check }) => {
            const on = this.selected.includes(id);
            bg.setFillStyle(on ? 0x8a6a1f : 0x6b4423, 0.95);
            bg.setStrokeStyle(on ? 5 : 3, on ? 0xffe95c : 0xd9a441);
            check.setVisible(on);
        });

        const level = LEVELS[this.levelIndex];
        this.counter.setText(`${level.name} · выбрано ${this.selected.length} из ${PLANT_SLOTS}`);

        // Пока ничего не выбрано — кнопка «В бой!» приглушена
        const canStart = this.selected.length > 0;
        this.startBg.setAlpha(canStart ? 1 : 0.55);
        this.startText.setAlpha(canStart ? 1 : 0.55);
    }

    // Начать бой с выбранными растениями
    private startBattle ()
    {
        if (!this.selected.length) return;

        this.scene.start('Game', { level: this.levelIndex, plants: [...this.selected] });
    }
}
