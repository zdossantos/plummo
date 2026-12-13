import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { Stroke } from '@/types/rooms';
import * as T from 'three';

const brass = '#ffca58',
    cream = '#fff0ad',
    wood = '#954357',
    ink = '#301938',
    cherry = '#e34862',
    mint = '#51d7c3';
const half = Math.PI / 2;

// One draw per shape, including all the lamps, rows of seats and desk trims.
function workshop(parent: T.Object3D, grain: T.Texture) {
    const stamp = new T.Object3D(),
        color = new T.Color();
    const card = new T.MeshPhongMaterial({
        map: grain,
        specular: '#684339',
        shininess: 21,
    });
    const pivot = new T.Object3D();
    const glow = new T.MeshBasicMaterial();
    const batches: T.InstancedMesh[] = [];
    function batch(
        geometry: T.BufferGeometry,
        capacity: number,
        mat: T.Material = card,
    ) {
        const mesh = new T.InstancedMesh(geometry, mat, capacity);
        mesh.frustumCulled = false;
        mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
        batches.push(mesh);
        parent.add(mesh);
        return (
            x: number,
            y: number,
            z: number,
            w: number,
            h: number,
            d: number,
            tint: string,
            rx = 0,
            ry = 0,
            rz = 0,
        ) => {
            if (mesh.count >= capacity)
                throw new RangeError('Studio geometry capacity');
            stamp.position.set(x, y, z);
            stamp.scale.set(w, h, d);
            stamp.rotation.set(rx, ry, rz, 'ZYX');
            stamp.updateMatrix();
            stamp.matrix.premultiply(pivot.matrix);
            mesh.setMatrixAt(mesh.count, stamp.matrix);
            mesh.setColorAt(mesh.count++, color.set(tint));
        };
    }
    const box = batch(new T.BoxGeometry(), 384);
    const drum = batch(new T.CylinderGeometry(0.5, 0.5, 1, 24), 128);
    const bulb = batch(new T.SphereGeometry(0.5, 10, 7), 256, glow);
    const beamShape = new T.CylinderGeometry(0.015, 0.5, 1, 24, 1, true);
    const colors = [];
    for (let i = 0; i < beamShape.attributes.position.count; i++) {
        const k = beamShape.attributes.position.getY(i) + 0.5;
        colors.push(k, k, k);
    }
    beamShape.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    const mist = new T.MeshBasicMaterial({
        transparent: true,
        opacity: 0.185,
        vertexColors: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
    });
    const beam = batch(beamShape, 12, mist);
    return {
        box,
        drum,
        bulb,
        beam,
        batch,
        pivot,
        begin() {
            for (const mesh of batches) mesh.count = 0;
        },
        end() {
            for (const mesh of batches) {
                if (!mesh.count) continue;
                mesh.instanceMatrix.clearUpdateRanges();
                mesh.instanceMatrix.addUpdateRange(0, mesh.count * 16);
                mesh.instanceMatrix.needsUpdate = true;
                if (mesh.instanceColor) {
                    mesh.instanceColor.clearUpdateRanges();
                    mesh.instanceColor.addUpdateRange(0, mesh.count * 3);
                    mesh.instanceColor.needsUpdate = true;
                }
            }
        },
        dispose() {
            for (const mesh of batches) {
                mesh.geometry.dispose();
                mesh.dispose();
            }
            card.dispose();
            glow.dispose();
            mist.dispose();
        },
    };
}

function printCard(
    w: number,
    h: number,
    paint: (c: CanvasRenderingContext2D) => void,
) {
    const sheet = document.createElement('canvas');
    sheet.width = w;
    sheet.height = h;
    paint(sheet.getContext('2d')!);
    const map = new T.CanvasTexture(sheet);
    map.colorSpace = T.SRGBColorSpace;
    return new T.MeshBasicMaterial({ map, alphaTest: 0.35 });
}

