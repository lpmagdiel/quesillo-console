// The page's own loading screen (in index.html), shown until the console's first frame.

const raiz = () => document.getElementById('carga');

/** Lights the bar's blocks up to `avance` (0 to 1), with a line of text under it. */
export const mostrarAvance = (avance: number, texto = 'Cargando…') => {
    const el = raiz();
    if (!el) return;
    const bloques = el.querySelectorAll('.barra i');
    const on = Math.round(avance * bloques.length);
    bloques.forEach((b, i) => b.classList.toggle('on', i < on));
    const pct = Math.floor(avance * 100);
    el.setAttribute('aria-valuenow', String(pct));
    const linea = el.querySelector('.pct');
    if (linea) {
        linea.classList.remove('error');
        linea.textContent = `${texto} ${pct}%`;
    }
};

/** Something failed: says so on the loading screen, and a tap reloads the page. */
export const errorDeCarga = () => {
    const el = raiz();
    const linea = el?.querySelector('.pct');
    if (!el || !linea) return;
    linea.classList.add('error');
    linea.textContent = 'No se pudo cargar. Toca para reintentar';
    el.addEventListener('pointerdown', () => location.reload(), { once: true });
};

/** Fades the loading screen out: the console is on screen. */
export const ocultarCarga = () => {
    const el = raiz();
    if (!el) return;
    mostrarAvance(1);
    el.classList.add('fuera');
    setTimeout(() => el.remove(), 400);
};
