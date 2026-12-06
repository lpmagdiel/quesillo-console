// Pixel art generated in code: every virus is drawn after its real shape (morphology),
// simplified to a few pixels the way a 16-bit console would show it.
import {
    createPixels,
    drawLine,
    fillCircle,
    fillEllipse,
    fillPolygon,
    fillRect,
    outlinePixels,
    setPixel,
} from 'nacatamalon/pixels';
import type { TPixels } from 'nacatamalon/pixels';

const OUTLINE = '#0b0710';
const TAU = Math.PI * 2;

const ring = (p: TPixels, cx: number, cy: number, count: number, r0: number, r1: number, offset: number, draw: (x0: number, y0: number, x1: number, y1: number, i: number) => void) => {
    for (let i = 0; i < count; i++) {
        const a = offset + (i * TAU) / count;
        const c = Math.cos(a);
        const s = Math.sin(a);
        draw(Math.round(cx + c * r0), Math.round(cy + s * r0), Math.round(cx + c * r1), Math.round(cy + s * r1), i);
    }
    return p;
};

/** SARS-CoV-2: a round envelope with a crown of club-shaped S spikes. */
export const drawCorona = (): TPixels => {
    const p = createPixels(30, 30);
    const c = 15;
    ring(p, c, c, 12, 8, 11, 0.13, (x0, y0, x1, y1) => {
        drawLine(p, x0, y0, x1, y1, '#9a2a32');
        fillCircle(p, x1, y1, 1, '#e04a50');
    });
    fillCircle(p, c, c, 8, '#8a7a78');
    fillCircle(p, c - 1, c - 1, 7, '#b8a8a2');
    fillCircle(p, c - 2, c - 2, 4, '#d8cac2');
    setPixel(p, c - 3, c - 4, '#f4ece6');
    // M and E proteins dotted on the membrane
    for (const [x, y] of [[c + 3, c - 2], [c - 4, c + 3], [c + 1, c + 5], [c + 5, c + 3], [c - 1, c - 6]]) {
        setPixel(p, x, y, '#c05a64');
    }
    return outlinePixels(p, OUTLINE);
};

/** Influenza A: a lumpy envelope covered in HA rods and NA mushrooms. */
export const drawInfluenza = (): TPixels => {
    const p = createPixels(28, 28);
    const c = 14;
    ring(p, c, c, 20, 7, 11, 0, (x0, y0, x1, y1, i) => {
        if (i % 3 === 0) {
            drawLine(p, x0, y0, x1, y1, '#3aa088');
            fillCircle(p, x1, y1, 1, '#6ce0b8');
        } else {
            drawLine(p, x0, y0, x1, y1, '#e0c050');
        }
    });
    fillEllipse(p, c, c, 8, 7, '#4a3a8a');
    fillEllipse(p, c - 1, c - 1, 6, 5, '#6a5ab0');
    fillCircle(p, c - 3, c - 3, 2, '#9a8ad8');
    // the eight RNA segments seen through the envelope
    for (let i = 0; i < 8; i++) {
        const a = (i * TAU) / 8;
        setPixel(p, Math.round(c + 1 + Math.cos(a) * 3), Math.round(c + 1 + Math.sin(a) * 3), '#d08ae8');
    }
    return outlinePixels(p, OUTLINE);
};

/** Bacteriophage T4: icosahedral head, collar, striped tail, baseplate and six bent legs. */
export const drawPhage = (): TPixels => {
    const p = createPixels(20, 32);
    const c = 10;
    // head
    fillPolygon(p, [{ x: c, y: 1 }, { x: c + 6, y: 5 }, { x: c + 6, y: 12 }, { x: c, y: 16 }, { x: c - 6, y: 12 }, { x: c - 6, y: 5 }], '#4890a8');
    fillPolygon(p, [{ x: c, y: 1 }, { x: c - 6, y: 5 }, { x: c - 6, y: 12 }, { x: c, y: 9 }], '#a8e0f0');
    fillPolygon(p, [{ x: c, y: 1 }, { x: c + 6, y: 5 }, { x: c, y: 9 }], '#78c0d8');
    fillPolygon(p, [{ x: c - 6, y: 12 }, { x: c, y: 9 }, { x: c, y: 16 }], '#70b8d0');
    // collar and tail sheath
    fillRect(p, c - 3, 16, 7, 2, '#3a5868');
    fillRect(p, c - 1, 18, 3, 7, '#a0b8c8');
    for (let y = 19; y < 25; y += 2) drawLine(p, c - 1, y, c + 1, y, '#607888');
    // baseplate
    fillRect(p, c - 4, 25, 9, 2, '#506878');
    // legs (tail fibres)
    drawLine(p, c - 4, 26, c - 7, 28, '#b0c8d8');
    drawLine(p, c - 7, 28, c - 8, 30, '#b0c8d8');
    drawLine(p, c - 2, 27, c - 4, 30, '#b0c8d8');
    drawLine(p, c + 4, 26, c + 7, 28, '#b0c8d8');
    drawLine(p, c + 7, 28, c + 8, 30, '#b0c8d8');
    drawLine(p, c + 2, 27, c + 4, 30, '#b0c8d8');
    return outlinePixels(p, OUTLINE);
};

