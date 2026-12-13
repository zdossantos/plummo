import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

import * as T from 'three';

const brass = '#ffca58',
    cream = '#fff0ad',
    wood = '#954357',
    ink = '#301938',
    cherry = '#e34862',
    mint = '#51d7c3';
const half = Math.PI / 2;

// One draw per shape, including all the lamps, desk trims.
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
        // Keep the same shader variant from the first render, even with no desks.
        mesh.setColorAt(0, color);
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
    const box = batch(new T.BoxGeometry(), 128);
    const drum = batch(new T.CylinderGeometry(0.5, 0.5, 1, 16), 96);
    const bulb = batch(new T.SphereGeometry(0.5, 8, 6), 128, glow);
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

// The camera rail keeps the score panels registered to their accessible DOM
// labels. Depth is measured from the front face, so the backs recede in perspective.
export function footlights(camera: T.PerspectiveCamera, grain: T.Texture) {
    const front = new T.Group();
    camera.add(front);
    const shop = workshop(front, grain);
    const { box, bulb, drum, beam, pivot } = shop;
    const enamel = shop.batch(new RoundedBoxGeometry(1, 1, 1, 1, 0.18), 80);
    const jewel = shop.batch(new T.SphereGeometry(0.5, 12, 8), 48);
    // Keep the live ink and player labels on their original accessible surfaces.
    // The camera plane through z=0 maps one unit to one viewport height.
    type Panel = { x: number; y: number; w: number; h: number };
    let panels: Panel[] = [];
    let artist: Panel | undefined;
    const walnut = '#602842',
        honey = '#df824f',
        plum = '#412048';
    function easel({ x, y, w, h }: Panel) {
        const edge = w / 2,
            bottom = y - h / 2,
            top = y + h / 2;
        for (const s of [-1, 1]) {
            const leg = x + s * w * 0.39;
            box(
                leg,
                bottom + 0.04,
                -0.055,
                0.046,
                0.42,
                0.045,
                honey,
                0,
                0,
                s * 0.19,
            );
            box(
                leg,
                bottom + 0.04,
                -0.031,
                0.02,
                0.42,
                0.004,
                wood,
                0,
                0,
                s * 0.19,
            );
            box(
                x + s * (edge + 0.01),
                y,
                -0.012,
                0.036,
                h + 0.054,
                0.042,
                honey,
            );
            box(
                x + s * (edge + 0.024),
                y,
                0.006,
                0.007,
                h + 0.04,
                0.009,
                brass,
            );
            box(
                x,
                y + s * (h / 2 + 0.009),
                -0.014,
                w + 0.055,
                0.035,
                0.044,
                honey,
            );
            box(
                x,
                y + s * (h / 2 + 0.022),
                0.009,
                w + 0.046,
                0.006,
                0.005,
                cream,
            );
            for (const k of [-1, 1])
                jewel(
                    x + s * (edge + 0.013),
                    y + k * (h / 2 + 0.012),
                    0.011,
                    0.013,
                    0.013,
                    0.009,
                    brass,
                );
        }
        box(x, top + 0.033, -0.027, 0.058, 0.086, 0.04, wood);
        enamel(x, top + 0.019, 0.017, 0.14, 0.037, 0.036, brass);
        drum(x, top + 0.023, 0.037, 0.022, 0.021, 0.022, walnut, half);
        box(x, bottom - 0.027, -0.012, w + 0.094, 0.03, 0.095, walnut);
        box(x, bottom - 0.021, 0.039, w + 0.1, 0.017, 0.014, brass);
        // Paint wells sit along the easel ledge, clear of the drawing area.
        for (const [i, tint] of [
            cherry,
            brass,
            mint,
            '#5394ee',
            plum,
        ].entries()) {
            const px = x + (i - 2) * 0.054;
            drum(px, bottom - 0.018, 0.032, 0.046, 0.023, 0.042, walnut, 0.38);
            drum(px, bottom - 0.006, 0.036, 0.041, 0.009, 0.039, tint, 0.38);
        }
    }

    function painter({ x, y, w, h }: Panel) {
        const feet = y - h / 2;
        drum(x, feet - 0.02, -0.023, w * 1.12, 0.061, w * 0.64, wood, 0.28);
        drum(x, feet + 0.005, -0.017, w * 1.16, 0.025, w * 0.66, brass, 0.28);
        drum(x, feet + 0.017, -0.015, w * 1.06, 0.01, w * 0.59, mint, 0.28);
        // Brush rests in the raised wing. Its tip points toward the canvas.
        pivot.position.set(x + w * 0.39, y - h * 0.11, 0);
        pivot.rotation.set(0, 0, -0.55);
        pivot.updateMatrix();
        drum(0, 0.039, 0, 0.022, 0.205, 0.022, honey);
        drum(0, 0.133, 0, 0.031, 0.051, 0.031, brass);
        jewel(0, 0.176, 0, 0.041, 0.081, 0.038, cream);
        jewel(0, 0.198, 0, 0.034, 0.045, 0.033, cherry);
        pivot.matrix.identity();
    }

    // Tilt the room around the back of the dais. Return to the label plane
    // for the two freestanding counsel tables and the judge's bench.
    function court(focus: number) {
        const span = camera.aspect / 2;
        const oak = '#934632',
            dark = '#482032',
            velvet = '#83223e';
        function place(x: number, y: number, z: number, tilt = 0, turn = 0) {
            pivot.position.set(x, y, z);
            pivot.rotation.set(tilt, turn, 0);
            pivot.updateMatrix();
        }
        place(0, -0.235, -0.34, 0.34);
        box(0, 0.52, -0.04, span * 2.7, 1.14, 0.08, '#164455');
        box(0, -0.05, 0.51, span * 2.7, 0.1, 1.16, oak);
        for (let i = -6; i <= 6; i++)
            box(
                i * span * 0.2,
                0.002,
                0.47,
                span * 0.194,
                0.006,
                1.08,
                i % 2 ? '#be7251' : '#d18b5d',
            );
        box(0, 0.01, 0.46, 0.54, 0.01, 1, velvet);
        for (const s of [-1, 1]) {
            box(s * 0.25, 0.017, 0.46, 0.009, 0.006, 1, brass);
            // Recessed windows, side walls and columns in perspective.
            const x = s * span * 0.81;
            box(x, 0.49, 0.005, 0.35, 0.82, 0.055, dark);
            box(x, 0.51, 0.04, 0.3, 0.72, 0.026, '#79b9bf');
            for (const k of [-1, 0, 1]) {
                box(x + k * 0.072, 0.51, 0.066, 0.013, 0.73, 0.02, cream);
                box(x, 0.51 + k * 0.157, 0.066, 0.31, 0.016, 0.02, cream);
            }
            box(x, 0.159, 0.09, 0.38, 0.032, 0.14, honey);
            box(
                s * span * 1.17,
                0.43,
                0.35,
                0.17,
                0.89,
                0.87,
                walnut,
                0,
                -s * 0.44,
            );
            for (const k of [0, 1]) {
                const post = s * span * (k ? 1.06 : 0.52);
                const depth = k ? 0.35 : 0.11;
                drum(post, 0.397, depth, 0.106, 0.76, 0.106, '#edb573');
                for (let f = -3; f <= 3; f++)
                    drum(
                        post + 0.053 * Math.sin(f * 0.45),
                        0.4,
                        depth + 0.053 * Math.cos(f * 0.45),
                        0.013,
                        0.72,
                        0.013,
                        cream,
                    );
                for (const y of [0.054, 0.74]) {
                    drum(post, y, depth, 0.133, 0.035, 0.133, brass);
                    box(
                        post,
                        y + (y > 0.4 ? 0.04 : -0.04),
                        depth,
                        0.158,
                        0.055,
                        0.15,
                        oak,
                    );
                }
            }
            // Pleated banners flanking the high-backed seat.
            for (let i = 0; i < 5; i++)
                drum(
                    s * (0.29 + i * 0.028),
                    0.53,
                    0.036,
                    0.047,
                    0.68,
                    0.052,
                    i % 2 ? velvet : cherry,
                );
            box(s * 0.35, 0.19, 0.04, 0.17, 0.018, 0.062, brass);
            // Low balustrades, leaving the central aisle open.
            for (let i = 0; i < 8; i++) {
                const px = s * (0.297 + i * span * 0.105);
                drum(px, 0.074, 0.72, 0.022, 0.14, 0.022, oak);
                jewel(px, 0.078, 0.72, 0.038, 0.045, 0.038, honey);
            }
            box(
                s * (0.28 + span * 0.43),
                0.151,
                0.72,
                span * 0.88,
                0.034,
                0.064,
                oak,
            );
            box(
                s * (0.28 + span * 0.43),
                0.172,
                0.72,
                span * 0.88,
                0.009,
                0.068,
                brass,
            );
        }
        box(0, 0.12, 0.11, span * 2.4, 0.24, 0.084, walnut);
        box(0, 0.239, 0.11, span * 2.4, 0.023, 0.12, honey);
        for (let i = 0; i < 3; i++)
            box(
                0,
                0.026 + i * 0.046,
                0.25,
                0.68 - i * 0.07,
                0.05,
                0.46 - i * 0.084,
                oak,
            );
        place(0, 0.018, -0.09, 0.24);
        enamel(0, 0.09, -0.118, 0.25, 0.32, 0.062, brass);
        enamel(0, 0.09, -0.08, 0.226, 0.3, 0.05, velvet);
        box(0, -0.085, 0, 0.368, 0.176, 0.136, dark);
        box(0, -0.088, 0.07, 0.344, 0.14, 0.014, oak);
        box(0, -0.171, 0.016, 0.39, 0.025, 0.165, honey);
        box(0, 0, 0.003, 0.411, 0.026, 0.18, oak);
        box(0, 0.014, 0.003, 0.414, 0.008, 0.18, brass);
        // Judge's gavel and sound block.
        drum(0.133, 0.027, 0.039, 0.096, 0.018, 0.083, walnut);
        drum(0.128, 0.065, 0.044, 0.014, 0.143, 0.014, honey, 0, 0, 1.15);
        drum(0.175, 0.044, 0.052, 0.044, 0.074, 0.044, dark, 0, 0, -0.42);
        drum(0.175, 0.044, 0.052, 0.046, 0.017, 0.046, brass, 0, 0, -0.42);
        place(0, -0.065, 0.016);
        pivot.scale.setScalar(0.68);
        pivot.updateMatrix();
        // Suspended scales tip toward the speaker, then the winning side.
        const tilt = focus === 0 ? 0.14 : focus === 1 ? -0.14 : 0;
        const cy = 0.024;
        drum(0, cy - 0.127, -0.065, 0.104, 0.018, 0.062, brass);
        drum(0, cy - 0.115, -0.065, 0.071, 0.016, 0.047, honey);
        drum(0, cy - 0.042, -0.067, 0.022, 0.19, 0.022, brass);
        box(0, cy, -0.05, 0.252, 0.014, 0.017, brass, 0, 0, tilt);
        jewel(0, cy, -0.036, 0.039, 0.039, 0.028, cream);
        for (const s of [-1, 1]) {
            const x = s * 0.112,
                y = cy + tilt * x;
            for (const k of [-1, 1])
                box(
                    x + k * 0.019,
                    y - 0.037,
                    -0.05,
                    0.004,
                    0.084,
                    0.005,
                    cream,
                    0,
                    0,
                    k * 0.48,
                );
            jewel(x, y - 0.08, -0.05, 0.099, 0.034, 0.08, brass);
            drum(x, y - 0.074, -0.05, 0.106, 0.007, 0.08, cream);
        }
        pivot.scale.setScalar(1);
        for (const [i, panel] of panels.entries()) {
            const { w, h } = panel;
            place(panel.x, panel.y, 0, 0.31, i === 0 ? 0.19 : -0.19);
            const x = 0,
                y = 0;
            const lit = i === focus;
            const base = y - h / 2;
            box(x, base - 0.054, -0.032, w * 0.86, 0.116, 0.088, walnut);
            for (const s of [-1, 0, 1])
                box(
                    x + s * w * 0.268,
                    base - 0.058,
                    0.015,
                    w * 0.242,
                    0.068,
                    0.011,
                    wood,
                );
            box(x, base - 0.103, 0.002, w * 0.94, 0.022, 0.09, honey);
            const tint = i === 0 ? '#248b84' : '#b63459';
            enamel(x, y, -0.041, w + 0.042, h + 0.045, 0.082, walnut);
            enamel(
                x,
                y,
                0.002,
                w + 0.009,
                h + 0.01,
                0.015,
                lit ? cream : brass,
            );
            enamel(x, y, 0.011, w, h, 0.014, tint);
            for (const k of [-1, 1]) {
                box(
                    x,
                    y + k * (h / 2 + 0.019),
                    -0.024,
                    w + 0.055,
                    0.021,
                    0.11,
                    honey,
                );
                box(
                    x,
                    y + k * (h / 2 + 0.013),
                    0.032,
                    w + 0.054,
                    0.007,
                    0.007,
                    brass,
                );
                const post = x + k * (w / 2 + 0.012);
                drum(post, y, 0.012, 0.02, h + 0.014, 0.02, brass);
                bulb(
                    post,
                    y + h / 2 + 0.041,
                    0.01,
                    0.031,
                    0.031,
                    0.031,
                    lit ? cream : tint,
                );
            }
        }
        pivot.matrix.identity();
    }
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
        function measure(el: Element): Panel {
            const b = el.getBoundingClientRect();
            return {
                x: (b.left + b.width / 2 - width / 2) / height,
                y: (height / 2 - b.top - b.height / 2) / height,
                w: b.width / height,
                h: b.height / height,
            };
        }
        const player = root.querySelector('.drawing-artist');
        artist = player ? measure(player) : undefined;
        panels = Array.from(
            root.querySelectorAll(
                '.drawing-scene .drawing-surface, .tribunal-lectern',
            ),
            measure,
        );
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
        front.position.set(0, 0, -1.94);
        const isQuiz = set === 'quiz',
            music = set === 'blind_test';
        if (previous !== set) {
            previous = set;
            entrance = t;
        }
        const open = t ? T.MathUtils.smoothstep(t - entrance, 0, 0.68) : 1;
        front.scale.setScalar(scale);
        shop.begin();
        if (set === 'drawing' && panels.length) {
            if (panels[0].w) easel(panels[0]);
            if (artist?.w) painter(artist);
        }
        if (set === 'tribunal' && panels.length === 2) court(focus);
        if (!set && winner === undefined) {
            // Brass footlights along the lip of the stage.
            for (const sign of [-1, 1])
                for (let i = 0; i < 4; i++) {
                    const x = sign * (side * 0.47 + i * 0.047);
                    const y = -0.466 + 0.009 * i;
                    drum(x, y, -0.012, 0.041, 0.018, 0.041, walnut);
                    drum(x, y + 0.01, -0.012, 0.037, 0.006, 0.037, brass);
                    bulb(x, y + 0.018, -0.012, 0.026, 0.023, 0.026, cream);
                }
        }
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
    return { layout, draw, dispose: shop.dispose };
}

