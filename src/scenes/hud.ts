import { createScene, createSprite, createText, getColor, useUpdate } from 'nacatamalon';
import { useScreenOffset } from './look';
import { makeTextures } from '../art/textures';
import { VIRUSES } from '../data';
import { SCREEN_H, SCREEN_W } from '../screen';
import { memoryBonus, remembered, runStore } from '../store';

export type THudState = {
    hp: number;
    size: number;
    left: number;
    level: number;
    zone: string;
    banner: string;
    bannerTime: number;
    fact: string;
    factTime: number;
    shake: number;
};

const DARK = '#0b0710';

const IDLE: THudState = { hp: 100, size: 1, left: 0, level: 1, zone: '', banner: '', bannerTime: 0, fact: '', factTime: 0, shake: 0 };

/**
 * What stays on the screen: health, size, the zone, and the immune memory along the bottom.
 * A scene of its own, launched over the level, so it is always drawn on top of the world.
 */
export const Hud = ({ state = IDLE }: { state?: THudState }) => {
    useScreenOffset();
    const tex = makeTextures();

    // health
    createSprite({ width: 66, height: 9, tint: DARK, anchor: { x: 0, y: 0 }, transform: { x: 4, y: 4 }, zIndex: 20 });
    const hpBar = createSprite({ width: 62, height: 5, tint: '#e04a50', anchor: { x: 0, y: 0 }, transform: { x: 6, y: 6 }, zIndex: 21 });
    const hpText = createText({ text: '', transform: { x: 74, y: 5 }, tint: '#ffffff', zIndex: 21, font: 'nacatamalon:thin' });
    const sizeText = createText({ text: '', transform: { x: 4, y: 16 }, tint: '#a8c8dc', zIndex: 21, font: 'nacatamalon:thin' });
    const scoreText = createText({ text: '', transform: { x: 4, y: 26 }, tint: '#fff070', zIndex: 21, font: 'nacatamalon:thin' });

    // zone
    const zoneText = createText({ text: '', transform: { x: SCREEN_W - 4, y: 4 }, anchor: { x: 1, y: 0 }, tint: '#ffffff', zIndex: 21 });
    const leftText = createText({ text: '', transform: { x: SCREEN_W - 4, y: 15 }, anchor: { x: 1, y: 0 }, tint: '#ff9090', zIndex: 21, font: 'nacatamalon:thin' });

    // immune memory
    const step = 40;
    const startX = SCREEN_W / 2 - ((VIRUSES.length - 1) * step) / 2;
    createSprite({ width: VIRUSES.length * step + 8, height: 24, tint: 'rgba(11,7,16,0.75)', transform: { x: SCREEN_W / 2, y: SCREEN_H - 13 }, zIndex: 20 });
    createText({ text: 'MEMORIA', transform: { x: startX - 18, y: SCREEN_H - 34 }, tint: '#8cff8c', zIndex: 21, font: 'nacatamalon:thin' });
    const icons = VIRUSES.map((v, i) => {
        const x = startX + i * step;
        const icon = createSprite({ texture: tex.virus[v.id]!, transform: { x: x - 8, y: SCREEN_H - 13, scaleX: 0.55, scaleY: 0.55 }, zIndex: 21 });
        const count = createText({ text: '', transform: { x: x + 2, y: SCREEN_H - 16 }, tint: '#ffffff', zIndex: 22, font: 'nacatamalon:thin' });
        return { v, icon, count };
    });

    // messages
    const banner = createText({ text: '', style: { fontSize: 16, align: 'center', maxWidth: SCREEN_W - 16 }, anchor: { x: 0.5, y: 0.5 }, transform: { x: SCREEN_W / 2, y: 70 }, tint: '#ffffff', zIndex: 30 });
    const bannerShadow = createText({ text: '', style: { fontSize: 16, align: 'center', maxWidth: SCREEN_W - 16 }, anchor: { x: 0.5, y: 0.5 }, transform: { x: SCREEN_W / 2 + 1, y: 71 }, tint: DARK, zIndex: 29 });
    const factBack = createSprite({ width: SCREEN_W - 24, height: 26, tint: 'rgba(11,7,16,0.85)', transform: { x: SCREEN_W / 2, y: SCREEN_H - 46 }, zIndex: 28, visible: false });
    const fact = createText({ text: '', style: { maxWidth: SCREEN_W - 36, align: 'center' }, anchor: { x: 0.5, y: 0.5 }, transform: { x: SCREEN_W / 2, y: SCREEN_H - 46 }, tint: '#e8f6ff', zIndex: 29, font: 'nacatamalon:thin' });

    let shown = '';
    useUpdate((delta, time) => {
        const hp = Math.max(0, state.hp);
        hpBar.width = Math.max(0, Math.round((62 * hp) / 100));
        hpBar.tint = getColor(hp > 50 ? '#5ad06a' : hp > 25 ? '#f0c040' : '#e04a50');
        hpText.text = Math.ceil(hp) + '';
        sizeText.text = 'TAMAÑO x' + state.size.toFixed(2);
        scoreText.text = 'PUNTOS ' + runStore.state.score;
        zoneText.text = state.zone + ' · ' + state.level;
        leftText.text = 'Virus: ' + state.left;

        for (const it of icons) {
            const n = remembered(it.v.id);
            it.icon.tint = getColor(n > 0 ? '#ffffff' : 'rgba(0,0,0,0.55)');
            it.count.text = n > 0 ? 'x' + memoryBonus(it.v.id).toFixed(1) : '?';
            it.count.tint = getColor(n > 0 ? '#fff070' : '#6a6080');
        }

        state.bannerTime -= delta;
        const b = state.bannerTime > 0 ? state.banner : '';
        if (b !== shown) {
            banner.text = b;
            bannerShadow.text = b;
            shown = b;
        }
        const bob = Math.round(Math.sin(time * 4) * 2);
        banner.transform.y = 70 + bob;
        bannerShadow.transform.y = 71 + bob;

        state.factTime -= delta;
        const showFact = state.factTime > 0 && state.fact !== '';
        if (fact.text !== (showFact ? state.fact : '')) fact.text = showFact ? state.fact : '';
        factBack.visible = showFact;
    });
    return createScene();
};
