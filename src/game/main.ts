import { Boot } from './scenes/Boot';
import { GameOver } from './scenes/GameOver';
import { Win } from './scenes/Win';
import { Game as MainGame } from './scenes/Game';
import { MainMenu } from './scenes/MainMenu';
import { LevelSelect } from './scenes/LevelSelect';
import { PlantSelect } from './scenes/PlantSelect';
import { Pause } from './scenes/Pause';
import { Settings } from './scenes/Settings';
import { AUTO, Game, Scale } from 'phaser';
import { Preloader } from './scenes/Preloader';

//  Размер поля совпадает с картинкой газона (1200 × 519),
//  чтобы двор занимал весь экран без обрезки.
//  Полная справка по настройкам: https://docs.phaser.io/api-documentation/typedef/types-core#gameconfig
const config: Phaser.Types.Core.GameConfig = {
    type: AUTO,
    width: 1200,
    height: 519,
    parent: 'game-container',
    backgroundColor: '#20361b',
    scale: {
        mode: Scale.FIT,
        autoCenter: Scale.CENTER_BOTH
    },
    scene: [
        Boot,
        Preloader,
        MainMenu,
        LevelSelect,
        PlantSelect,
        MainGame,
        GameOver,
        Win,
        Pause,
        Settings
    ]
};

const StartGame = (parent: string) => {

    const game = new Game({ ...config, parent });

    // Ссылка на игру для автотестов (см. папку tests)
    (window as unknown as { __GAME__?: Game }).__GAME__ = game;

    return game;

}

export default StartGame;
