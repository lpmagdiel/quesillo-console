import { createGame, registerGameSystem, useScene } from 'nacatamalon';
import { ACTIONS, CANVAS_H, CANVAS_MAX_H, CANVAS_MIN_H, CANVAS_W, MOBILE } from './layout';
import { Shell } from './scenes/shell';
import { memoryStore, newRun, runStore } from './store';
import { GameOver } from './scenes/gameover';
import { Level } from './scenes/level';
import { Title } from './scenes/title';
import { Hud } from './scenes/hud';
import { Menu } from './scenes/menu';
import { Mitosis } from './scenes/mitosis';
import { Tanquetas } from './scenes/tanquetas';
import { Robanavidad } from './scenes/robanavidad';
import { Volcanazo } from './scenes/volcanazo';
import { Carreta } from './scenes/carreta';
import { Comando } from './scenes/comando';

// An installable app (PWA): the service worker keeps the console playable offline.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    addEventListener('load', () => void navigator.serviceWorker.register('./sw.js').catch(() => {}));
}

// The immune memory is saved in the browser: load it before the first scene.
await memoryStore.load();

// ?nivel=3 in the address starts straight in that level (handy to try zones).
const nivel = Number(new URLSearchParams(location.search).get('nivel'));
if (nivel > 0) {
    newRun();
    runStore.set((s) => {
        s.level = Math.floor(nivel);
    });
}

// ?juego=mitosis, ?juego=tanquetas or ?juego=linfocito skips the console's menu.
const juego = new URLSearchParams(location.search).get('juego');
const first = juego === 'mitosis' ? 'Mitosis' : juego === 'tanquetas' ? 'Tanquetas' : juego === 'robanavidad' ? 'Robanavidad' : juego === 'volcanazo' ? 'Volcanazo' : juego === 'carreta' ? 'Carreta' : juego === 'comando' ? 'Comando' : juego === 'linfocito' ? 'Title' : 'Menu';

// Anything left around the canvas on a phone is the console's colour too.
if (MOBILE) {
    document.documentElement.style.background = document.body.style.background = '#f0c419';
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#f0c419');
}

// On a phone the game sits inside a handheld console, drawn over every scene.
registerGameSystem('consola', () => {
    if (MOBILE) useScene().launch('Shell');
});

createGame('#app', {
    width: CANVAS_W,
    height: CANVAS_H,
    background: '#0b0710',
    scaling: MOBILE ? 'contain' : 'integer',
    ...(MOBILE ? { keep: 'width' as const, minHeight: CANVAS_MIN_H, maxHeight: CANVAS_MAX_H } : {}),
    actions: ACTIONS,
})({ Menu, Title, Level, GameOver, Hud, Shell, Mitosis, Tanquetas, Robanavidad, Volcanazo, Carreta, Comando }, nivel > 0 ? 'Level' : first);
