import { Scene, GameObjects } from 'phaser';
import { COMBAT, PLANTS, PlantId } from '../settings';

// Растение на газоне: само по себе растёт (подсолнух даёт солнце),
// стреляет по зомби (горохострел) и получает укусы (орех).
export class Plant
{
    readonly id: PlantId;
    readonly col: number;
    readonly row: number;
    readonly sprite: GameObjects.Image;

    hp: number;

    private scene: Scene;
    private timer: number;
    private dead = false;

    // Вызывается, когда растение съели — игра убирает его с клетки
    onEaten?: () => void;

    constructor (scene: Scene, id: PlantId, col: number, row: number, x: number, y: number)
    {
        this.scene = scene;
        this.id = id;
        this.col = col;
        this.row = row;

        const def = PLANTS[id];
        this.hp = def.hp;

        // Сколько ждать до первого действия
        this.timer = id === 'sunflower' ? COMBAT.firstSunDelay : COMBAT.fireInterval;

        this.sprite = scene.add.image(x, y, def.texture).setDepth(25 + row);
    }

    // Каждый кадр: подсолнух копит солнце, горохострел стреляет
    update (delta: number, hasZombieAhead: boolean, shoot: () => void, giveSun: () => void)
    {
        if (this.dead) return;

        if (this.id === 'wallnut')
        {
            return;
        }

        this.timer -= delta;
        if (this.timer > 0) return;

        if (this.id === 'sunflower')
        {
            this.timer = COMBAT.sunInterval;
            giveSun();
        }
        else
        {
            // Горохострел ждёт зомби в своём ряду справа
            if (hasZombieAhead)
            {
                this.timer = COMBAT.fireInterval;
                shoot();
            }
            else
            {
                // Проверяем почаще, не появился ли зомби
                this.timer = 150;
            }
        }
    }

    // Зомби укусил растение
    takeDamage (amount: number)
    {
        if (this.dead) return;

        this.hp -= amount;

        // Короткая вспышка — видно, что укусили
        this.sprite.setTint(0xff8888);
        this.scene.time.delayedCall(90, () => {
            if (!this.dead) this.sprite.clearTint();
        });

        if (this.hp <= 0)
        {
            this.dead = true;
            this.sprite.destroy();
            if (this.onEaten) this.onEaten();
        }
    }

    get isDead ()
    {
        return this.dead;
    }
}
