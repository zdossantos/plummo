import * as T from 'three';

const brass = '#ffb337',
    cream = '#fff0ad',
    wood = '#833b54',
    ink = '#301938',
    cherry = '#e34862',
    mint = '#51d7c3';
const half = Math.PI / 2;

// One draw per shape, including all the lamps, rows of seats and desk trims.
function workshop(parent: T.Object3D, grain: T.Texture) {
    const stamp = new T.Object3D(),
        color = new T.Color();
    const card = new T.MeshLambertMaterial({ map: grain });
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
        begin() {
            for (const mesh of batches) mesh.count = 0;
        },
        end() {
            for (const mesh of batches) {
                mesh.instanceMatrix.needsUpdate = true;
                if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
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
    const crowd = printCard(96, 96, (c) => {
        c.fillStyle = '#fff';
        for (let i = 0; i < 10; i++) {
            const a = (i * Math.PI) / 5;
            c.beginPath();
            c.arc(
                48 + Math.cos(a) * 25,
                53 + Math.sin(a) * 23,
                17,
                0,
                Math.PI * 2,
            );
            c.fill();
        }
        c.fillRect(25, 27, 45, 46);
        c.beginPath();
        c.ellipse(45, 18, 8, 17, -0.55, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = ink;
        for (const x of [32, 64]) {
            c.beginPath();
            c.ellipse(x, 50, 5, 8, 0, 0, Math.PI * 2);
            c.fill();
        }
        c.beginPath();
        c.arc(48, 58, 8, 0, Math.PI);
        c.fill();
    });
    const fan = shop.batch(new T.PlaneGeometry(), 180, crowd);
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
                        box(x, y, z, 0.406, 0.035, 0.43, brass, 0, -s * a);
                        const wave = Math.max(
                            0,
                            Math.sin(t * 7 - i * 0.49 - row * 0.65),
                        );
                        fan(
                            x,
                            y + 0.16 + wave * wave * 0.14,
                            z,
                            0.345,
                            0.36,
                            0.1,
                            [cream, '#f8a5cf', '#88dad0', '#bb9bef'][
                                (i + row * 3) % 4
                            ],
                            -0.57,
                            0,
                            0.14 * Math.sin(i + t * 5),
                        );
                    }
                }
                // Tripod cameras ride the rim of the turntable.
                const x = s * 2.35,
                    z = 1.28 + 0.3 * Math.sin(t);
                for (const a of [-1, 1])
                    box(
                        x + a * 0.1,
                        0.01,
                        z,
                        0.035,
                        0.64,
                        0.035,
                        brass,
                        0,
                        0,
                        a * 0.33,
                    );
                box(x, 0.4, z, 0.39, 0.29, 0.45, ink, 0, -s * 0.85);
                box(x, 0.42, z, 0.405, 0.07, 0.46, cherry, 0, -s * 0.85);
                drum(
                    x - s * 0.22,
                    0.44,
                    z - 0.19,
                    0.22,
                    0.26,
                    0.22,
                    wood,
                    half,
                    s * 0.85,
                );
                bulb(x, 0.59, z, 0.078, 0.078, 0.078, '#ff3344');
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
            box(0, 2.12, -1.5, 2.63, 0.88, 0.18, brass, -0.6);
            box(0, 2.14, -1.45, 2.55, 0.8, 0.2, wood, -0.6);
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
            for (const m of [sign, crowd]) {
                m.map?.dispose();
                m.dispose();
            }
        },
    };
}

