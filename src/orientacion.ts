// Games that only play with the phone on its side (PSP style). The page is laid out for one shape
// when it loads (screen.ts), so:
//  - an upright phone that opens one of those games shows "gira el teléfono", and turning it loads
//    the page again straight into the game, laid out sideways;
//  - a sideways console turned upright covers the game and waits to be turned back (no reload,
//    nothing lost);
//  - leaving the game from the sideways console loads the upright console's menu again.
import { LANDSCAPE, MOBILE } from './screen';

const tumbado = () => innerWidth > innerHeight;

/** The address that opens a game straight away, keeping ?movil if it was there. */
const direccion = (juego?: string) => {
    const q = new URLSearchParams();
    const now = new URLSearchParams(location.search);
    if (now.has('movil')) q.set('movil', '');
    if (juego) q.set('juego', juego);
    const s = q.toString().replace(/=(&|$)/g, '$1');
    return location.pathname + (s ? '?' + s : '');
};

const CSS = `
#girar { position: fixed; inset: 0; z-index: 20; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 18px;
  background: #0b0710; color: #a8c8dc; font: bold 15px/1.35 ui-monospace, 'Courier New', monospace; text-align: center; padding: 24px; box-sizing: border-box; }
#girar .tel { width: 46px; height: 78px; border: 5px solid #c6ff4a; border-radius: 9px; position: relative; animation: girar 2.2s ease-in-out infinite; }
#girar .tel::after { content: ''; position: absolute; left: 50%; bottom: 5px; width: 10px; height: 3px; margin-left: -5px; background: #c6ff4a; }
#girar .t { color: #c6ff4a; font-size: 20px; letter-spacing: 1px; }
#girar button { margin-top: 6px; font: inherit; font-size: 13px; color: #0b0710; background: #f0c419; border: 0; border-radius: 6px; padding: 10px 16px; }
@keyframes girar { 0%, 25% { transform: rotate(0); } 55%, 100% { transform: rotate(-90deg); } }
`;

/**
 * Called by a sideways-only game while it runs. Returns `girando()`: true while the phone is the
 * wrong way and the game is covered (the game should stand still). `salir` goes back to the menu
 * from the upright console's cover.
 */
export const exigirHorizontal = (juego: string, salir: () => void) => {
    if (!MOBILE) return { girando: () => false, cerrar: () => {} };
    let tapa: HTMLDivElement | null = null;
    const mostrar = () => {
        if (tapa) return;
        if (!document.getElementById('girar-css')) {
            const st = document.createElement('style');
            st.id = 'girar-css';
            st.textContent = CSS;
            document.head.appendChild(st);
        }
        tapa = document.createElement('div');
        tapa.id = 'girar';
        if (LANDSCAPE) {
            tapa.innerHTML = '<div class="tel"></div><div class="t">Volvé a girar el teléfono</div><div>El juego te espera en horizontal.</div>';
        } else {
            tapa.innerHTML =
                '<div class="tel"></div><div class="t">Girá el teléfono</div><div>Sal y Ceniza se juega en horizontal:<br>joystick a la izquierda, apuntás con el pulgar derecho.</div><button type="button">Volver al menú</button>';
            tapa.querySelector('button')!.addEventListener('click', () => {
                cerrar();
                salir();
            });
        }
        document.body.appendChild(tapa);
    };
    const ocultar = () => {
        tapa?.remove();
        tapa = null;
    };
    const revisar = () => {
        if (LANDSCAPE) {
            if (tumbado()) ocultar();
            else mostrar();
        } else if (tumbado()) {
            // turned sideways: load the page again laid out for it, straight into the game
            location.replace(direccion(juego));
        } else mostrar();
    };
    const cerrar = () => {
        removeEventListener('resize', revisar);
        ocultar();
    };
    addEventListener('resize', revisar);
    revisar();
    return { girando: () => tapa !== null, cerrar };
};

/** Back to the console's menu: on the sideways console that means loading the upright one again. */
export const salirAlMenu = (cambiar: () => void) => {
    if (LANDSCAPE) location.replace(direccion());
    else cambiar();
};
