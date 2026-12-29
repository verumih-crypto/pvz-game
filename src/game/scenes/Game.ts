import { Scene } from 'phaser';
import { BOARD, CELL_W, CELL_H, SUN, cellCenter } from '../settings';
import { Sun } from '../objects/Sun';

// Сам бой. Пока есть: газон, сетка клеток, падающее солнце и счётчик солнца.
export class Game extends Scene
{
    private sunAmount = SUN.startAmount;
    private suns: Sun[] = [];
    private sunText!: Phaser.GameObjects.Text;
    private highlight!: Phaser.GameObjects.Rectangle;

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

        // Солнце падает по таймеру, плюс одно падает сразу
        this.time.addEvent({
            delay: SUN.fallInterval,
            loop: true,
            callback: () => this.spawnSun()
        });
        this.spawnSun();

        this.add.text(this.scale.width - 20, this.scale.height - 20, 'Нажми на солнце, чтобы собрать его', {
            fontFamily: 'Arial', fontSize: 18, color: '#ffffff',
            stroke: '#000000', strokeThickness: 4
        }).setOrigin(1, 1).setDepth(40);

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
        this.sunText.setText(`${this.sunAmount}`);

        // Счётчик «подпрыгивает» — видно, что солнце пришло
        this.tweens.add({
            targets: this.sunText,
            scale: 1.25,
            duration: 120,
            yoyo: true
        });
    }

    update (_time: number, delta: number)
    {
        this.suns.forEach((sun) => sun.update(delta));
        this.suns = this.suns.filter((sun) => !sun.isGone);
    }
}