export function auditorium(world: T.Scene, grain: T.Texture) {
    const rig = new T.Group();
    world.add(rig);
    const key = new T.DirectionalLight('#fff1cf', 2.2);
    key.position.set(-4, 7, 3);
    world.add(key, new T.HemisphereLight('#ffeace', '#ba6993', 1.55));
    const shop = workshop(rig, grain);
    const { box, drum, bulb, beam } = shop;
    const puff = new T.SphereGeometry(0.5, 16, 10);
    const pos = puff.attributes.position;
    for (let i = 0; i < pos.count; i++) {
        const a = Math.atan2(pos.getY(i), pos.getX(i));
        const r = 1 + 0.07 * Math.sin(a * 9);
        pos.setXY(i, pos.getX(i) * r, pos.getY(i) * r);
    }
    puff.computeVertexNormals();
    const fan = shop.batch(puff, 132);
    const detail = shop.batch(new T.SphereGeometry(0.5, 6, 4), 1200);
    const cushion = shop.batch(new RoundedBoxGeometry(1, 1, 1, 1, 0.2), 144);
    const sign = printCard(768, 220, (c) => {
        c.font = '900 184px Fredoka, sans-serif';
        c.textAlign = 'center';
        c.lineJoin = 'round';
        c.lineWidth = 18;
        c.strokeStyle = ink;
        c.strokeText('Plummo', 384, 166, 720);
        c.fillStyle = cream;
        c.fillText('Plummo', 384, 157, 720);
    });
    const logo = shop.batch(new T.PlaneGeometry(), 1, sign);
    return {
        draw(t: number, swing: number) {
            rig.visible = swing > 0.045;
            if (!rig.visible) return;
            shop.begin();
            drum(0, -0.55, 0, 13, 0.12, 13, ink);
            for (let j = 0; j < 3; j++) {
                const radius = 2.62 + j * 0.44;
                drum(
                    0,
                    -0.47 + j * 0.02,
                    0,
                    radius * 2,
                    0.035,
                    radius * 2,
                    j === 1 ? wood : brass,
                );
                drum(
                    0,
                    -0.45 + j * 0.02,
                    0,
                    radius * 2 - 0.08,
                    0.035,
                    radius * 2 - 0.08,
                    ink,
                );
            }
            for (const s of [-1, 1]) {
                for (let row = 0; row < 3; row++) {
                    const r = 2.85 + row * 0.43;
                    for (let i = 0; i < 22; i++) {
                        const a = 0.62 + i * 0.102,
                            x = s * Math.sin(a) * r,
                            z = -Math.cos(a) * r,
                            y = -0.16 + row * 0.25;
                        box(x, y - 0.19, z, 0.405, 0.41, 0.42, wood, 0, -s * a);
                        box(
                            x,
                            y - 0.032,
                            z,
                            0.406,
                            0.042,
                            0.43,
                            brass,
                            0,
                            -s * a,
                        );
                        cushion(
                            x,
                            y,
                            z,
                            0.4,
                            0.063,
                            0.406,
                            row % 2 ? '#76376f' : '#a44268',
                            0,
                            -s * a,
                        );
                        const wave =
                            Math.max(
                                0,
                                Math.sin(t * 7 - i * 0.49 - row * 0.65),
                            ) ** 2;
                        const tint = [cream, '#ffb5ce', '#92ebe0', '#cfbaff'][
                            (i + row * 3) % 4
                        ];
                        const { pivot } = shop;
                        pivot.position.set(x, y + 0.175 + wave * 0.127, z);
                        pivot.rotation.set(
                            -0.54,
                            -s * 0.48,
                            0.12 * Math.sin(i + t * 5),
                            'YXZ',
                        );
                        pivot.updateMatrix();
                        fan(0, 0, 0, 0.277, 0.26, 0.216, tint);
                        detail(
                            0,
                            0.139,
                            0,
                            0.061,
                            0.104,
                            0.058,
                            i % 2 ? mint : cherry,
                            0,
                            0,
                            -0.52,
                        );
                        detail(
                            -0.035,
                            0.135,
                            0,
                            0.048,
                            0.081,
                            0.044,
                            brass,
                            0,
                            0,
                            0.57,
                        );
                        detail(0, -0.024, 0.107, 0.046, 0.036, 0.033, wood);
                        for (const k of [-1, 1]) {
                            detail(
                                k * 0.05,
                                0.018,
                                0.099,
                                0.031,
                                0.047,
                                0.025,
                                ink,
                            );
                            detail(
                                k * 0.078,
                                -0.012,
                                0.088,
                                0.039,
                                0.021,
                                0.012,
                                cherry,
                            );
                            detail(
                                k * 0.137,
                                wave * 0.09 - 0.04,
                                0,
                                0.064,
                                0.12,
                                0.065,
                                tint,
                                0,
                                0,
                                k * (1.01 + wave),
                            );
                        }
                        pivot.matrix.identity();
                    }
                }
                // Tripod cameras ride the rim of the turntable.
                const x = s * 2.35,
                    z = 1.28 + 0.3 * Math.sin(t);
                const { pivot } = shop;
                pivot.position.set(x, 0.4, z);
                pivot.rotation.set(0, s * (0.93 + 0.18 * Math.sin(t)), 0);
                pivot.updateMatrix();
                for (let i = 0; i < 3; i++) {
                    const a = (i * Math.PI * 2) / 3;
                    drum(
                        0.102 * Math.sin(a),
                        -0.44,
                        0.102 * Math.cos(a),
                        0.041,
                        0.78,
                        0.041,
                        brass,
                        -0.27,
                        a,
                    );
                    drum(
                        0.204 * Math.sin(a),
                        -0.82,
                        0.204 * Math.cos(a),
                        0.094,
                        0.056,
                        0.094,
                        ink,
                    );
                }
                drum(0, -0.161, 0, 0.24, 0.069, 0.24, wood);
                cushion(0, 0, 0, 0.41, 0.32, 0.46, ink);
                cushion(0, 0, 0, 0.42, 0.055, 0.464, cherry);
                cushion(0, 0, 0.229, 0.288, 0.205, 0.027, brass);
                cushion(0, 0, 0.248, 0.245, 0.168, 0.025, '#558196');
                drum(0, 0, -0.28, 0.238, 0.204, 0.238, wood, half);
                drum(0, 0, -0.36, 0.265, 0.041, 0.265, brass, half);
                drum(0, 0, -0.39, 0.224, 0.038, 0.224, ink, half);
                bulb(0, 0.17, 0, 0.084, 0.084, 0.084, '#ff3344');
                pivot.matrix.identity();
                for (const a of [-1, 1])
                    box(
                        s * 2.68 + a * 0.08,
                        0.84,
                        -1.62,
                        0.038,
                        2.52,
                        0.04,
                        brass,
                    );
                for (let i = 0; i < 11; i++)
                    box(
                        s * 2.68,
                        -0.28 + i * 0.218,
                        -1.62,
                        0.026,
                        0.28,
                        0.035,
                        wood,
                        0,
                        0,
                        i % 2 ? 0.63 : -0.63,
                    );
            }
            for (const y of [2.01, 2.17])
                box(0, y, -1.62, 5.75, 0.044, 0.05, brass);
            for (let i = -13; i <= 13; i++)
                box(
                    i * 0.2,
                    2.09,
                    -1.62,
                    0.027,
                    0.26,
                    0.035,
                    wood,
                    0,
                    0,
                    i % 2 ? 0.89 : -0.89,
                );
            for (const s of [-1, 1])
                for (let i = 0; i < 3; i++) {
                    const x = s * (1.38 + i * 0.52),
                        a = -s * (0.45 + 0.32 * Math.sin(t * 2 + i));
                    drum(x, 1.87, -1.61, 0.3, 0.34, 0.3, ink, 0.0, 0, a);
                    bulb(
                        x + 0.14 * Math.sin(a),
                        1.72,
                        -1.57,
                        0.26,
                        0.12,
                        0.26,
                        cream,
                    );
                    beam(
                        x + 1.53 * Math.sin(a),
                        1.8 - 1.53 * Math.cos(a),
                        -0.91,
                        1.32,
                        3.35,
                        1.32,
                        i % 2 ? '#ff8bdf' : '#ffe38b',
                        -0.46,
                        0,
                        a,
                    );
                }
            cushion(0, 2.12, -1.5, 2.63, 0.88, 0.18, brass, -0.6);
            cushion(0, 2.14, -1.45, 2.55, 0.8, 0.2, wood, -0.6);
            logo(0, 2.23, -1.29, 2.32, 0.68, 1, '#ffffff', -0.6);
            for (let i = -9; i <= 9; i++)
                for (const s of [-1, 1])
                    bulb(
                        i * 0.13,
                        2.22 + s * 0.31,
                        -1.34 - s * 0.21,
                        0.062,
                        0.062,
                        0.062,
                        (i + Math.floor(t * 6)) % 3 ? cream : cherry,
                    );
            shop.end();
        },
        dispose() {
            shop.dispose();
            sign.map?.dispose();
            sign.dispose();
        },
    };
}