/** HIV: an envelope studded with gp120 knobs and the cone-shaped capsid inside. */
export const drawHiv = (): TPixels => {
    const p = createPixels(28, 28);
    const c = 14;
    ring(p, c, c, 9, 8, 10, 0.3, (x0, y0, x1, y1) => {
        drawLine(p, x0, y0, x1, y1, '#2a7a5a');
        fillCircle(p, x1, y1, 1, '#a8e060');
    });
    fillCircle(p, c, c, 8, '#2a7a5e');
    fillCircle(p, c - 1, c - 1, 7, '#4aaa86');
    fillCircle(p, c - 3, c - 3, 2, '#7ad0aa');
    // conical capsid, narrow end up-left
    fillPolygon(p, [{ x: c - 3, y: c - 4 }, { x: c - 1, y: c - 5 }, { x: c + 5, y: c + 2 }, { x: c + 1, y: c + 5 }], '#e8c040');
    drawLine(p, c - 3, c - 4, c + 1, c + 5, '#a07820');
    // its two RNA strands
    setPixel(p, c, c, '#d03a3a');
    setPixel(p, c + 2, c + 1, '#d03a3a');
    return outlinePixels(p, OUTLINE);
};

/** Ebola: a long filament that curls at one end like a shepherd's crook. */
export const drawEbola = (): TPixels => {
    const p = createPixels(36, 24);
    const pts: Array<[number, number]> = [];
    for (let x = 3; x <= 24; x += 0.5) pts.push([x, 18 + Math.sin(x * 0.45) * 1.2]);
    const cx = 25;
    const cy = 11;
    const r = 6.5;
    for (let a = Math.PI / 2; a > Math.PI / 2 - TAU * 0.85; a -= 0.08) {
        pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
    for (const [x, y] of pts) fillCircle(p, Math.round(x), Math.round(y), 2, '#4a8a2a');
    for (const [x, y] of pts) setPixel(p, Math.round(x), Math.round(y) - 1, '#a0e070');
    for (let i = 0; i < pts.length; i += 7) {
        const [x, y] = pts[i]!;
        setPixel(p, Math.round(x), Math.round(y) + 1, '#2a5a18');
    }
    return outlinePixels(p, OUTLINE);
};

/** Adenovirus: an icosahedral capsid with a fibre and knob at each vertex. */
export const drawAdeno = (): TPixels => {
    const p = createPixels(32, 32);
    const c = 16;
    const verts: Array<{ x: number; y: number }> = [];
    for (let i = 0; i < 6; i++) {
        const a = Math.PI / 6 + (i * TAU) / 6;
        verts.push({ x: Math.round(c + Math.cos(a) * 9), y: Math.round(c + Math.sin(a) * 9) });
    }
    ring(p, c, c, 6, 9, 13, Math.PI / 6, (x0, y0, x1, y1) => {
        drawLine(p, x0, y0, x1, y1, '#e0d0a0');
        fillCircle(p, x1, y1, 1, '#fff0c0');
    });
    const shades = ['#b07020', '#d89040', '#f0b060', '#f8c878', '#d89040', '#9a6018'];
    for (let i = 0; i < 6; i++) {
        fillPolygon(p, [{ x: c, y: c }, verts[i]!, verts[(i + 1) % 6]!], shades[i]!);
    }
    // capsomere dots
    for (const [x, y] of [[c, c - 4], [c - 4, c + 2], [c + 4, c + 2], [c, c]]) setPixel(p, x!, y!, '#fff0c0');
    return outlinePixels(p, OUTLINE);
};

/** E. coli: a rod-shaped bacterium that swims with its flagella behind it. */
export const drawEcoli = (): TPixels => {
    const p = createPixels(32, 16);
    for (const off of [-3, 0, 3]) {
        for (let x = 1; x <= 10; x++) {
            setPixel(p, x, Math.round(8 + off * 0.7 + Math.sin(x * 1.1 + off) * 1.6), '#e8c0d0');
        }
    }
    fillEllipse(p, 19, 8, 10, 5, '#8a3a5a');
    fillEllipse(p, 19, 7, 9, 4, '#c86c8c');
    fillEllipse(p, 18, 6, 6, 1, '#f0a0bc');
    // pili
    for (const x of [13, 17, 21, 25]) {
        setPixel(p, x, 1, '#e8c0d0');
        setPixel(p, x + 1, 14, '#e8c0d0');
    }
    setPixel(p, 22, 9, '#6a2a48');
    setPixel(p, 15, 9, '#6a2a48');
    return outlinePixels(p, OUTLINE);
};

/** Rotavirus: a triple-layered capsid that looks like a wheel. */
export const drawRota = (): TPixels => {
    const p = createPixels(28, 28);
    const c = 14;
    ring(p, c, c, 14, 10, 12, 0, (x0, y0, x1, y1) => drawLine(p, x0, y0, x1, y1, '#f8c070'));
    fillCircle(p, c, c, 10, '#c05020');
    fillCircle(p, c, c, 9, '#e07030');
    fillCircle(p, c, c, 7, '#f09848');
    ring(p, c, c, 10, 2, 7, 0.2, (x0, y0, x1, y1) => drawLine(p, x0, y0, x1, y1, '#b04818'));
    fillCircle(p, c, c, 2, '#a03810');
    setPixel(p, c - 5, c - 6, '#ffd8a0');
    return outlinePixels(p, OUTLINE);
};

/** The hero: a T lymphocyte. Big nucleus, microvilli and T-cell receptors. */
export const drawTCell = (blink = false): TPixels => {
    const p = createPixels(24, 24);
    const c = 12;
    // T-cell receptors (TCR), little Y shapes
    ring(p, c, c, 6, 9, 11, 0.5, (x0, y0, x1, y1) => {
        drawLine(p, x0, y0, x1, y1, '#e0c040');
        setPixel(p, x1 + 1, y1, '#f8e070');
        setPixel(p, x1 - 1, y1, '#f8e070');
    });
    ring(p, c, c, 16, 9, 9, 0, (x0, y0) => fillCircle(p, x0, y0, 1, '#a8c8dc'));
    fillCircle(p, c, c, 9, '#a8c8dc');
    fillCircle(p, c - 1, c - 1, 8, '#d8eef8');
    // the nucleus fills most of a lymphocyte
    fillCircle(p, c + 1, c + 1, 6, '#5a3aa8');
    fillCircle(p, c, c, 5, '#7a5ac8');
    fillCircle(p, c - 2, c - 2, 2, '#a88ae8');
    // eyes
    if (blink) {
        drawLine(p, c - 3, c, c - 1, c, '#1a1030');
        drawLine(p, c + 2, c, c + 4, c, '#1a1030');
    } else {
        fillRect(p, c - 3, c - 2, 2, 3, '#ffffff');
        fillRect(p, c + 2, c - 2, 2, 3, '#ffffff');
        fillRect(p, c - 2, c - 1, 1, 2, '#1a1030');
        fillRect(p, c + 3, c - 1, 1, 2, '#1a1030');
    }
    setPixel(p, c - 4, c - 6, '#ffffff');
    return outlinePixels(p, OUTLINE);
};

/** A red blood cell: a biconcave disc, lighter at the rim. */
export const drawRbc = (): TPixels => {
    const p = createPixels(14, 12);
    fillEllipse(p, 7, 6, 6, 5, '#a01c2e');
    fillEllipse(p, 7, 6, 5, 4, '#d0303e');
    fillEllipse(p, 7, 6, 2, 1, '#8a1626');
    setPixel(p, 4, 3, '#f06a6a');
    return p;
};

/** A platelet / debris speck for the other organs. */
export const drawSpeck = (color: string, light: string): TPixels => {
    const p = createPixels(8, 6);
    fillEllipse(p, 4, 3, 3, 2, color);
    setPixel(p, 3, 2, light);
    return p;
};

/** A granzyme shot. */
export const drawBolt = (): TPixels => {
    const p = createPixels(7, 7);
    fillCircle(p, 3, 3, 3, '#5aa83a');
    fillCircle(p, 3, 3, 2, '#c8f870');
    setPixel(p, 3, 3, '#ffffff');
    return p;
};

/** A ring that marks a virus small enough to absorb. */
export const drawRing = (): TPixels => {
    const p = createPixels(34, 34);
    for (let i = 0; i < 24; i++) {
        if (i % 2) continue;
        const a = (i * TAU) / 24;
        const b = ((i + 1) * TAU) / 24;
        drawLine(p, Math.round(17 + Math.cos(a) * 15), Math.round(17 + Math.sin(a) * 15), Math.round(17 + Math.cos(b) * 15), Math.round(17 + Math.sin(b) * 15), '#8cff8c');
    }
    return p;
};