export type InstrumentState = {
    set?: string;
    seconds: number;
    track: number;
    focus: number;

    reveal: boolean;
};

// Coordinates relative to the foot of each machine, in units of screen height.
// All parts, including knobs and needles, share the hinge on the deck.
export function instruments(
    parent: T.Object3D,
    grain: T.Texture,
    shadow: T.Material,
) {
    const rack = new T.Group();
    parent.add(rack);
    const shop = workshop(rack, grain);
    const { drum, box, bulb, pivot } = shop;
    const enamel = shop.batch(new RoundedBoxGeometry(1, 1, 1, 1, 0.18), 48);
    const pearl = shop.batch(new T.SphereGeometry(0.5, 12, 8), 80);
    const ring = shop.batch(new T.TorusGeometry(0.46, 0.04, 5, 28), 24);
    const cone = shop.batch(new T.CylinderGeometry(0.2, 0.49, 1, 32), 20);
    const plane = new T.PlaneGeometry();
    const shadows = [-1, 1].map(() => {
        const mesh = new T.Mesh(plane, shadow);
        mesh.scale.set(0.34, 0.274, 1);
        mesh.rotation.x = -half;
        rack.add(mesh);
        return mesh;
    });
    const teal = '#43cabb',
        coral = '#ff746f',
        plum = '#552950';
    let previous: string | undefined,
        start = 0,
        last = 0,
        change = 0,
        needle = 0;
    let selected = -1,
        wasRevealed = false;
    function draw(state: InstrumentState, aspect: number, t: number) {
        const { set, focus, seconds, track, reveal } = state;
        rack.visible = set === 'quiz' || set === 'blind_test';
        if (!rack.visible) {
            previous = undefined;
            return;
        }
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
        last = t;
        rack.scale.setScalar(1.24);
        rack.position.z = 1.78;
        shop.begin();
        for (const s of [-1, 1]) {
            const tint = s < 0 ? teal : coral;
            const x = s * Math.min(aspect * 0.428, 0.93);
            const size = Math.min(0.83, aspect * 0.47);
            pivot.scale.set(size, 0.91, size);
            pivot.matrix.identity();
            shadows[s < 0 ? 0 : 1].position.set(x + 0.026, 0.002, -0.024);
            pivot.position.set(x, 0.005, 0);
            pivot.rotation.set(
                -0.74 * (1 - settle),
                -s * (0.22 + (1 - settle) * 1.12),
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
            const quiz = set === 'quiz';
            const beat =
                t && !reveal ? Math.sin((track || t) * 2 * Math.PI) ** 8 : 0;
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
                    ring(0, y, 0.122 + beat * 0.012, 0.066, 0.066, 0.12, plum);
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
        }
        shop.end();
    }
    return {
        draw,
        dispose() {
            plane.dispose();
            shop.dispose();
        },
    };
}