// The camera rail keeps the score panels registered to their accessible DOM
// labels. Depth is measured from the front face, so the backs recede in perspective.
export function footlights(camera: T.PerspectiveCamera, grain: T.Texture) {
    const front = new T.Group();
    camera.add(front);
    const shop = workshop(front, grain);
    const { box, bulb, drum, beam, pivot } = shop;
    const enamel = shop.batch(new RoundedBoxGeometry(1, 1, 1, 2, 0.18), 80);
    const jewel = shop.batch(new T.SphereGeometry(0.5, 16, 10), 48);
    let screenHeight = 1;
    let desks: {
        x: number;
        y: number;
        w: number;
        color: string;
        el: HTMLElement;
    }[] = [];
    let entrance = 0,
        previous: string | undefined;
    function layout(root: Element, width: number, height: number) {
        screenHeight = height;
        desks = [];
        for (const el of root.querySelectorAll<HTMLElement>('[data-desk]')) {
            if (!getComputedStyle(el).getPropertyValue('--desk')) continue;
            el.style.removeProperty('--rail');
            const b = el.getBoundingClientRect();
            desks.push({
                el,
                x: (b.left + b.width / 2 - width / 2) / height,
                y: (height / 2 - b.bottom) / height,
                w: b.width / height,
                color:
                    getComputedStyle(el).getPropertyValue('--plume').trim() ||
                    mint,
            });
        }
    }
    function draw(
        t: number,
        set: string | undefined,
        reveal: boolean,
        seconds: number,
        focus: number,
        winner: number | undefined,
        elapsed: number,
        celebrating: boolean,
    ) {
        const side = camera.aspect / 2;
        const height = screenHeight;
        const scale = 2 * 1.94 * Math.tan((camera.fov * Math.PI) / 360);
        front.position.set(camera.view!.offsetX * scale, 0, -1.94);
        const isQuiz = set === 'quiz',
            music = set === 'blind_test';
        if (previous !== set) {
            previous = set;
            entrance = t;
        }
        const open = t ? T.MathUtils.smoothstep(t - entrance, 0, 0.68) : 1;
        front.scale.setScalar(scale);
        shop.begin();
        const urgent = (isQuiz || music) && seconds <= 5 && !reveal;
        const light =
            urgent && Math.cos(t * 6) > 0
                ? '#ff4924'
                : urgent
                  ? brass
                  : reveal
                    ? mint
                    : cream;

        for (const s of [-1, 1]) {
            const pan = s * (0.38 + 0.23 * Math.sin(t * 1.35 + s)),
                x = s * side * 0.84;
            const length = 0.61;
            beam(
                x - length * Math.sin(pan),
                0.52 - length * Math.cos(pan),
                -0.52,
                0.46,
                length * 2,
                0.4,
                light,
                0,
                0,
                -pan,
            );
            if (celebrating || reveal || urgent) {
                const angle = -s * 0.62;
                beam(s * 0.37, 0.51, 0.06, 0.35, 1.3, 0.32, light, 0, 0, angle);
            }
        }
        if (desks.length && set === 'duel')
            for (const v of [-0.424, -0.462])
                box(0, v, -0.08, side * 2, 0.008, 0.01, brass);
        for (const { x: home, y, w, color, el } of desks) {
            const slide =
                set === 'duel' ? Math.sign(home) * 0.16 * (1 - open) : 0;
            if (slide) el.style.setProperty('--rail', slide * height + 'px');
            else if (el.style.getPropertyValue('--rail'))
                el.style.removeProperty('--rail');
            const x = home + slide;
            const answer = el.dataset.flap;
            const lit = answer !== undefined || el.dataset.rival !== undefined;
            const correct = answer && answer.charCodeAt(0) - 65 === focus;
            const signal =
                correct || el.dataset.rival
                    ? mint
                    : answer
                      ? cherry
                      : urgent
                        ? light
                        : cream;
            pivot.position.set(x, y + 0.044, 0);
            pivot.rotation.set(0.086, -x * 0.15, 0);
            pivot.updateMatrix();
            enamel(0, -0.039, -0.042, w * 0.97, 0.019, 0.093, wood);
            enamel(0, 0, -0.038, w * 0.94, 0.078, 0.071, color);
            enamel(0, 0, -0.003, w * 0.8, 0.071, 0.011, brass);
            enamel(0, 0, 0.001, w * 0.773, 0.063, 0.008, ink);
            for (const k of [-1, 1]) {
                const post = k * w * 0.43;
                drum(post, 0, -0.004, 0.017, 0.068, 0.017, brass);
                for (let i = -1; i <= 1; i++)
                    bulb(post, i * 0.018, 0.006, 0.008, 0.008, 0.008, signal);
                enamel(0, k * 0.036, -0.032, w, 0.009, 0.082, brass);
            }
            enamel(0, 0.045, -0.033, w * 0.97, 0.011, 0.081, color);
            const bx = -w * 0.349;
            drum(bx, 0.052, -0.023, 0.046, 0.011, 0.046, ink);
            drum(bx, 0.058, -0.023, 0.043, 0.006, 0.043, brass);
            jewel(
                bx,
                lit ? 0.059 : 0.065,
                -0.023,
                0.036,
                0.021,
                0.036,
                lit ? signal : cherry,
            );
            drum(w * 0.345, 0.056, -0.022, 0.029, 0.01, 0.029, wood);
            bulb(w * 0.345, 0.066, -0.022, 0.023, 0.021, 0.023, signal);
            pivot.matrix.identity();
        }
        if (winner !== undefined) {
            const fall =
                celebrating && t
                    ? 1 - T.MathUtils.smoothstep(elapsed, 0.77, 1.37)
                    : 0;
            const cy = 0.222 + fall * 0.45;
            drum(winner, cy, 0, 0.102, 0.017, 0.095, brass, 0.19);
            drum(winner, cy - 0.005, 0, 0.106, 0.006, 0.098, cream, 0.19);
            for (let i = 0; i < 10; i++) {
                const a = (i * Math.PI) / 5 + fall * 2;
                const h = i % 2 ? 0.028 : 0.045;
                const x = winner + Math.sin(a) * 0.043,
                    z = Math.cos(a) * 0.041;
                enamel(
                    x,
                    cy + h / 2 - z * 0.18,
                    z,
                    0.024,
                    h,
                    0.011,
                    brass,
                    0.21,
                    a,
                    -0.12 * Math.sin(a),
                );
                jewel(x, cy + h - z * 0.18, z, 0.014, 0.014, 0.014, cream);
            }
            jewel(winner, cy, 0.052, 0.017, 0.02, 0.013, cherry);
        }
        shop.end();
    }
    return { front, layout, draw, dispose: shop.dispose };
}

