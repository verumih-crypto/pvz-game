import { Scene } from 'phaser';
import { BOARD, CELL_W, CELL_H, SUN, CARD, PLANTS, PLANT_ORDER, PlantId, cellCenter } from '../settings';
import { Sun } from '../objects/Sun';

// Одна карточка растения внизу экрана
type PlantCard = {
    id: PlantId;
    container: Phaser.GameObjects.Container;
    bg: Phaser.GameObjects.Rectangle;
    image: Phaser.GameObjects.Image;
};

// Сам бой: газон, сетка, солнце, карточки растений и посадка.
// Зомби и стрельба будут на следующем шаге.
export class Game extends Scene
{
    private sunAmount = SUN.startAmount;
    private suns: Sun[] = [];
    private sunText!: Phaser.GameObjects.Text;
    private highlight!: Phaser.GameObjects.Rectangle;

    private cards: PlantCard[] = [];
    private selectedPlant: PlantId | null = null;

    // Какие клетки уже заняты растением
    private occupied = new Set<string>();

    constructor ()
    {
        super('Game');
    }

    create ()
    {
        // Двор на весь экран
        this.add.image(this.scale.width / 2, this.scale.height / 2, 'lawn');

        this.drawGrid();
        this.createHighlight();
        this.createSunCounter();
        this.createPlantCards();

        // Щелчок по газону сажает выбранное растение
        this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
            this.onFieldClick(pointer.x, pointer.y);
        });

        // Солнце падает по таймеру, плюс одно падает сразу
        this.time.addEvent({
            delay: SUN.fallInterval,
            loop: true,
            callback: () => this.spawnSun()
        });
        this.spawnSun();

        // Убираем солнца при выходе с экрана
        this.events.once('shutdown', () => {
            this.suns.forEach((sun) => sun.sprite.destroy());
            this.suns = [];
        });
    }

    // Лёгкая сетка клеток поверх газона
    private drawGrid ()
    {
        const grid = this.add.graphics().setDepth(10);
        grid.lineStyle(1, 0xffffff, 0.22);

        for (let col = 0; col <= BOARD.cols; col++)
        {
            const x = BOARD.left + col * CELL_W;
            grid.lineBetween(x, BOARD.top, x, BOARD.bottom);
        }

        for (let row = 0; row <= BOARD.rows; row++)
        {
            const y = BOARD.top + row * CELL_H;
            grid.lineBetween(BOARD.left, y, BOARD.right, y);
        }
    }

    // Подсветка клетки под курсором
    private createHighlight ()
    {
        this.highlight = this.add.rectangle(0, 0, CELL_W - 2, CELL_H - 2, 0xffffff, 0.25)
            .setDepth(20)
            .setVisible(false);

        this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
            const cell = this.cellAt(pointer.x, pointer.y);

            if (cell)
            {
                const center = cellCenter(cell.col, cell.row);
                this.highlight.setPosition(center.x, center.y).setVisible(true);
            }
            else
            {
                this.highlight.setVisible(false);
            }
        });
    }

    // Счётчик солнца в левом верхнем углу
    private createSunCounter ()
    {
        this.add.rectangle(20, 20, 170, 52, 0x000000, 0.35)
            .setOrigin(0, 0).setDepth(30);

        this.add.image(48, 46, 'sun').setScale(0.6).setDepth(31);

        this.sunText = this.add.text(78, 46, `${this.sunAmount}`, {
            fontFamily: 'Arial Black', fontSize: 26, color: '#ffe95c',
            stroke: '#3b2b00', strokeThickness: 5
        }).setOrigin(0, 0.5).setDepth(31);
    }

    // Карточки растений внизу экрана
    private createPlantCards ()
    {
        const y = this.scale.height - CARD.marginBottom - CARD.height / 2;

        PLANT_ORDER.forEach((id, index) => {
            const def = PLANTS[id];
            const x = CARD.marginLeft + index * (CARD.width + CARD.gap) + CARD.width / 2;

            const container = this.add.container(x, y).setDepth(60);

            // Подложка карточки
            const bg = this.add.rectangle(0, 0, CARD.width, CARD.height, 0x6b4423, 0.95)
                .setStrokeStyle(3, 0xd9a441);

            // Картинка растения, вписанная в верх карточки
            const image = this.add.image(0, -8, def.texture);
            const fit = Math.min(68 / image.width, 56 / image.height);
            image.setScale(fit);

            // Цена внизу справа
            const costText = this.add.text(CARD.width / 2 - 10, CARD.height / 2 - 10, `${def.cost}`, {
                fontFamily: 'Arial Black', fontSize: 18, color: '#ffe95c',
                stroke: '#3b2b00', strokeThickness: 4
            }).setOrigin(1, 0.5);

            const costSun = this.add.image(CARD.width / 2 - 14 - costText.width, CARD.height / 2 - 10, 'sun')
                .setScale(0.32);

            container.add([bg, image, costText, costSun]);

            // Щелчок по карточке выбирает растение
            container.setSize(CARD.width, CARD.height);
            container.setInteractive({ useHandCursor: true });
            container.on('pointerdown', () => {
                this.selectedPlant = this.selectedPlant === id ? null : id;
                this.refreshCards();
            });

            this.cards.push({ id, container, bg, image });
        });

        this.refreshCards();
    }

    // Обновляем вид карточек: хватает ли солнца и какое выбрано
    private refreshCards ()
    {
        this.cards.forEach((card) => {
            const def = PLANTS[card.id];
            const affordable = this.sunAmount >= def.cost;
            const selected = this.selectedPlant === card.id;

            card.image.setAlpha(affordable ? 1 : 0.45);
            card.container.setAlpha(affordable ? 1 : 0.7);
            card.bg.setFillStyle(0x6b4423, 0.95);
            card.bg.setStrokeStyle(selected ? 5 : 3, selected ? 0xffe95c : 0xd9a441);
        });
    }

    // Щелчок по газону: если что-то выбрано — сажаем
    private onFieldClick (x: number, y: number)
    {
        if (!this.selectedPlant) return;

        const cell = this.cellAt(x, y);
        if (!cell) return;

        const def = PLANTS[this.selectedPlant];

        // Нет солнца или клетка занята — ничего не делаем
        if (this.sunAmount < def.cost) return;
        if (this.occupied.has(`${cell.col},${cell.row}`)) return;

        this.plant(this.selectedPlant, cell.col, cell.row);
    }

    // Сажаем растение в клетку
    private plant (id: PlantId, col: number, row: number)
    {
        const def = PLANTS[id];
        const center = cellCenter(col, row);

        const sprite = this.add.image(center.x, center.y, def.texture)
            .setDepth(25 + row);

        // Подгоняем размер под клетку: высота растения — def.height
        const baseScale = def.height / sprite.height;
        sprite.setScale(baseScale * 0.3);

        // Растение «вырастает» из земли
        this.tweens.add({
            targets: sprite,
            scale: baseScale,
            duration: 180,
            ease: 'Back.Out'
        });

        this.occupied.add(`${col},${row}`);
        this.spendSun(def.cost);

        // После посадки выбор сбрасывается
        this.selectedPlant = null;
        this.refreshCards();
    }

    // Куда попал щелчок — какая это клетка (или ничего)
    private cellAt (x: number, y: number)
    {
        if (x < BOARD.left || x > BOARD.right || y < BOARD.top || y > BOARD.bottom)
        {
            return null;
        }

        return {
            col: Math.floor((x - BOARD.left) / CELL_W),
            row: Math.floor((y - BOARD.top) / CELL_H)
        };
    }

    // Новое солнце падает с неба
    private spawnSun ()
    {
        // Случайная точка в пределах газона
        const minX = BOARD.left + CELL_W;
        const maxX = BOARD.right - CELL_W;
        const minY = BOARD.top + CELL_H * 0.5;
        const maxY = BOARD.bottom - CELL_H * 0.5;

        const x = minX + Math.random() * (maxX - minX);
        const landingY = minY + Math.random() * (maxY - minY);

        this.suns.push(new Sun(this, x, landingY, () => this.addSun(SUN.value)));
    }

    // Начислить солнце и обновить счётчик
    private addSun (amount: number)
    {
        this.sunAmount += amount;
        this.updateSunText();

        // Счётчик «подпрыгивает» — видно, что солнце пришло
        this.tweens.add({
            targets: this.sunText,
            scale: 1.25,
            duration: 120,
            yoyo: true
        });
    }

    // Потратить солнце на растение
    private spendSun (amount: number)
    {
        this.sunAmount -= amount;
        this.updateSunText();
    }

    private updateSunText ()
    {
        this.sunText.setText(`${this.sunAmount}`);
        this.refreshCards();
    }

    update (_time: number, delta: number)
    {
        this.suns.forEach((sun) => sun.update(delta));
        this.suns = this.suns.filter((sun) => !sun.isGone);
    }
}
