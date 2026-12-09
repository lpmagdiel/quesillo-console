// Upright or on its side. The page is laid out for one shape when it loads (screen.ts), so:
//  - the console's "girar" button saves the choice and loads the page again the other way;
//  - a console on its side held upright is covered by "girá el teléfono" until it is turned
//    (nothing is lost), with a button to go back to upright;
//  - in 'auto', a sideways-only game opened upright asks to turn the phone, and turning it loads
//    the page again straight into the game, on its side; leaving it loads the upright menu again.
import { LANDSCAPE, LANDSCAPE_AUTO, MOBILE, ORIENTACION, ORIENTACION_KEY } from './screen';
import type { TOrientacion } from './screen';

const tumbado = () => innerWidth > innerHeight;

/** This address, or one that opens a game straight away, keeping ?movil if it was there. */
const direccion = (juego: string | null = new URLSearchParams(location.search).get('juego')) => {
    const q = new URLSearchParams();
    const now = new URLSearchParams(location.search);
    if (now.has('movil')) q.set('movil', '');
    if (juego) q.set('juego', juego);
    const s = q.toString().replace(/=(&|$)/g, '$1');
    return location.pathname + (s ? '?' + s : '');
};

const guardar = (o: TOrientacion) => {
    try {
        localStorage.setItem(ORIENTACION_KEY, o);
    } catch {
        /* private mode: it only lasts this load */
    }
};

/** The game playing now, if it is one that opens from the address (so a reload comes back to it). */
let juegoActual: string | null = new URLSearchParams(location.search).get('juego');
export const marcarJuego = (id: string | null) => {
    juegoActual = id;
};

/** The "girar" button: the console the other way round, from now on, back in the same game. */
export const cambiarOrientacion = () => {
    guardar(LANDSCAPE ? 'vertical' : 'horizontal');
    location.replace(direccion(juegoActual));
};

const CSS = `
#girar { position: fixed; inset: 0; z-index: 20; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 18px;
  background: #0b0710; color: #a8c8dc; font: bold 15px/1.35 ui-monospace, 'Courier New', monospace; text-align: center; padding: 24px; box-sizing: border-box; }
#girar .tel { width: 46px; height: 78px; border: 5px solid #c6ff4a; border-radius: 9px; position: relative; animation: girar 2.2s ease-in-out infinite; }
#girar .tel::after { content: ''; position: absolute; left: 50%; bottom: 5px; width: 10px; height: 3px; margin-left: -5px; background: #c6ff4a; }
#girar .t { color: #c6ff4a; font-size: 20px; letter-spacing: 1px; }
#girar .botones { display: flex; flex-direction: column; gap: 10px; margin-top: 6px; }
#girar button { font: inherit; font-size: 13px; color: #0b0710; background: #f0c419; border: 0; border-radius: 6px; padding: 10px 16px; }
#girar button.otro { color: #f0c419; background: transparent; border: 2px solid #f0c419; }
@keyframes girar { 0%, 25% { transform: rotate(0); } 55%, 100% { transform: rotate(-90deg); } }
`;

let tapa: HTMLDivElement | null = null;
const mostrar = (titulo: string, texto: string, botones: Array<[string, () => void]>) => {
    if (tapa) return;
    if (!document.getElementById('girar-css')) {
        const st = document.createElement('style');
        st.id = 'girar-css';
        st.textContent = CSS;
        document.head.appendChild(st);
    }
    tapa = document.createElement('div');
    tapa.id = 'girar';
    tapa.innerHTML = `<div class="tel"></div><div class="t">${titulo}</div><div>${texto}</div><div class="botones"></div>`;
    const caja = tapa.querySelector('.botones')!;
    botones.forEach(([label, fn], i) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = label;
        if (i > 0) b.className = 'otro';
        b.addEventListener('click', fn);
        caja.appendChild(b);
    });
    document.body.appendChild(tapa);
};
const ocultar = () => {
    tapa?.remove();
    tapa = null;
};

/** True while the console is covered, waiting for the phone to be turned: games should stand still. */
export const tapado = () => tapa !== null;

/** Once, at start: a console on its side held upright is covered until the phone is turned. */
export const vigilarGiro = (alTapar: (tapada: boolean) => void) => {
    if (!MOBILE || !LANDSCAPE) return;
    let antes = false;
    const revisar = () => {
        if (tumbado()) ocultar();
        else
            mostrar('Girá el teléfono', 'La consola está en horizontal.', [
                [
                    'Usar en vertical',
                    () => {
                        guardar('vertical');
                        location.replace(direccion(juegoActual));
                    },
                ],
            ]);
        if (tapado() !== antes) alTapar((antes = tapado()));
    };
    addEventListener('resize', revisar);
    revisar();
};

/**
 * Called by a sideways-only game while it runs. In 'auto' on an upright console, it asks to turn
 * the phone and loads the page again on its side once turned. Returns `girando()`: true while the
 * game is covered. `salir` goes back to the menu.
 */
export const exigirHorizontal = (juego: string, salir: () => void) => {
    marcarJuego(juego);
    const fuera = () => marcarJuego(null);
    if (!MOBILE || LANDSCAPE || ORIENTACION === 'vertical') return { girando: tapado, cerrar: fuera };
    const revisar = () => {
        if (tumbado()) location.replace(direccion(juego));
        else
            mostrar('Girá el teléfono', 'Este juego se disfruta en horizontal:<br>joystick a la izquierda, apuntás con el pulgar derecho.', [
                [
                    'Volver al menú',
                    () => {
                        cerrar();
                        salir();
                    },
                ],
                [
                    'Jugar en vertical',
                    () => {
                        removeEventListener('resize', revisar);
                        ocultar();
                        guardar('vertical');
                    },
                ],
            ]);
    };
    const cerrar = () => {
        fuera();
        removeEventListener('resize', revisar);
        ocultar();
    };
    addEventListener('resize', revisar);
    revisar();
    return { girando: tapado, cerrar };
};

/** Back to the console's menu: a console put on its side by the game goes upright again. */
export const salirAlMenu = (cambiar: () => void) => {
    if (LANDSCAPE_AUTO) location.replace(direccion(null));
    else cambiar();
};