export type InstrumentState = {
    set?: string;
    seconds: number;
    track: number;
    focus: number;
    stroke?: Stroke;
    reveal: boolean;
};

// Coordinates relative to the foot of each machine, in units of screen height.
// All parts, including knobs and needles, share the hinge on the rotating deck.
export function instruments(
    parent: T.Object3D,
    grain: T.Texture,
    shadow: T.Material,
) {
    const rack = new T.Group();
    parent.add(rack);
    const shop = workshop(rack, grain);
    const { drum, box, bulb, pivot } = shop;
    const enamel = shop.batch(new RoundedBoxGeometry(1, 1, 1, 2, 0.18), 48);
    const pearl = shop.batch(new T.SphereGeometry(0.5, 16, 10), 80);
    const ring = shop.batch(new T.TorusGeometry(0.46, 0.04, 7, 40), 24);
    const cone = shop.batch(new T.CylinderGeometry(0.2, 0.49, 1, 32), 20);
    const shade = shop.batch(new T.PlaneGeometry(), 2, shadow);
    const teal = '#43cabb',
        coral = '#ff746f',
        plum = '#552950';
    let previous: string | undefined,
        start = 0,
        last = 0,
        change = 0,
        needle = 0;
    let selected = -1,
        wasRevealed = false,
        brushTilt = 0;
    function hide() {
        rack.visible = false;
        previous = undefined;
    }
    function draw(
        state: InstrumentState,
        aspect: number,
        t: number,
        zoom: number,
    ) {
        const { set, focus, seconds, track, stroke, reveal } = state;
        rack.visible =
            set === 'quiz' ||
            set === 'blind_test' ||
            set === 'drawing' ||
            set === 'tribunal';
        if (!rack.visible) return hide();
        const entering = previous !== set;
        if (entering) {
            previous = set;
            start = t;
        }
        if (entering || focus !== selected || reveal !== wasRevealed) {
            selected = focus;
            wasRevealed = reveal;
            change = t;
        }
        const settle = t ? T.MathUtils.smoothstep(t - start, 0, 0.76) : 1;
        const click = t ? T.MathUtils.smoothstep(t - change, 0, 0.39) : 1;
        const target = Number.isFinite(seconds) ? seconds / 60 : 0;
        needle =
            !t || entering || !Number.isFinite(seconds)
                ? target
                : T.MathUtils.lerp(
                      needle,
                      target,
                      1 - Math.exp(-9 * (t - last)),
                  );
        const tip = stroke?.points.at(-1);
        const tilt = tip ? (0.5 - tip[0]) * 0.42 : 0;
        brushTilt =
            !t || entering
                ? tilt
                : T.MathUtils.lerp(
                      brushTilt,
                      tilt,
                      1 - Math.exp(-13 * (t - last)),
                  );
        last = t;
        const scale = 1.24 * (1 - zoom * 0.095);
        rack.scale.setScalar(scale);
        rack.position.z = 1.78;
        shop.begin();
        for (const s of [-1, 1]) {
            const tint = s < 0 ? teal : coral;
            const x = s * Math.min(aspect * 0.428, 0.93);
            const size = Math.min(0.83, aspect * 0.47);
            pivot.scale.set(size, 0.91, size);
            const picked = focus === (s < 0 ? 0 : 1);
            pivot.matrix.identity();
            shade(x + 0.026, 0.002, -0.024, 0.34, 0.274, 1, '#ffffff', -half);
            pivot.position.set(x, 0.005, 0);
            pivot.rotation.set(
                -0.74 * (1 - settle),
                -s *
                    (0.22 +
                        (1 - settle) * 1.12 +
                        (picked && set === 'tribunal' ? click * 0.22 : 0)),
                0,
                'YXZ',
            );
            pivot.updateMatrix();
            // Turned brass feet, stepped shadow and lacquered rim.
            for (const [y, d, h, c] of [
                [0, 0.195, 0.006, '#63334d'],
                [0.012, 0.174, 0.022, wood],
                [0.026, 0.167, 0.012, brass],
                [0.036, 0.149, 0.012, cream],
                [0.048, 0.135, 0.018, plum],
            ] as const)
                drum(0, y, 0, d, h, d, c);
            if (set === 'quiz' || set === 'blind_test') {
                const quiz = set === 'quiz';
                const beat =
                    t && !reveal
                        ? Math.sin((track || t) * 2 * Math.PI) ** 8
                        : 0;
                const urgent = seconds <= 5 && !reveal;
                enamel(0, 0.252, -0.014, 0.152, 0.42, 0.135, wood);
                enamel(0, 0.26, -0.009, 0.148, 0.411, 0.14, tint);
                for (const y of [0.068, 0.44]) {
                    enamel(0, y, -0.008, 0.157, 0.024, 0.151, brass);
                    enamel(0, y + 0.009, -0.008, 0.154, 0.007, 0.149, cream);
                }
                for (const k of [-1, 1]) {
                    for (let i = 0; i < 6; i++)
                        box(
                            k * 0.074,
                            0.15 + i * 0.038,
                            -0.01,
                            0.009,
                            0.014,
                            0.084,
                            wood,
                        );
                    drum(k * 0.064, 0.25, 0.052, 0.009, 0.35, 0.009, brass);
                }
                enamel(0, 0.25, 0.054, 0.127, 0.36, 0.039, plum);
                if (quiz) {
                    // Bell alarm and a recessed clock with a moving second hand.
                    for (const k of [-1, 1]) {
                        drum(
                            k * 0.049,
                            0.5,
                            0,
                            0.013,
                            0.079,
                            0.013,
                            wood,
                            0,
                            0,
                            -k * 0.54,
                        );
                        pearl(
                            k * 0.058,
                            0.515,
                            0,
                            0.088,
                            0.055,
                            0.082,
                            urgent ? cherry : brass,
                            0,
                            0,
                            -k * 0.54,
                        );
                        drum(
                            k * 0.05,
                            0.504,
                            0,
                            0.097,
                            0.009,
                            0.094,
                            cream,
                            0,
                            0,
                            -k * 0.54,
                        );
                    }
                    const strike = urgent && t ? Math.sin(t * 23) * 0.024 : 0;
                    box(
                        strike * 0.5,
                        0.502,
                        0,
                        0.008,
                        0.09,
                        0.01,
                        ink,
                        0,
                        0,
                        -strike * 12,
                    );
                    pearl(strike, 0.547, 0, 0.025, 0.025, 0.025, cherry);
                    drum(0, 0.408, 0.042, 0.172, 0.12, 0.172, wood, half);
                    drum(0, 0.408, 0.077, 0.168, 0.063, 0.168, brass, half);
                    drum(0, 0.408, 0.104, 0.148, 0.014, 0.148, cream, half);
                    ring(0, 0.408, 0.11, 0.168, 0.168, 0.22, brass);
                    for (let i = 0; i < 12; i++) {
                        const a = (i * Math.PI) / 6;
                        box(
                            Math.sin(a) * 0.06,
                            0.408 + Math.cos(a) * 0.06,
                            0.114,
                            0.006,
                            0.012,
                            0.005,
                            i % 3 ? plum : cherry,
                            0,
                            0,
                            -a,
                        );
                    }
                    const a = needle * Math.PI * 2;
                    enamel(
                        0.023 * Math.sin(a),
                        0.408 + 0.023 * Math.cos(a),
                        0.119,
                        0.012,
                        0.062,
                        0.009,
                        cherry,
                        0,
                        0,
                        -a,
                    );
                    pearl(0, 0.408, 0.126, 0.024, 0.024, 0.013, ink);
                    for (let i = 0; i < 4; i++) {
                        const y = 0.282 - i * 0.053;
                        const active = i === focus;
                        const z = 0.094 + (active ? 0.035 * click : 0);
                        enamel(
                            0,
                            y,
                            0.075,
                            0.114,
                            0.048,
                            0.041,
                            active ? cream : ink,
                        );
                        enamel(
                            0,
                            y,
                            z,
                            0.094,
                            0.038,
                            0.042,
                            ['#ffdb54', '#7ee5c7', '#ff95b7', '#b298ff'][i],
                        );
                        for (const k of [-1, 1])
                            bulb(
                                k * 0.032,
                                y,
                                z + 0.021,
                                0.008,
                                0.008,
                                0.007,
                                active ? cream : wood,
                            );
                        for (let j = 0; j <= i; j++)
                            box(
                                (j - i / 2) * 0.01,
                                y,
                                z + 0.021,
                                0.005,
                                0.016,
                                0.004,
                                plum,
                            );
                    }
                } else {
                    // A suspended cone moves along the speaker axis inside its surround.
                    for (const y of [0.164, 0.372]) {
                        drum(0, y, 0.07, 0.152, 0.043, 0.152, brass, half);
                        drum(0, y, 0.09, 0.14, 0.022, 0.14, ink, half);
                        ring(0, y, 0.105, 0.131, 0.131, 0.23, tint);
                        cone(
                            0,
                            y,
                            0.115 + beat * 0.012,
                            0.116,
                            0.036,
                            0.116,
                            '#79496e',
                            half,
                        );
                        ring(
                            0,
                            y,
                            0.122 + beat * 0.012,
                            0.066,
                            0.066,
                            0.12,
                            plum,
                        );
                        pearl(
                            0,
                            y,
                            0.132 + beat * 0.018,
                            0.055,
                            0.055,
                            0.043,
                            brass,
                        );
                    }
                    for (let j = -3; j <= 3; j++) {
                        const h =
                            0.012 +
                            0.042 *
                                (reveal
                                    ? 0.25
                                    : Math.cos(j + (track || t) * 6) ** 2);
                        enamel(
                            j * 0.015,
                            0.241 + h / 2,
                            0.087,
                            0.01,
                            h,
                            0.018,
                            j % 2 ? mint : cream,
                        );
                    }
                    // Turntable with grooves and a cue arm that lifts at the reveal.
                    drum(0, 0.472, 0, 0.174, 0.018, 0.174, brass);
                    drum(0, 0.486, 0, 0.188, 0.012, 0.188, ink);
                    for (const d of [0.115, 0.145, 0.171])
                        ring(0, 0.492, 0, d, d, 0.055, '#64426e', half);
                    drum(0, 0.494, 0, 0.072, 0.006, 0.072, cherry);
                    const a = t ? (track || t) * 3.49 : 0;
                    pearl(
                        Math.sin(a) * 0.024,
                        0.498,
                        Math.cos(a) * 0.024,
                        0.013,
                        0.006,
                        0.013,
                        cream,
                    );
                    drum(0, 0.504, 0, 0.012, 0.026, 0.012, brass);
                    drum(s * 0.069, 0.496, -0.054, 0.024, 0.084, 0.024, wood);
                    const lift = reveal ? click * 0.04 : 0;
                    box(
                        s * 0.056,
                        0.529 + lift / 2,
                        -0.008,
                        0.009,
                        0.012,
                        0.1,
                        cream,
                        -lift * 10,
                        -s * 0.29,
                    );
                    enamel(
                        s * 0.042,
                        0.516 + lift,
                        0.039,
                        0.019,
                        0.032,
                        0.025,
                        brass,
                    );
                }
            } else if (set === 'drawing') {
                const paint =
                    stroke?.color && /^#[0-9a-f]{6}$/i.test(stroke.color)
                        ? stroke.color
                        : coral;
                for (let i = -1; i <= 1; i++) {
                    const angle = -i * 0.25 + brushTilt * (i ? 0.38 : 1);
                    const h = 0.22 - i * i * 0.048;
                    const brush = (y: number) => -Math.sin(angle) * y;
                    drum(
                        brush(h / 2),
                        0.228 + h / 2,
                        i * 0.022,
                        0.019,
                        h,
                        0.019,
                        i ? brass : mint,
                        0,
                        0,
                        angle,
                    );
                    drum(
                        brush(h),
                        0.228 + h * Math.cos(angle),
                        i * 0.022,
                        0.034,
                        0.058,
                        0.034,
                        cream,
                        0,
                        0,
                        angle,
                    );
                    pearl(
                        brush(h + 0.049),
                        0.228 + (h + 0.049) * Math.cos(angle),
                        i * 0.022,
                        0.044,
                        0.081,
                        0.046,
                        i === 0 ? paint : i < 0 ? mint : cherry,
                        0,
                        0,
                        angle,
                    );
                }
                drum(0, 0.15, 0, 0.137, 0.2, 0.137, tint);
                drum(0, 0.079, 0, 0.144, 0.015, 0.144, brass);
                drum(0, 0.231, 0, 0.144, 0.049, 0.144, paint);
                drum(0, 0.254, 0, 0.156, 0.018, 0.156, brass);
                drum(0, 0.264, 0, 0.13, 0.004, 0.13, paint);
                for (let i = 0; i < 12; i++) {
                    const a = (i * Math.PI) / 6;
                    pearl(
                        0.065 * Math.sin(a),
                        0.213 - (i % 3) * 0.009,
                        0.065 * Math.cos(a),
                        0.035,
                        0.043 + 0.018 * (i % 3),
                        0.035,
                        paint,
                    );
                }
            } else {
                // Fluted columns carry the advocate's gavel. Strike on the verdict.
                drum(0, 0.207, 0, 0.096, 0.318, 0.096, '#cf895f');
                for (let i = 0; i < 14; i++) {
                    const a = (i * Math.PI) / 7;
                    drum(
                        0.049 * Math.sin(a),
                        0.207,
                        0.049 * Math.cos(a),
                        0.018,
                        0.31,
                        0.018,
                        cream,
                    );
                }
                for (const y of [0.071, 0.35, 0.376])
                    drum(0, y, 0, 0.14, 0.021, 0.14, brass);
                drum(0, 0.396, 0, 0.166, 0.026, 0.166, picked ? mint : wood);
                const a =
                    s *
                    (0.18 +
                        (picked
                            ? reveal
                                ? Math.sin(click * Math.PI) * 0.77
                                : click * 0.54
                            : 0));
                const y = 0.439 + Math.abs(Math.sin(a)) * 0.099;
                drum(
                    -s * 0.058,
                    y + 0.058 * Math.abs(Math.sin(a)),
                    0,
                    0.022,
                    0.144,
                    0.022,
                    wood,
                    0,
                    0,
                    half - a,
                );
                drum(0, y, 0, 0.088, 0.126, 0.088, wood, half, 0, a);
                for (const k of [-1, 1])
                    drum(0, y, k * 0.046, 0.096, 0.018, 0.096, brass, half);
                pearl(0, y, 0.064, 0.067, 0.067, 0.016, picked ? mint : brass);
            }
        }
        shop.end();
    }
    return { draw, hide, dispose: shop.dispose };
}
