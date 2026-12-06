// MITOSIS: a falling-block puzzle played with cells. Pieces of four cells drop into a petri dish;
// a full row is a finished strip of tissue, and it divides away. Original art, name and music.
import { createScene, createSprite, createText, getColor, useActions, useKeyboard, useScene, useSound, useSpawn, useUpdate, destroy } from 'nacatamalon';
import type { TGameObject, TSprite, TTexture } from 'nacatamalon';
import { createPixelTexture } from 'nacatamalon/pixels';
import { MOBILE } from '../layout';
import { MENU_PAD, SCREEN_H, SCREEN_W } from '../screen';
import { CELL_COLORS, drawCellBlock, drawDish, drawGhostBlock } from '../arcade/art';
import { useArcadeInput } from '../arcade/input';
import { arcadeStore } from '../arcade/store';
import { useScreenLook, useScreenOffset } from './look';
import { useBackgroundMusic } from './bgm';
import { MITOSIS_THEME, composeSong } from '../music';

const COLS = 10;
const ROWS = 20;
const C = 10;
const BX = Math.round((SCREEN_W - COLS * C) / 2);
const BY = 8;

/** The seven shapes of four cells, as [x, y] in a 4x4 box. */
const SHAPES: [number, number][][] = [
    [[0, 1], [1, 1], [2, 1], [3, 1]],
    [[1, 0], [2, 0], [1, 1], [2, 1]],
    [[1, 0], [0, 1], [1, 1], [2, 1]],
    [[1, 0], [2, 0], [0, 1], [1, 1]],
    [[0, 0], [1, 0], [1, 1], [2, 1]],
    [[0, 0], [0, 1], [1, 1], [2, 1]],
    [[2, 0], [0, 1], [1, 1], [2, 1]],
];
/** The box each shape turns inside. */
const BOX = [4, 2, 3, 3, 3, 3, 3];
const KICKS: [number, number][] = [[0, 0], [-1, 0], [1, 0], [0, -1], [-2, 0], [2, 0], [0, 1]];
const LINE_POINTS = [0, 100, 300, 500, 800];

type TPiece = { kind: number; rot: number; x: number; y: number };

const cellsOf = (p: TPiece): [number, number][] => {
    const n = BOX[p.kind]!;
    return SHAPES[p.kind]!.map(([x, y]) => {
        let cx = x;
        let cy = y;
        for (let r = 0; r < p.rot; r++) [cx, cy] = [n - 1 - cy, cx];
        return [p.x + cx, p.y + cy];
    });
};

const Spark = ({ x, y, color }: { x: number; y: number; color: string }) => ({ sprite: createSprite({ width: 2, height: 2, tint: color, transform: { x, y }, zIndex: 5 }) });