// Stage-front props use the same orthographic projection as the avatar badges.
// Sizes are expressed in screen heights so controls can stay in the DOM.
export function footlights(scene: T.Scene, grain: T.Texture) {
    const front = new T.Group();
    scene.add(front);
    const shop = workshop(front, grain);
    const { box, bulb, drum, beam } = shop;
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
        width: number,
        height: number,
        t: number,
        set: string | undefined,
        reveal: boolean,
        seconds: number,
        track: number,
        winner: number | undefined,
        elapsed: number,
        celebrating: boolean,
    ) {
        const side = width / height / 2;
        const wide = side >= 0.75 && width >= 1000 && height >= 600;
        const isQuiz = set === 'quiz',
            music = set === 'blind_test';
        if (previous !== set) {
            previous = set;
            entrance = t;
        }
        const open = t ? T.MathUtils.smoothstep(t - entrance, 0, 0.68) : 1;
        front.scale.setScalar(height);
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
        const beat = music && t ? Math.sin((track || t) * 2 * Math.PI) ** 8 : 0;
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
            if (!wide || !set) continue;
            const edge = s * side * 0.901;
            const y = -0.015 + (1 - open) * 0.96;
            if (isQuiz) {
                // Bakelite cabinet, two brass channel selectors and a row of tuning lamps.
                if (s === -1) {
                    box(0, y, -0.35, side * 1.88, 0.567, 0.06, wood);
                    box(0, y, -0.31, side * 1.72, 0.544, 0.04, brass);
                    box(0, y, -0.277, side * 1.68, 0.521, 0.02, ink);
                }
                box(edge, y, -0.235, 0.108, 0.54, 0.055, '#482444');
                for (const k of [-1, 1])
                    bulb(
                        edge + k * 0.034,
                        y + 0.246,
                        -0.2,
                        0.01,
                        0.01,
                        0.01,
                        cream,
                    );
                for (let i = 0; i < 11; i++) {
                    const on = (i + Math.floor(t * (urgent ? 8 : 4))) % 4 === 0;
                    bulb(
                        edge,
                        y + 0.219 - i * 0.026,
                        -0.14,
                        0.015,
                        0.015,
                        0.015,
                        on ? light : wood,
                    );
                }
                for (const v of [-0.114, -0.208]) {
                    drum(edge, y + v, -0.15, 0.079, 0.04, 0.079, brass, half);
                    drum(edge, y + v, -0.116, 0.065, 0.044, 0.065, ink, half);
                    box(
                        edge,
                        y + v,
                        -0.085,
                        0.009,
                        0.054,
                        0.005,
                        cream,
                        0,
                        0,
                        s * 0.6,
                    );
                }
                for (let i = -16; i <= 16; i++)
                    bulb(
                        i * side * 0.049,
                        y + s * 0.27,
                        -0.23,
                        0.012,
                        0.012,
                        0.012,
                        (i + Math.floor(t * 4)) % 3 ? light : cherry,
                    );
            } else if (music) {
                const cx = edge + s * (1 - open) * 0.27;
                box(cx, 0, -0.25, 0.148, 0.52, 0.094, wood, 0, -s * 0.2);
                box(cx, 0, -0.19, 0.137, 0.5, 0.04, ink, 0, -s * 0.2);
                for (const v of [0.175, -0.15]) {
                    for (let i = 0; i < 3; i++) {
                        const size = (0.125 - 0.032 * i) * (1 + beat * 0.1);
                        drum(
                            cx,
                            v,
                            -0.13 + i * 0.016,
                            size,
                            0.02,
                            size,
                            [brass, '#50355a', cherry][i],
                            half,
                        );
                    }
                }
                for (let i = 0; i < 7; i++)
                    box(
                        cx + 0.016 * (i - 3),
                        -0.062,
                        -0.14,
                        0.011,
                        0.036 +
                            0.04 * Math.cos(i + (track || t) * 6) ** 2 +
                            0.03 * beat,
                        0.01,
                        i % 2 ? mint : cream,
                    );
                const a = track && t ? track * 3.49 : t * 2;
                for (let i = 0; i < 5; i++) {
                    const d = [0.165, 0.149, 0.124, 0.116, 0.067][i];
                    drum(
                        cx,
                        0.036,
                        -0.1 + i * 0.012,
                        d,
                        0.014,
                        d,
                        [ink, '#402953', '#251633', '#34234e', cherry][i],
                        half,
                    );
                }
                bulb(
                    cx + 0.024 * Math.cos(a),
                    0.036 + 0.024 * Math.sin(a),
                    0,
                    0.012,
                    0.012,
                    0.012,
                    cream,
                );
            } else if (set === 'drawing') {
                for (const k of [-1, 1])
                    box(
                        edge + k * 0.034,
                        -0.04,
                        -0.2,
                        0.018,
                        0.56 * open,
                        0.02,
                        wood,
                        0,
                        0,
                        k * 0.16,
                    );
                box(edge, 0.03, -0.16, 0.124, 0.227 * open, 0.025, cream);
                for (let i = 0; i < 4; i++)
                    box(
                        edge,
                        0.093 - i * 0.04,
                        -0.12,
                        0.09 * open,
                        0.027,
                        0.016,
                        [cherry, mint, brass, wood][i],
                        0,
                        0,
                        s * 0.26,
                    );
                box(edge, -0.09, -0.13, 0.16, 0.022, 0.03, wood);
            } else if (set === 'tribunal') {
                const lift = (open - 1) * 0.52;
                for (let i = -3; i <= 3; i++)
                    drum(
                        edge + i * 0.014,
                        lift,
                        -0.2,
                        0.018,
                        0.45,
                        0.018,
                        i % 2 ? cream : '#e4ad77',
                    );
                for (const k of [-1, 1]) {
                    box(edge, lift + 0.22 * k, -0.2, 0.126, 0.055, 0.13, wood);
                    box(
                        edge,
                        lift + 0.197 * k,
                        -0.2,
                        0.119,
                        0.018,
                        0.14,
                        brass,
                    );
                }
                box(
                    edge - s * 0.047,
                    lift + 0.263,
                    -0.17,
                    0.23,
                    0.034,
                    0.1,
                    brass,
                    0,
                    0,
                    -s * 0.21,
                );
            }
        }
        if (wide && set === 'duel')
            for (const v of [-0.424, -0.462])
                box(0, v, -0.08, side * 2, 0.008, 0.01, brass);
        for (const { x: home, y, w, color, el } of desks) {
            const slide =
                set === 'duel' ? Math.sign(home) * 0.16 * (1 - open) : 0;
            if (slide) el.style.setProperty('--rail', slide * height + 'px');
            else if (el.style.getPropertyValue('--rail'))
                el.style.removeProperty('--rail');
            const x = home + slide;
            const z = 0.11;
            drum(x, y - 0.003, z - 0.1, w * 1.08, 0.015, w * 0.18, ink, 0.58);

            box(x, y + 0.043, z, w * 0.94, 0.078, 0.046, wood);
            box(x, y + 0.045, z + 0.014, w * 0.9, 0.069, 0.052, color);
            box(x, y + 0.044, z + 0.024, w * 0.82, 0.061, 0.041, ink);
            for (const k of [-1, 1]) {
                box(
                    x,
                    y + 0.044 + k * 0.037,
                    z + 0.022,
                    w,
                    0.008,
                    0.069,
                    brass,
                );
                for (let i = 0; i < 3; i++)
                    bulb(
                        x + w * 0.442 * k,
                        y + 0.025 + i * 0.018,
                        z + 0.05,
                        0.006,
                        0.006,
                        0.006,
                        cream,
                    );
            }
            box(x, y + 0.086, z + 0.016, w, 0.011, 0.065, color, 0.31);
            const lit =
                el.dataset.flap !== undefined || el.dataset.rival !== undefined;
            drum(
                x - w * 0.345,
                y + 0.096,
                z + 0.02,
                0.042,
                0.011,
                0.042,
                ink,
                0.42,
            );
            drum(
                x - w * 0.345,
                y + (lit ? 0.099 : 0.105),
                z + 0.025,
                0.034,
                0.013,
                0.034,
                lit ? mint : cherry,
                0.42,
            );
            bulb(
                x + w * 0.354,
                y + 0.101,
                z + 0.025,
                0.024,
                0.021,
                0.024,
                lit ? mint : urgent ? light : cream,
            );
        }
        if (winner !== undefined) {
            const fall =
                celebrating && t
                    ? 1 - T.MathUtils.smoothstep(elapsed, 0.77, 1.37)
                    : 0;
            const cy = 0.204 + fall * 0.45;
            for (let i = -2; i <= 2; i++) {
                const h = i % 2 ? 0.031 : 0.047;
                box(
                    winner + i * 0.019,
                    cy + h * 0.4,
                    0.26,
                    0.02,
                    h,
                    0.018,
                    brass,
                    0,
                    0,
                    -i * 0.17,
                );
                bulb(
                    winner + i * 0.025,
                    cy + h,
                    0.26,
                    0.014,
                    0.014,
                    0.014,
                    cream,
                );
            }
            box(winner, cy, 0.28, 0.098, 0.015, 0.024, brass);
            bulb(winner, cy + 0.004, 0.3, 0.016, 0.018, 0.012, cherry);
        }
        shop.end();
    }
    return { layout, draw, dispose: shop.dispose };
}
