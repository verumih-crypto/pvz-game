import { Scene, GameObjects } from 'phaser';
import { SUN } from '../settings';

// Солнце: падает сверху, лежит немного, потом исчезает.
// Если по нему щёлкнуть — вызывает onCollect.
export class Sun
{
    public readonly sprite: GameObjects.Image;
    private scene: Scene;
    private collected = false;
    private onCollect: () => void;
    private landingY: number;
    private falling = true;

    // startY — откуда солнце начинает падать (с неба или от подсолнуха)
    constructor (scene: Scene, x: number, landingY: number, onCollect: () => void, startY = -40)
    {
        this.scene = scene;
        this.landingY = landingY;
        this.onCollect = onCollect;
        this.falling = startY < landingY;

        this.sprite = scene.add.image(x, startY, 'sun')
            .setInteractive({ useHandCursor: true })
            .setDepth(50)
            .setScale(SUN.scale);

        // Лёгкое покачивание размера, чтобы солнце было живым
        scene.tweens.add({
            targets: this.sprite,
            scale: SUN.scale * 1.08,
            duration: 700,
            yoyo: true,
            repeat: -1
        });

        this.sprite.on('pointerdown', () => this.collect());

        // Если не щёлкнули — солнце тает
        scene.time.delayedCall(SUN.lifeMs, () => this.fadeOut());
    }

    // Падение вниз; вызывается каждый кадр
    update (delta: number)
    {
        if (!this.falling) return;

        this.sprite.y += (SUN.fallSpeed * delta) / 1000;

        if (this.sprite.y >= this.landingY)
        {
            this.sprite.y = this.landingY;
            this.falling = false;
        }
    }

    private collect ()
    {
        if (this.collected) return;

        this.collected = true;
        this.onCollect();

        // Солнце улетает к счётчику и исчезает
        this.scene.tweens.add({
            targets: this.sprite,
            x: 60,
            y: 40,
            scale: SUN.scale * 0.5,
            alpha: 0,
            duration: 350,
            onComplete: () => this.destroy()
        });
    }

    private fadeOut ()
    {
        if (this.collected) return;

        this.collected = true;
        this.scene.tweens.add({
            targets: this.sprite,
            alpha: 0,
            duration: 600,
            onComplete: () => this.destroy()
        });
    }

    private destroy ()
    {
        this.sprite.destroy();
    }

    // Солнце уже убрано с поля?
    get isGone ()
    {
        return this.collected;
    }
}
