import { createScene, createSprite, createText, useActions, useKeyboard, usePointer, useScene, useUpdate } from 'nacatamalon';
import { MOBILE } from '../layout';
import { makeTextures } from '../art/textures';
import { VIRUSES } from '../data';
import { MENU_PAD, SCREEN_W } from '../screen';
import { memoryStore, newRun, remembered, runStore } from '../store';
import { useScreenLook, useScreenOffset } from './look';
import { useBackgroundMusic } from './bgm';
import { GAMEOVER_THEME, composeSong } from '../music';

export const GameOver = ({ level = 1 }: { level?: number }) => {
    useScreenLook();
    useScreenOffset(MENU_PAD);
    const actions = useActions();
    const tex = makeTextures();
    const scene = useScene();
    useBackgroundMusic(composeSong(GAMEOVER_THEME, level));
    const keys = useKeyboard();
    const pointer = usePointer();

    createText({ text: 'Infección', style: { fontSize: 24 }, anchor: { x: 0.5, y: 0 }, transform: { x: SCREEN_W / 2, y: 30 }, tint: '#e04a50' });
    createText({ text: 'El linfocito cayó en el nivel ' + level, anchor: { x: 0.5, y: 0 }, transform: { x: SCREEN_W / 2, y: 62 }, tint: '#ffffff' });
    createText({ text: 'Puntos: ' + runStore.state.score + '   ·   Mejor nivel: ' + memoryStore.state.bestLevel, anchor: { x: 0.5, y: 0 }, transform: { x: SCREEN_W / 2, y: 76 }, tint: '#fff070', font: 'nacatamalon:thin' });
    createText({
        text: 'Pero su memoria sobrevive: la próxima célula T reconocerá lo que ya venciste, como hace una vacuna.',
        style: { maxWidth: 300, align: 'center' }, anchor: { x: 0.5, y: 0 }, transform: { x: SCREEN_W / 2, y: 98 }, tint: '#8cff8c', font: 'nacatamalon:thin',
    });
    const step = 40;
    const startX = SCREEN_W / 2 - ((VIRUSES.length - 1) * step) / 2;
    VIRUSES.forEach((v, i) => {
        const n = remembered(v.id);
        createSprite({ texture: tex.virus[v.id]!, transform: { x: startX + i * step, y: 136 }, tint: n ? '#ffffff' : '#3a3050' });
        createText({ text: n ? 'x' + n : '?', anchor: { x: 0.5, y: 0 }, transform: { x: startX + i * step, y: 152 }, tint: n ? '#ffffff' : '#6a6080', font: 'nacatamalon:thin' });
    });
    const hero = createSprite({ texture: tex.tcellBlink, transform: { x: SCREEN_W / 2, y: 180 }, tint: '#806080' });
    const press = createText({ text: MOBILE ? 'A: otra vez   ·   B: título' : 'ENTER: otra vez   ·   ESC: título', anchor: { x: 0.5, y: 0 }, transform: { x: SCREEN_W / 2, y: 202 }, tint: '#ffffff' });

    let wait = 0.6;
    useUpdate((delta, time) => {
        wait -= delta;
        hero.transform.rotation = Math.sin(time) * 0.2;
        press.visible = Math.floor(time * 2) % 2 === 0;
        if (wait > 0) return;
        if (keys.justPressed('Escape') || actions.justPressed('dash')) {
            scene.change('Title');
        } else if (actions.justPressed('fire') || actions.justPressed('pause') || (!MOBILE && pointer.justPressed())) {
            newRun();
            scene.change('Level', { props: { level: 1 } });
        }
    });
    return createScene();
};
