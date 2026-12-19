import { createGame, registerGameSystem, useGame, useScene } from 'nacatamalon';
import { ACTIONS, CANVAS_H, CANVAS_MAX_H, CANVAS_MIN_H, CANVAS_W, LANDSCAPE, MOBILE } from './layout';
import { Shell } from './scenes/shell';
import { vigilarGiro } from './orientacion';
import { memoryStore, newRun, runStore } from './store';
import { Menu } from './scenes/menu';
import { Cargando } from './scenes/cargando';
import { avance, cargarCartucho, cartuchoDe, escenasDeCartuchos } from './cartuchos';
import { errorDeCarga, mostrarAvance, ocultarCarga } from './pantalla-carga';
import { contarJuego, contarVisita } from './estadisticas';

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
const first = juego === 'mitosis' ? 'Mitosis' : juego === 'tanquetas' ? 'Tanquetas' : juego === 'robanavidad' ? 'Robanavidad' : juego === 'volcanazo' ? 'Volcanazo' : juego === 'carreta' ? 'Carreta' : juego === 'comando' ? 'Comando' : juego === 'alvuelo' ? 'AlVuelo' : juego === 'salceniza' ? 'SalCeniza' : juego === 'chocoyos' ? 'Chocoyos' : juego === 'raya' ? 'Raya' : juego === 'toro' ? 'Toro' : juego === 'fritanga' ? 'Fritanga' : juego === 'ascensor' ? 'Ascensor' : juego === 'correo' ? 'Correo' : juego === 'eco' ? 'Eco' : juego === 'cadejo' ? 'Cadejo' : juego === 'bloques' ? 'Bloques' : juego === 'soplo' ? 'Soplo' : juego === 'lava' ? 'Lava' : juego === 'chicha' ? 'Chicha' : juego === 'brujula' ? 'Brujula' : juego === 'tuani' ? 'Tuani' : juego === 'disco' ? 'Disco' : juego === 'guardabarranco' ? 'Guardabarranco' : juego === 'linfocito' ? 'Title' : 'Menu';
const start = nivel > 0 ? 'Level' : first;

// Starting straight in a game: download it first, under the page's loading bar.
const id = cartuchoDe(start);
if (id) {
    contarJuego(id);
    const timer = setInterval(() => mostrarAvance(avance[id] ?? 0, 'Cargando juego…'), 50);
    await cargarCartucho(id).finally(() => clearInterval(timer));
}

// Anything left around the canvas on a phone is the console's colour too.
if (MOBILE) {
    document.documentElement.style.background = document.body.style.background = '#f0c419';
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#f0c419');
}

// On a phone the game sits inside a handheld console, drawn over every scene.
registerGameSystem('consola', () => {
    if (MOBILE) useScene().launch('Shell');
    // a console on its side held upright: covered and frozen until the phone is turned
    const g = useGame();
    vigilarGiro((on) => (on ? g.pause('giro') : g.resume('giro')));
});

const game = createGame('#app', {
    width: CANVAS_W,
    height: CANVAS_H,
    background: '#0b0710',
    scaling: MOBILE ? 'contain' : 'integer',
    ...(MOBILE && !LANDSCAPE ? { keep: 'width' as const, minHeight: CANVAS_MIN_H, maxHeight: CANVAS_MAX_H } : {}),
    actions: ACTIONS,
})({ Menu, Shell, Cargando, ...escenasDeCartuchos() }, start);

game.on('ready', () => {
    ocultarCarga();
    contarVisita((window as Window & { __render?: string }).__render ?? '');
    // An installable app (PWA): the service worker keeps the console playable offline. It is
    // registered once the console is up, so caching every game never slows the first load.
    if (import.meta.env.PROD && 'serviceWorker' in navigator) void navigator.serviceWorker.register('./sw.js').catch(() => {});
});
game.on('error', (error) => {
    console.error(error);
    errorDeCarga();
});