export const Mitosis = () => {
    useScreenLook();
    useScreenOffset(MENU_PAD);
    const actions = useActions();
    const keys = useKeyboard();
    const scene = useScene();
    const input = useArcadeInput();
    const music = useBackgroundMusic(composeSong(MITOSIS_THEME, 21));
    const sfx = {
        move: useSound({ sfx: { preset: 'hit', pitch: 3, seed: 1, volume: 0.15 } }),
        turn: useSound({ sfx: { preset: 'jump', pitch: 2.4, seed: 2, volume: 0.2 } }),
        lock: useSound({ sfx: { preset: 'hit', pitch: 1, seed: 3, volume: 0.3 } }),
        line: useSound({ sfx: { preset: 'coin', pitch: 1.2, seed: 5, volume: 0.45 } }),
        four: useSound({ sfx: { preset: 'cheer', length: 1.5, volume: 0.4 } }),
        over: useSound({ sfx: { preset: 'explosion', seed: 3, volume: 0.5 } }),
    };
    const makeSpark = useSpawn(Spark, { name: 'Spark', parent: 'scene' });

    const blockTex: TTexture[] = CELL_COLORS.map((_, i) => createPixelTexture(drawCellBlock(i), { key: 'mitosis-cell-' + i }));
    const ghostTex = createPixelTexture(drawGhostBlock(), { key: 'mitosis-ghost' });
    const WHITE = getColor('#ffffff');
    const GHOST = getColor('rgba(255,255,255,0.35)');
    const FLASH = getColor('#fff8c0');

    // the dish and the board
    createSprite({ texture: createPixelTexture(drawDish(SCREEN_W, SCREEN_H, 3), { key: 'mitosis-bg' }), anchor: { x: 0, y: 0 }, transform: { y: -MENU_PAD } });
    createSprite({ width: COLS * C + 6, height: ROWS * C + 6, anchor: { x: 0, y: 0 }, transform: { x: BX - 3, y: BY - 3 }, tint: '#4a3a6a' });
    createSprite({ width: COLS * C + 2, height: ROWS * C + 2, anchor: { x: 0, y: 0 }, transform: { x: BX - 1, y: BY - 1 }, tint: '#0a0612' });
    const grid: TSprite[] = [];
    for (let y = 0; y < ROWS; y++)
        for (let x = 0; x < COLS; x++)
            grid.push(createSprite({ texture: blockTex[0]!, anchor: { x: 0, y: 0 }, transform: { x: BX + x * C, y: BY + y * C }, visible: false, zIndex: 1 }));

    // left: the score
    const LX = BX / 2;
    createText({ text: 'MITOSIS', style: { fontSize: 16 }, anchor: { x: 0.5, y: 0 }, transform: { x: LX, y: 12 }, tint: '#8cff8c' });
    const label = (text: string, x: number, y: number) => createText({ text, anchor: { x: 0.5, y: 0 }, transform: { x, y }, tint: '#8a84a0', font: 'nacatamalon:thin' });
    const value = (x: number, y: number, color = '#ffffff') => createText({ text: '0', anchor: { x: 0.5, y: 0 }, transform: { x, y }, tint: color });
    label('PUNTOS', LX, 48);
    const scoreText = value(LX, 58);
    label('FILAS', LX, 80);
    const linesText = value(LX, 90);
    label('NIVEL', LX, 112);
    const levelText = value(LX, 122);
    label('RÉCORD', LX, 144);
    const bestText = value(LX, 154, '#fff070');

    // right: the next piece and the controls
    const RX = BX + COLS * C + (SCREEN_W - BX - COLS * C) / 2;
    label('SIGUIENTE', RX, 14);
    createSprite({ width: 50, height: 32, transform: { x: RX, y: 44 }, tint: '#0a0612' });
    const preview: TSprite[] = [0, 1, 2, 3].map(() => createSprite({ texture: blockTex[0]!, anchor: { x: 0, y: 0 }, transform: { x: 0, y: 0 } }));
    const help = MOBILE
        ? ['Cruceta/joystick:', 'mover', '', 'arriba: soltar', 'abajo: acelerar', '', 'A: girar', 'B: girar al revés', 'START: pausa']
        : ['Flechas: mover', '', 'arriba: soltar', 'abajo: acelerar', '', 'espacio/J: girar', 'shift/L: al revés', 'P/Esc: pausa'];
    help.forEach((t, i) => label(t, RX, 80 + i * 11));

    // overlays
    const shade = createSprite({ width: SCREEN_W, height: SCREEN_H, anchor: { x: 0, y: 0 }, transform: { y: -MENU_PAD }, tint: 'rgba(11,7,16,0.82)', zIndex: 8 });
    const big = createText({ text: '', style: { fontSize: 24 }, anchor: { x: 0.5, y: 0 }, transform: { x: SCREEN_W / 2, y: 40 }, tint: '#8cff8c', zIndex: 9 });
    const sub = createText({ text: '', style: { maxWidth: 320, align: 'center' }, anchor: { x: 0.5, y: 0 }, transform: { x: SCREEN_W / 2, y: 76 }, tint: '#ffffff', font: 'nacatamalon:thin', zIndex: 9 });
    const prompt = createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: SCREEN_W / 2, y: 150 }, tint: '#ffffff', zIndex: 9 });
    const prompt2 = createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: SCREEN_W / 2, y: 170 }, tint: '#a8c8dc', font: 'nacatamalon:thin', zIndex: 9 });
    const demo: TSprite[] = [];
    [[0, 0], [1, 0], [2, 0], [2, 1], [4, 1], [5, 1], [5, 0], [6, 0], [8, 0], [8, 1], [9, 1], [10, 1]].forEach(([x, y], i) =>
        demo.push(createSprite({ texture: blockTex[[6, 6, 6, 6, 3, 3, 3, 3, 0, 0, 0, 0][i]!]!, anchor: { x: 0, y: 0 }, transform: { x: SCREEN_W / 2 - 55 + x! * 10, y: 116 + y! * 10 }, zIndex: 9 })),
    );

    // ---------- the game ----------
    let board: number[] = [];
    let piece: TPiece;
    let next = 0;
    let bag: number[] = [];
    let score = 0;
    let lines = 0;
    let level = 1;
    let fall = 0;
    let lockTime = 0;
    let lockMoves = 0;
    let state: 'title' | 'play' | 'clearing' | 'over' = 'title';
    let paused = false;
    let clearing: number[] = [];
    let clearTime = 0;
    let wait = 0;
    const sparks: { obj: TGameObject<{ sprite: TSprite }>; x: number; y: number; vx: number; vy: number; life: number }[] = [];

    const draw = () => {
        if (!bag.length) bag = [0, 1, 2, 3, 4, 5, 6].sort(() => Math.random() - 0.5);
        return bag.pop()!;
    };
    const fits = (p: TPiece) =>
        cellsOf(p).every(([x, y]) => x >= 0 && x < COLS && y < ROWS && (y < 0 || board[y * COLS + x]! < 0));
    const spawn = () => {
        piece = { kind: next, rot: 0, x: next === 1 ? 3 : 3, y: next === 0 ? -1 : 0 };
        next = draw();
        lockTime = 0;
        lockMoves = 0;
        fall = 0;
        if (!fits(piece)) gameOver();
    };
    const start = () => {
        board = Array(COLS * ROWS).fill(-1);
        bag = [];
        next = draw();
        score = 0;
        lines = 0;
        level = 1;
        state = 'play';
        paused = false;
        music.fade(1, 0.3);
        spawn();
    };
    const gameOver = () => {
        state = 'over';
        wait = 0.8;
        sfx.over.play();
        music.fade(0.3, 0.5);
        if (score > arcadeStore.state.mitosis)
            arcadeStore.set((s) => {
                s.mitosis = score;
            });
    };
    const ghostY = () => {
        const g = { ...piece };
        while (fits({ ...g, y: g.y + 1 })) g.y++;
        return g.y;
    };
    const tryMove = (dx: number, dy: number) => {
        const p = { ...piece, x: piece.x + dx, y: piece.y + dy };
        if (!fits(p)) return false;
        piece = p;
        if (lockTime > 0 && lockMoves < 15) {
            lockTime = 0;
            lockMoves++;
        }
        return true;
    };
    const tryTurn = (dir: number) => {
        if (piece.kind === 1) return;
        const rot = (piece.rot + dir + 4) % 4;
        for (const [kx, ky] of KICKS) {
            const p = { ...piece, rot, x: piece.x + kx, y: piece.y + ky };
            if (fits(p)) {
                piece = p;
                if (lockTime > 0 && lockMoves < 15) {
                    lockTime = 0;
                    lockMoves++;
                }
                sfx.turn.play();
                return;
            }
        }
    };
    const lock = () => {
        for (const [x, y] of cellsOf(piece)) {
            if (y < 0) {
                gameOver();
                return;
            }
            board[y * COLS + x] = piece.kind;
        }
        sfx.lock.play();
        clearing = [];
        for (let y = 0; y < ROWS; y++) if (board.slice(y * COLS, y * COLS + COLS).every((c) => c >= 0)) clearing.push(y);
        if (clearing.length) {
            state = 'clearing';
            clearTime = 0.35;
            (clearing.length === 4 ? sfx.four : sfx.line).play();
            score += LINE_POINTS[clearing.length]! * level;
            for (const y of clearing)
                for (let x = 0; x < COLS; x++)
                    for (let k = 0; k < 2; k++) {
                        const a = Math.random() * Math.PI * 2;
                        const sp = 30 + Math.random() * 60;
                        const color = CELL_COLORS[board[y * COLS + x]!]![1];
                        const px = BX + x * C + 5;
                        const py = BY + y * C + 5;
                        sparks.push({ obj: makeSpark({ x: px, y: py, color }), x: px, y: py, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.5 + Math.random() * 0.3 });
                    }
        } else spawn();
    };
    const finishClear = () => {
        for (const y of clearing) {
            board.splice(y * COLS, COLS);
            board.unshift(...Array(COLS).fill(-1));
        }
        lines += clearing.length;
        level = 1 + Math.floor(lines / 10);
        clearing = [];
        state = 'play';
        spawn();
    };

    const render = (time: number) => {
        const show = state !== 'title';
        const active = state === 'play' ? cellsOf(piece) : [];
        const gy = state === 'play' ? ghostY() - piece.y : 0;
        const flash = state === 'clearing' && Math.floor(time * 20) % 2 === 0;
        for (let y = 0; y < ROWS; y++)
            for (let x = 0; x < COLS; x++) {
                const s = grid[y * COLS + x]!;
                const c = board[y * COLS + x] ?? -1;
                s.visible = show && c >= 0;
                if (c >= 0) {
                    s.texture = blockTex[c]!;
                    s.tint = clearing.includes(y) && flash ? FLASH : state === 'over' ? GHOST : WHITE;
                }
            }
        if (state === 'play') {
            for (const [x, y] of active) {
                const g = y + gy;
                if (g >= 0 && gy > 0) {
                    const s = grid[g * COLS + x]!;
                    if (!s.visible) {
                        s.visible = true;
                        s.texture = ghostTex;
                        s.tint = GHOST;
                    }
                }
            }
            for (const [x, y] of active) {
                if (y < 0) continue;
                const s = grid[y * COLS + x]!;
                s.visible = true;
                s.texture = blockTex[piece.kind]!;
                s.tint = WHITE;
            }
        }
        // the next piece, centred in its window
        const cells = SHAPES[next]!;
        const minX = Math.min(...cells.map((c) => c[0]));
        const maxX = Math.max(...cells.map((c) => c[0]));
        const minY = Math.min(...cells.map((c) => c[1]));
        const maxY = Math.max(...cells.map((c) => c[1]));
        cells.forEach(([x, y], i) => {
            const s = preview[i]!;
            s.visible = state !== 'title';
            s.texture = blockTex[next]!;
            s.transform.x = RX - ((maxX - minX + 1) * C) / 2 + (x - minX) * C;
            s.transform.y = 44 - ((maxY - minY + 1) * C) / 2 + (y - minY) * C;
        });
        scoreText.text = String(score);
        linesText.text = String(lines);
        levelText.text = String(level);
        bestText.text = String(Math.max(score, arcadeStore.state.mitosis));
    };

    const overlay = (time: number) => {
        const on = state === 'title' || state === 'over' || paused;
        shade.visible = big.visible = sub.visible = prompt.visible = prompt2.visible = on;
        demo.forEach((d, i) => {
            d.visible = state === 'title';
            d.transform.y = 116 + ([0, 0, 0, 1, 1, 1, 0, 0, 0, 1, 1, 1][i]! * 10) + Math.sin(time * 3 + Math.floor(i / 4)) * 2;
        });
        if (!on) return;
        const blink = Math.floor(time * 2) % 2 === 0;
        if (state === 'title') {
            big.text = 'MITOSIS';
            big.tint = getColor('#8cff8c');
            sub.text = 'Las células caen en la placa de cultivo. Encájalas sin huecos: cada fila completa es tejido nuevo que se divide y deja espacio.';
            prompt.text = blink ? (MOBILE ? 'PULSA START O A' : 'PULSA ENTER PARA EMPEZAR') : '';
            prompt2.text = MOBILE ? 'B: volver al menú' : 'Shift o L: volver al menú';
        } else if (state === 'over') {
            big.text = 'Placa llena';
            big.tint = getColor('#ff9090');
            sub.text = 'Puntos: ' + score + '   ·   Filas: ' + lines + '   ·   Récord: ' + arcadeStore.state.mitosis;
            prompt.text = blink ? 'A: otra vez' : '';
            prompt2.text = MOBILE ? 'B: volver al menú' : 'Shift o L: volver al menú';
        } else {
            big.text = 'PAUSA';
            big.tint = getColor('#ffffff');
            sub.text = '';
            prompt.text = MOBILE ? 'START: seguir' : 'P: seguir';
            prompt2.text = MOBILE ? 'B: volver al menú' : 'Shift o L: volver al menú';
        }
    };

    useUpdate((delta, time) => {
        input.poll();
        for (let i = sparks.length - 1; i >= 0; i--) {
            const s = sparks[i]!;
            s.life -= delta;
            s.vy += 120 * delta;
            s.x += s.vx * delta;
            s.y += s.vy * delta;
            s.obj.api.sprite.transform.x = s.x;
            s.obj.api.sprite.transform.y = s.y;
            if (s.life <= 0) {
                destroy(s.obj);
                sparks.splice(i, 1);
            }
        }
        const fire = actions.justPressed('fire');
        const back = actions.justPressed('dash');
        const pause = actions.justPressed('pause') || (!MOBILE && keys.justPressed('Enter') && state !== 'play');

        if (state === 'title' || state === 'over') {
            wait -= delta;
            if (back) scene.change('Menu');
            else if (wait <= 0 && (fire || pause)) start();
        } else if (paused) {
            if (pause) {
                paused = false;
                music.fade(1, 0.3);
            } else if (back) scene.change('Menu');
        } else if (pause) {
            paused = true;
            music.fade(0.25, 0.3);
        } else if (state === 'clearing') {
            clearTime -= delta;
            if (clearTime <= 0) finishClear();
        } else {
            if (input.repeat('left', delta) && tryMove(-1, 0)) sfx.move.play();
            if (input.repeat('right', delta) && tryMove(1, 0)) sfx.move.play();
            if (fire) tryTurn(1);
            if (back) tryTurn(-1);
            if (input.pressed('up')) {
                let n = 0;
                while (tryMove(0, 1)) n++;
                score += n * 2;
                lock();
            } else {
                const speed = input.held('down') ? 0.035 : Math.max(0.05, 0.8 * Math.pow(0.84, level - 1));
                const grounded = !fits({ ...piece, y: piece.y + 1 });
                if (grounded) {
                    lockTime += delta;
                    if (lockTime >= 0.5) lock();
                } else {
                    fall += delta;
                    while (fall >= speed) {
                        fall -= speed;
                        if (!tryMove(0, 1)) break;
                        if (input.held('down')) score += 1;
                    }
                }
            }
        }
        render(time);
        overlay(time);
    });
    return createScene();
};
