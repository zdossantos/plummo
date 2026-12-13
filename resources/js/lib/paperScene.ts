import type { Stroke } from '@/types/rooms';
import * as T from 'three';
import { turntable, turnSeconds } from './turntable';
import type { Cue, Mode } from './theatre';

// A turned music box, built bottom to top. Coordinates are fractions of
// the radius and height. The rolled edges and pleats share one mesh.
function plinth(tint: string, medal: boolean) {
    const gold = '#ffbf4e',
        cream = '#fff3b4',
        edge = '#753751';
    const rows: [number, number, string, number?][] = [
        [0.88, 0, edge],
        [0.96, 0.025, edge],
        [0.98, 0.05, gold],
        [0.98, 0.073, cream],
        [0.94, 0.09, gold],
        [0.91, 0.1, edge],
        [0.91, 0.12, tint],
        [0.92, 0.145, tint, 0.025],
        [0.92, 0.825, tint, 0.025],
        [0.92, 0.85, tint],
        [0.93, 0.86, edge],
        [0.98, 0.88, gold],
        [1, 0.9, cream],
        [1, 0.93, edge],
        [1, 0.96, tint],
        [0.985, 0.99, '#fff6dc'],
        [0.965, 1, cream],
        [0.918, 1, gold],
        [0.9, 1, tint],
        [0.72, 1, '#ffecce'],
        [0.47, 1, medal ? '#bd806d' : '#ce958f'],
        [0, 1, '#734470'],
    ];
    const uv: number[] = [],
        positions: number[] = [],
        colors: number[] = [],
        indices: number[] = [];
    const segments = medal ? 128 : 64;
    rows.forEach(([radius, y, hex, fold], j) => {
        for (let i = 0; i <= segments; i++) {
            const a = (i / segments) * Math.PI * 2;
            const flute = Math.cos((medal ? 32 : 16) * a);
            const r = radius + (fold || 0) * flute;
            positions.push(r * Math.sin(a), y, r * Math.cos(a));
            uv.push((i / segments) * 7, y * 2 + (j >= 15 ? 1 - radius : 0));
            const shade =
                j >= 15
                    ? 1
                    : 0.57 +
                      0.4 * Math.cos(a + 0.48) +
                      0.09 * Math.cos(2 * a + 0.5) +
                      (fold ? 0.075 * flute - 0.24 * (y < 0.2 ? 1 : 0) : 0);
            const c = new T.Color(hex).multiplyScalar(Math.max(0.26, shade));
            if (j < 15)
                c.lerp(new T.Color('#4c245e'), 0.22 * (1 - Math.cos(a)));
            colors.push(c.r, c.g, c.b);
            const n = j * (segments + 1) + i;
            if (i && j)
                indices.push(
                    n - segments - 2,
                    n - segments - 1,
                    n,
                    n - segments - 2,
                    n,
                    n - 1,
                );
        }
    });
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    g.setIndex(indices);
    return g;
}

// Ten folded paper facets catch the light independently as the star turns.
function star() {
    const points: number[] = [];
    for (let i = 0; i < 10; i++) {
        points.push(0, 0, 0.42);
        for (const j of [i, i + 1]) {
            const a = (j * Math.PI) / 5,
                r = j % 2 ? 0.49 : 1;
            points.push(-r * Math.sin(a), r * Math.cos(a), 0);
        }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(points, 3));
    g.computeVertexNormals();
    return g;
}

// A creased petal reused for the leaves and flowers around the stage.
function petal() {
    const g = new T.BufferGeometry();
    g.setAttribute(
        'position',
        new T.Float32BufferAttribute(
            [
                0, 0, 0, -0.38, 0.48, 0.12, -0.28, 0.88, 0.25, 0, 1, 0.28, 0.28,
                0.88, 0.25, 0.38, 0.48, 0.12, 0, 0.52, -0.08,
            ],
            3,
        ),
    );
    g.setIndex([0, 6, 1, 1, 6, 2, 2, 6, 3, 3, 6, 4, 4, 6, 5, 5, 6, 0]);
    g.computeVertexNormals();
    return g;
}

export function createScene(
    canvas: HTMLCanvasElement,
    context: WebGL2RenderingContext,
) {
    const renderer = new T.WebGLRenderer({ canvas, context, alpha: true });
    const scene = new T.Scene(),
        camera = new T.OrthographicCamera(-1, 1, 1, -1, 1, 10000);
    camera.position.z = 5000;
    const sun = new T.DirectionalLight('#fff0c1', 2.45);
    sun.position.set(-4, 6, 4);
    scene.add(sun, new T.HemisphereLight('#fff5cc', '#e1776d', 1.8));

    // Fine paper fibres stay locked to the revolving surface.
    const fibres = new Uint8Array(128 * 128 * 4);
    for (let i = 0; i < fibres.length; i += 4) {
        const grey = 216 + (((i * 2654435761) >>> 24) % 40);
        fibres.set([grey, grey, grey, 255], i);
    }
    const grain = new T.DataTexture(fibres, 128, 128);
    grain.wrapS = grain.wrapT = T.RepeatWrapping;
    grain.magFilter = grain.minFilter = T.LinearFilter;
    grain.needsUpdate = true;
    const card = new T.MeshBasicMaterial({ vertexColors: true, map: grain });
    const gilded = new T.MeshLambertMaterial({
        color: '#ffbe36',
        side: T.DoubleSide,
    });
    const fold = star();
    const stars = new T.InstancedMesh(fold, gilded, 96);
    stars.frustumCulled = false;
    stars.instanceMatrix.setUsage(T.DynamicDrawUsage);
    scene.add(stars);
    const stamp = new T.Object3D();
    function sparkle(
        x: number,
        y: number,
        z: number,
        r: number,
        turn: number,
        roll: number,
    ) {
        stamp.position.set(x, y, z);
        stamp.scale.setScalar(r);
        stamp.rotation.set(0.08, turn, roll, 'XYZ');
        stamp.updateMatrix();
        stars.setMatrixAt(stars.count++, stamp.matrix);
    }

    const petals = new T.InstancedMesh(
        petal(),
        new T.MeshLambertMaterial({ side: T.DoubleSide }),
        160,
    );
    petals.frustumCulled = false;
    const pigment = new T.Color();
    scene.add(petals);
    function leaf(
        x: number,
        y: number,
        z: number,
        r: number,
        a: number,
        angle: number,
        color: string,
    ) {
        stamp.position.set(x, y, z);
        stamp.scale.setScalar(r);
        stamp.rotation.set(angle, 0, a, 'ZXY');
        stamp.updateMatrix();
        petals.setColorAt(petals.count, pigment.set(color));
        petals.setMatrixAt(petals.count++, stamp.matrix);
    }
    function flower(x: number, y: number, r: number, t: number, open: number) {
        for (let i = 0; i < 6; i++)
            leaf(
                x,
                y,
                250,
                r,
                (i * Math.PI) / 3 + t * 0.25,
                1.08 - open,
                i % 2 ? '#ff8baf' : '#ff6794',
            );
        sparkle(x, y, 250 + r, r * 0.4, t * 0.08, 0);
    }
    // The paper butterfly follows the last arrival, then drifts back above the cast.
    function butterfly(t: number, elapsed: number, enter: boolean) {
        const follow = enter ? Math.max(0, 1 - elapsed / 2) ** 2 : 0;
        const x = T.MathUtils.lerp(
            width * (0.1 + 0.23 * Math.sin(0.53 * t)),
            burst.x,
            follow,
        );
        const y = T.MathUtils.lerp(
            height * (0.18 + 0.043 * Math.sin(t * 1.6)),
            burst.y + height * 0.31,
            follow,
        );
        const size = height * 0.033;
        const flap = 0.37 + 0.72 * Math.sin(t * 10);
        const bank = 0.24 * Math.cos(t * 1.6);
        for (const sign of [-1, 1]) {
            leaf(x, y, 350, size, sign * 1.02 + bank, flap, '#ffb541');
            leaf(x, y, 349, size * 0.68, sign * 2.02 + bank, flap, '#fa7798');
        }
        sparkle(x, y, 350 + size * 0.3, size * 0.29, 0.1, bank);
    }
    const plane = new T.PlaneGeometry();
    const paper = document.createElement('canvas');
    paper.width = paper.height = 128;
    const ctx = paper.getContext('2d')!;
    const fade = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    fade.addColorStop(0, '#2c103add');
    fade.addColorStop(0.64, '#3e15497a');
    fade.addColorStop(1, '#35133800');
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, 128, 128);
    const shadow = new T.MeshBasicMaterial({
        map: new T.CanvasTexture(paper),
        transparent: true,
        depthWrite: false,
    });

    const stage = turntable(grain, shadow);
    type Place = {
        tint: string;
        el: HTMLElement;
        scale: number;
        body: T.Mesh;
        shade: T.Mesh;
        x: number;
        y: number;
        r: number;
        h: number;
        delay: number;
        rank: number;
    };
    let places: Place[] = [],
        width = 0,
        height = 0,
        mode: Mode = 'forest';
    let burst = { x: 0, y: 0 };
    let departing: Place[] = [];
    function release(items: Place[]) {
        for (const { body, shade, el } of items) {
            body.removeFromParent();
            shade.removeFromParent();
            body.geometry.dispose();
            el.style.removeProperty('--lift');
            el.style.removeProperty('--show');
        }
    }
    function color(el: HTMLElement) {
        const rank = Number(el.dataset.rank);
        return rank
            ? ['#ffbc3d', '#81d6c6', '#ff96af'][rank - 1]
            : getComputedStyle(el).getPropertyValue('--plume').trim();
    }
    function layout(next: Mode, cue: Cue, force = false) {
        const root = canvas.closest('.display-screen')!;
        stage.layout(root, width, height);
        const podium = next === 'podium';
        const selector = podium
            ? '.tv-stage .podium-place[data-rank]'
            : '.player-character > .relative';
        const elements =
            next === 'quiet' || next === 'quiz'
                ? []
                : Array.from(root.querySelectorAll<HTMLElement>(selector));
        const old = places;
        if (
            !force &&
            mode === next &&
            old.length === elements.length &&
            old.every(
                (p, i) =>
                    p.el === elements[i] &&
                    p.rank === Number(p.el.dataset.rank || 0) &&
                    p.tint === color(p.el),
            )
        )
            return;
        const changed =
            cue === 'leave'
                ? old.find((p) => !elements.includes(p.el))
                : undefined;
        if (mode !== next && places.length) {
            release(departing);
            departing = places;
        } else release(places);
        places = [];
        mode = next;
        for (const el of elements) {
            const step = podium
                ? el.querySelector<HTMLElement>('.podium-step')!
                : el;
            const box = step.getBoundingClientRect();
            if (
                !box.width ||
                !getComputedStyle(step).getPropertyValue('--stage')
            )
                continue;
            const rank = Number(el.dataset.rank || 0);
            const tint = color(el);
            const r = podium
                ? box.width * 0.485
                : Math.min(box.width, box.height) * 0.427;
            const h = podium ? box.height : r * 0.23;
            const x = box.left + box.width / 2 - width / 2;
            const y = height / 2 - (podium ? box.top : box.bottom - r * 0.15);
            const body = new T.Mesh(plinth(tint || '#c5a1ff', podium), card);
            const shade = new T.Mesh(plane, shadow);
            const scale = stage.mount(body, shade, x, y - h, r, height);
            places.push({
                tint,
                scale,
                el,
                body,
                shade,
                x,
                y,
                r,
                h,
                rank,
                delay:
                    parseFloat(el.style.getPropertyValue('--arrival')) / 1000 ||
                    0,
            });
        }
        const newcomers = places.filter((p) => !old.some((o) => o.el === p.el));
        if (
            cue === 'enter' &&
            !matchMedia('(prefers-reduced-motion: reduce)').matches
        ) {
            for (const { el } of newcomers)
                el.animate(
                    [
                        {
                            translate: '0 -65%',
                            opacity: 0,
                            scale: '.6',
                            rotate: '-12deg',
                        },
                        {
                            translate: '0 0',
                            opacity: 1,
                            scale: '1.06 .91',
                            offset: 0.65,
                        },
                        { translate: '0 -6%', scale: '.97 1.04', offset: 0.82 },
                        { translate: '0 0', scale: '1', rotate: '0deg' },
                    ],
                    { duration: 680, easing: 'ease-out' },
                );
        }
        const target = changed ?? newcomers[0];
        if (target) burst = { x: target.x, y: target.y };
    }
    const backdrop = canvas.parentElement!;
    const split = matchMedia(
        '(min-width:1200px) and (min-height:670px) and (min-aspect-ratio:3/2)',
    );
    function draw(
        cue: Cue,
        t: number,
        elapsed: number,
        low: boolean,
        set: string | undefined,
        reveal: boolean,
        seconds: number,
        track: number,
        focus: number,
        stroke?: Stroke,
    ) {
        if (cue === 'podium' && t) elapsed -= turnSeconds;
        stars.count = 0;
        petals.count = 0;
        const podium = mode === 'podium';
        const finale =
            podium || mode === 'encore' || cue === 'perfect' || cue === 'ready';

        const pulse =
            t === 0 ? 1 : Math.sin(Math.PI * Math.min(1, elapsed / 2));
        if (!low && mode !== 'quiet') {
            for (const sign of [-1, 1]) {
                const x = sign * width * 0.503;
                const y = height * -0.535;
                const size = height * (podium ? 0.105 : 0.084);
                const breeze = Math.sin(t + sign) * 0.06;
                for (let i = 0; i < 6; i++) {
                    leaf(
                        x,
                        y,
                        150 + i,
                        size * (1.65 - i * 0.1),
                        sign * (0.09 + i * 0.28 + breeze),
                        0.16 + i * 0.06,
                        ['#529f89', '#a3cc74', '#54b99f'][i % 3],
                    );
                }
                const open =
                    cue === 'miss'
                        ? 0.82 - pulse
                        : cue === 'perfect'
                          ? 0.82 + pulse * 0.54
                          : 0.82;
                flower(
                    x - sign * size * 0.48,
                    y + size * 0.7,
                    size * 0.53,
                    t * 0.5,
                    open,
                );
                flower(
                    x - sign * size * 0.92,
                    y + size * 0.28,
                    size * 0.3,
                    t * 0.62,
                    open,
                );
            }
        }
        for (const { el, body, scale, rank, x, y, r, h, delay } of places) {
            const progress =
                cue === 'podium'
                    ? T.MathUtils.clamp((elapsed - delay) / 0.76, 0, 1)
                    : 1;
            const lift = (1 - progress) ** 3 * h * 0.86;
            const heading =
                Math.sin(t * 0.6 + x) * 0.06 + (1 - progress) * 0.84;
            body.rotation.y = heading;
            body.scale.y = (h - lift) * scale * 1.03;
            if (rank) {
                el.style.setProperty('--lift', lift + 'px');
                el.style.setProperty(
                    '--show',
                    String(T.MathUtils.clamp((progress - 0.25) * 3, 0, 1)),
                );
                const badge = y - lift - height * 0.079;
                sparkle(x, badge, r * 1.6, height * 0.064 * progress, 0, 0);
                for (const sign of [-1, 1]) {
                    for (let i = 0; i < 3; i++) {
                        leaf(
                            x + sign * r * (0.28 + i * 0.115),
                            badge - r * (0.13 - i * 0.07),
                            r * 1.45,
                            r * 0.23 * progress,
                            sign * (1.5 - i * 0.45),
                            0.1,
                            rank === 1 ? '#b85c35' : '#853d65',
                        );
                    }
                }
                for (const side of [-1, 1]) {
                    sparkle(
                        x + side * r * 0.68,
                        badge + r * 0.12,
                        r * 1.5,
                        r * 0.073 * progress,
                        0.5 * side,
                        side * 0.18,
                    );
                }
            }
        }
        if (!low && mode !== 'quiet') {
            if (places.length && !podium)
                butterfly(t, elapsed, cue === 'enter');
            const n = finale ? 48 : 18;
            for (let i = 0; i < n; i++) {
                const k = (i * 0.61803399) % 1;
                const f = (i * 0.27317 + t * (0.04 + (i % 4) * 0.009)) % 1;
                const x = (k - 0.5) * width + Math.sin(t + i) * height * 0.025;
                const y = (finale ? f - 0.5 : 0.48 - f * 0.64) * height;
                const r = height * (0.004 + (i % 5) * 0.002);
                if (finale && i % 2)
                    leaf(
                        x,
                        y,
                        -600,
                        r * 2,
                        t * 2 + i,
                        t * 3 + i,
                        ['#ff8db9', '#94ffde', '#ffeb87'][i % 3],
                    );
                else sparkle(x, y, -600, r, t * 1.6 + i, t * 0.7 + i);
            }
            if (cue === 'enter' || cue === 'leave') {
                for (let i = 0; i < 16; i++) {
                    const f = T.MathUtils.clamp(
                        elapsed * 0.8 - i * 0.016,
                        0,
                        1,
                    );
                    const a = i * 2.4;
                    const d = Math.sin(f * Math.PI) * height * 0.19;
                    sparkle(
                        burst.x + Math.sin(a) * d,
                        burst.y + Math.cos(a) * d * 0.62 + height * f * 0.38,
                        500,
                        height * 0.018 * Math.sin(Math.PI * f),
                        t * 3 + i,
                        a + f * 3,
                    );
                }
            }
        }
        petals.instanceMatrix.needsUpdate = true;
        if (petals.instanceColor) petals.instanceColor.needsUpdate = true;
        stars.instanceMatrix.needsUpdate = true;
        const play = mode === 'quiz' || mode === 'quiet';
        const arrival = cue === 'enter' && t ? pulse : 0;
        const sweep =
            cue === 'podium' && t
                ? Math.sin(Math.PI * T.MathUtils.clamp(elapsed / 2, 0, 1))
                : 0;
        const suspense =
            (set === 'quiz' || set === 'blind_test') &&
            !reveal &&
            t &&
            seconds <= 5
                ? (6 - seconds) / 6
                : 0;
        const winner = places.find((p) => p.rank === 1);
        const u = stage.draw(
            renderer,
            width / height,
            t,
            play && split.matches,
            !play && !podium,
            burst.x / width,
            arrival * 0.51 + suspense * 0.75 + sweep * 0.44,
            sweep * 0.55,
            {
                set:
                    width >= 1000 && height >= 600 && width / height >= 1.5
                        ? set
                        : undefined,
                seconds,
                track,
                focus,
                stroke,
                reveal,
            },
            winner ? winner.x / height : undefined,
            elapsed,
            cue === 'podium',
        );
        const turning = u < 1;
        if (!turning && departing.length) {
            release(departing);
            departing = [];
        }
        if (turning !== backdrop.hasAttribute('data-turning'))
            backdrop.toggleAttribute('data-turning', turning);
        if (turning) return true;
        renderer.autoClear = false;
        renderer.clearDepth();
        renderer.render(scene, camera);
        renderer.autoClear = true;
        return turning;
    }
    return {
        draw,
        change: stage.change,
        layout,
        resize(w: number, h: number, low: boolean) {
            width = w;
            height = h;
            const scale = Math.min(
                1,
                (low ? 800 : 1440) / w,
                (low ? 450 : 810) / h,
            );
            renderer.setSize(
                Math.round(w * scale),
                Math.round(h * scale),
                false,
            );
            Object.assign(camera, {
                left: -w / 2,
                right: w / 2,
                top: h / 2,
                bottom: -h / 2,
            });
            camera.updateProjectionMatrix();
        },
        dispose() {
            release(places);
            release(departing);
            stage.dispose();
            petals.dispose();
            petals.geometry.dispose();
            petals.material.dispose();
            stars.dispose();
            fold.dispose();
            plane.dispose();
            shadow.map?.dispose();
            shadow.dispose();
            gilded.dispose();
            grain.dispose();
            card.dispose();
            renderer.dispose();
        },
    };
}
