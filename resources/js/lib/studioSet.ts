import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

import * as T from 'three';

const brass = '#ffca58',
    cream = '#fff0ad',
    wood = '#954357',
    ink = '#301938',
    cherry = '#e34862',
    mint = '#51d7c3';
const half = Math.PI / 2;

export function paperGrain() {
    // Fine paper fibres stay locked to the stage surface.
    const fibres = new Uint8Array(128 * 128 * 4);
    for (let i = 0; i < fibres.length; i += 4) {
        const x = (i / 4) % 128,
            y = Math.floor(i / 512);
        const fibre = Math.sin(
            ((x + 2 * Math.sin((y * Math.PI) / 32)) * Math.PI) / 4,
        );
        const grey =
            223 +
            (((i * 2654435761) >>> 24) % 27) +
            fibre * 5 -
            (y % 4 === 0 ? 9 : 0);
        fibres.set([grey, grey, grey, 255], i);
    }
    const grain = new T.DataTexture(fibres, 128, 128);
    grain.wrapS = grain.wrapT = T.RepeatWrapping;
    grain.magFilter = grain.minFilter = T.LinearFilter;
    grain.needsUpdate = true;
    return grain;
}

// Ten folded paper facets catch the light independently as the star turns.
export function foldedStar() {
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
    // The stationary scenery is a prefix of each instance buffer. Only upload
    // the moving suffix between layout changes.
    let stationary: number[] | undefined;
    let reuse = false;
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
    const box = batch(new T.BoxGeometry(), 280);
    const drum = batch(new T.CylinderGeometry(0.5, 0.5, 1, 16), 132);
    const bulb = batch(new T.SphereGeometry(0.5, 8, 6), 128, glow);
    return {
        box,
        drum,
        bulb,
        batch,
        pivot,
        invalidate() {
            stationary = undefined;
        },
        begin(build?: () => void) {
            reuse = !!stationary;
            for (const [i, mesh] of batches.entries())
                mesh.count = stationary?.[i] ?? 0;
            if (build && !reuse) {
                build();
                stationary = batches.map((mesh) => mesh.count);
            }
        },
        end() {
            for (const [i, mesh] of batches.entries()) {
                const offset = reuse ? stationary![i] : 0;
                const count = mesh.count - offset;
                if (!count) continue;
                mesh.instanceMatrix.clearUpdateRanges();
                mesh.instanceMatrix.addUpdateRange(offset * 16, count * 16);
                mesh.instanceMatrix.needsUpdate = true;
                if (mesh.instanceColor) {
                    mesh.instanceColor.clearUpdateRanges();
                    mesh.instanceColor.addUpdateRange(offset * 3, count * 3);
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
        },
    };
}

// The camera rail keeps the score panels registered to their accessible DOM
// labels. Depth is measured from the front face, so the backs recede in perspective.
export function footlights(camera: T.PerspectiveCamera, grain: T.Texture) {
    const front = new T.Group();
    camera.add(front);
    const shop = workshop(front, grain);
    const { box, bulb, drum, pivot } = shop;
    const enamel = shop.batch(new RoundedBoxGeometry(1, 1, 1, 1, 0.18), 96);
    const jewel = shop.batch(new T.SphereGeometry(0.5, 12, 8), 48);
    // Keep the live ink and player labels on their original accessible surfaces.
    // The camera plane through z=0 maps one unit to one viewport height.
    type Panel = { x: number; y: number; w: number; h: number };
    let panels: Panel[] = [];
    let artist: Panel | undefined;
    const walnut = '#602842',
        honey = '#df824f',
        plum = '#412048';
    // All screen furniture is measured only on layout, never during animation.
    let correct: Panel | undefined;
    let sign: Panel | undefined,
        clock: Panel | undefined,
        notebook: Panel | undefined;
    let seats: Panel[] = [];
    const ring = shop.batch(new T.TorusGeometry(0.45, 0.05, 5, 24), 32);
    function hanging({ x, y, w, h }: Panel, courtroom: boolean) {
        const trim = courtroom ? honey : cherry;
        for (const s of [-1, 1]) {
            const post = x + s * w * 0.39;
            drum(post, y + h / 2 + 0.24, -0.046, 0.009, 0.5, 0.009, brass);
            ring(post, y + h / 2 + 0.015, -0.004, 0.038, 0.038, 0.045, brass);
            for (const k of [-1, 1]) {
                const px = x + s * (w / 2 + 0.01);
                jewel(
                    px,
                    y + k * (h / 2 - 0.009),
                    0.003,
                    0.014,
                    0.014,
                    0.012,
                    cream,
                );
            }
        }
        // Layered cardboard sandwich and a folded upper lip.
        box(x, y - 0.009, -0.038, w + 0.052, h + 0.056, 0.048, walnut);
        box(x, y, -0.014, w + 0.043, h + 0.039, 0.022, trim);
        box(
            x,
            y,
            -0.005,
            w + 0.012,
            h + 0.009,
            0.012,
            courtroom ? '#18354a' : cream,
        );
        box(x, y + h / 2 + 0.015, 0, w + 0.047, 0.005, 0.014, brass);
        if (!courtroom)
            for (let i = -9; i <= 9; i++)
                bulb(
                    x + (i * w) / 20,
                    y + h / 2 + 0.01,
                    0.009,
                    0.008,
                    0.008,
                    0.008,
                    cream,
                );
    }
    function watchFace({ x, y, w, h }: Panel, tint: string) {
        const d = Math.min(w, h) * 0.904;
        drum(x, y, -0.015, d * 1.28, 0.042, d * 1.28, wood, half);
        drum(x, y, 0.002, d * 1.23, 0.019, d * 1.23, brass, half);
        drum(x, y, 0.012, d * 1.1, 0.008, d * 1.1, ink, half);
        drum(x, y + d * 0.64, -0.02, d * 0.23, 0.017, d * 0.23, brass);
        for (let i = 0; i < 12; i++) {
            const a = (i * Math.PI) / 6;
            bulb(
                x + d * 0.494 * Math.cos(a),
                y + d * 0.494 * Math.sin(a),
                0.019,
                0.005,
                0.005,
                0.005,
                i % 3 ? tint : brass,
            );
        }
    }

    function studio(music: boolean) {
        const halfWidth = camera.aspect * 0.72;
        const tint = music ? '#186477' : '#a32e5d';
        const rim = music ? mint : brass;
        // Deep recording booth with a slatted diffuser, or a scalloped quiz proscenium.
        box(
            0,
            0.21,
            -0.69,
            halfWidth * 2,
            1.22,
            0.08,
            music ? '#252448' : '#872050',
        );
        box(0, -0.485, -0.39, halfWidth * 2, 0.055, 1.14, tint, 0.59);
        for (let i = -16; i <= 16; i++) {
            const x = (halfWidth * i) / 16;
            if (music) {
                const z = -0.63 + 0.034 * Math.sin(i * 3.4);
                box(
                    x,
                    0.21,
                    z,
                    halfWidth * 0.051,
                    0.86,
                    0.084,
                    i % 2 ? tint : '#29425d',
                );
                const h = 0.08 + 0.15 * Math.cos(i * 0.7) ** 2;
                box(
                    x,
                    0.32 + h * 0.5,
                    z + 0.053,
                    halfWidth * 0.033,
                    h,
                    0.025,
                    i % 3 ? '#45aeae' : '#fb876f',
                );
            } else {
                const a = i * 0.079;
                box(
                    x * 0.71,
                    0.28,
                    -0.626,
                    0.09,
                    0.93,
                    0.055,
                    i % 2 ? '#da4670' : '#ed675f',
                    0,
                    0,
                    -a * 0.45,
                );
            }
        }
        for (const s of [-1, 1]) {
            const x = s * camera.aspect * 0.527;
            for (let i = 0; i < 3; i++) {
                const y = 0.326 + i * 0.028;
                box(
                    x,
                    y,
                    -0.485,
                    0.352,
                    0.014,
                    0.028,
                    i % 2 ? cream : rim,
                    0,
                    0,
                    -s * 0.2,
                );
            }
            if (music) {
                drum(x, 0.399, -0.418, 0.251, 0.041, 0.251, ink, half);
                for (const d of [0.23, 0.18, 0.145])
                    ring(x, 0.399, -0.391, d, d, 0.062, '#755481');
                drum(x, 0.399, -0.389, 0.106, 0.019, 0.106, cherry, half);
                jewel(x, 0.399, -0.375, 0.021, 0.021, 0.015, cream);
            } else {
                for (let j = 0; j < 3; j++)
                    ring(
                        x,
                        0.404,
                        -0.432 + j * 0.031,
                        0.29 - j * 0.06,
                        0.29 - j * 0.06,
                        0.24,
                        [brass, cherry, cream][j],
                    );
                for (let i = 0; i < 14; i++) {
                    const a = (i * Math.PI) / 7;
                    bulb(
                        x + 0.131 * Math.sin(a),
                        0.404 + 0.131 * Math.cos(a),
                        -0.402,
                        0.015,
                        0.015,
                        0.015,
                        cream,
                    );
                }
            }
        }
        for (let i = -12; i <= 12; i++) {
            const x = (halfWidth * i) / 12;
            box(x, -0.45, -0.382, 0.006, 0.009, 0.89, rim, 0.59);
        }
    }

    function ceremony() {
        // Rosettes and ribbon tails at the downstage corners.
        for (const s of [-1, 1]) {
            const x = s * camera.aspect * 0.439;
            for (const k of [-1, 1]) {
                box(
                    x + k * 0.037,
                    -0.274,
                    -0.032,
                    0.053,
                    0.18,
                    0.017,
                    cherry,
                    0,
                    0,
                    k * 0.3,
                );
                box(
                    x + k * 0.037,
                    -0.274,
                    -0.019,
                    0.009,
                    0.18,
                    0.007,
                    brass,
                    0,
                    0,
                    k * 0.3,
                );
            }
            for (let j = 0; j < 16; j++) {
                const a = (j * Math.PI) / 8;
                box(
                    x + 0.065 * Math.sin(a),
                    -0.178 + 0.065 * Math.cos(a),
                    -0.012,
                    0.028,
                    0.066,
                    0.015,
                    j % 2 ? honey : brass,
                    0,
                    0,
                    -a,
                );
            }
            drum(x, -0.178, 0, 0.12, 0.034, 0.12, cream, half);
            drum(x, -0.178, 0.02, 0.1, 0.012, 0.1, cherry, half);
            for (let j = -1; j <= 1; j++)
                jewel(
                    x + j * 0.015,
                    -0.175 - 0.008 * Math.abs(j),
                    0.03,
                    0.019,
                    0.054,
                    0.014,
                    cream,
                    0,
                    0,
                    -j * 0.62,
                );
        }
    }

    function atelier() {
        const side = camera.aspect / 2;
        const pine = '#316469',
            birch = '#f6b982';
        // Sunlit clerestory, painted timber mullions and a deep sill.
        box(0, 0.19, -0.46, side * 2.7, 1.05, 0.08, pine);
        for (let i = -6; i <= 6; i++) {
            const x = i * side * 0.2;
            for (let j = 0; j < 3; j++)
                box(
                    x,
                    0.04 + j * 0.24,
                    -0.405,
                    side * 0.195,
                    0.234,
                    0.035,
                    ['#f9d496', '#b6edda', '#7bcfd5'][j],
                );
            box(x + side * 0.1, 0.28, -0.35, 0.018, 0.76, 0.072, pine);
            box(x + side * 0.1 + 0.008, 0.28, -0.31, 0.005, 0.76, 0.008, birch);
        }
        for (const y of [-0.08, 0.16, 0.4])
            box(0, y, -0.358, side * 2.6, 0.02, 0.061, pine);
        box(0, -0.093, -0.31, side * 2.65, 0.027, 0.22, birch);
        for (const s of [-1, 1]) {
            // Fabric blinds, hanging strips and serrated fold shadows.
            for (let i = 0; i < 6; i++) {
                const x = s * side * (0.98 + i * 0.05);
                const h = 0.63 - i * 0.033;
                box(
                    x,
                    0.62 - h / 2,
                    -0.26,
                    side * 0.052,
                    h,
                    0.048,
                    i % 2 ? '#ee7864' : '#ffaf72',
                    0,
                    s * (i % 2 ? 0.48 : -0.48),
                );
                box(x, 0.62 - h, -0.25, side * 0.052, 0.018, 0.046, brass);
            }
        }
        // A pitched floor: each plank has its own end grain and paint splashes.
        pivot.position.set(0, -0.185, -0.35);
        pivot.rotation.set(0.46, 0, 0);
        pivot.updateMatrix();
        for (let i = -9; i <= 9; i++) {
            const x = side * i * 0.14;
            box(
                x,
                0,
                0.49,
                side * 0.139,
                0.036,
                1.25,
                i % 2 ? '#dd905e' : birch,
            );
            box(x + 0.023, 0.019, 0.42, 0.004, 0.002, 0.82, honey, 0, 0.02);
            const z = 0.36 + 0.12 * Math.sin(i * 31);
            const paint = [mint, cherry, cream, '#6263ad'][Math.abs(i) % 4];
            for (let j = 0; j < 3; j++)
                drum(
                    x + 0.021 * j,
                    0.021 + j * 0.001,
                    z + 0.044 * j,
                    0.068 / (j + 1),
                    0.003,
                    0.101 / (j + 1),
                    paint,
                    0,
                    0.65,
                );
        }
        pivot.matrix.identity();
        // Palette, paint tubes and faceted paper balls by the feet of the easel.
        const px = -side * 0.88;
        drum(px, -0.347, 0.024, 0.22, 0.022, 0.16, walnut, 0.6, 0, -0.25);
        drum(px, -0.34, 0.026, 0.22, 0.017, 0.16, birch, 0.6, 0, -0.25);
        for (const [i, tint] of [mint, brass, cherry, '#6152bf'].entries())
            jewel(
                px - 0.065 + i * 0.04,
                -0.323 - 0.014 * i,
                0.063,
                0.029,
                0.018,
                0.034,
                tint,
            );
        for (let i = 0; i < 3; i++) {
            const x = side * (0.782 + i * 0.078);
            const y = -0.341 - 0.018 * (i % 2);
            const c = [cherry, mint, brass][i];
            drum(x, y, 0.038, 0.043, 0.094, 0.04, cream, 0, 0, 1.09);
            drum(x, y, 0.039, 0.045, 0.045, 0.041, c, 0, 0, 1.09);
            drum(
                x - 0.05,
                y + 0.027,
                0.04,
                0.027,
                0.026,
                0.026,
                plum,
                0,
                0,
                1.09,
            );
            box(
                x + 0.042,
                y - 0.022,
                0.04,
                0.009,
                0.059,
                0.012,
                honey,
                0,
                0,
                -0.48,
            );
        }
        for (const s of [-1, 1]) {
            const x = side * 0.58 * s;
            drum(x, -0.354, 0, 0.091, 0.005, 0.06, walnut, 0.4);
            for (let i = 0; i < 4; i++)
                box(
                    x + 0.013 * Math.sin(i * 4),
                    -0.317 + 0.012 * Math.cos(i),
                    0.011,
                    0.052,
                    0.045,
                    0.049,
                    cream,
                    i,
                    0.55 * i,
                    i * 0.84,
                );
        }
        if (notebook) {
            const { x, y, w, h } = notebook;
            box(x, y - 0.006, -0.025, w + 0.021, h + 0.029, 0.048, pine);
            box(x, y - 0.003, -0.002, w + 0.009, h + 0.012, 0.009, birch);
            for (let i = -4; i <= 4; i++)
                ring(
                    x + i * w * 0.1,
                    y + h / 2 + 0.009,
                    0.011,
                    0.029,
                    0.051,
                    0.041,
                    brass,
                    0,
                    0.58,
                );
        }
    }

    // One die-cut profile for the marquee, the recess and the hinged leaf.
    const profile = new T.Shape()
        .moveTo(-0.5, 0)
        .lineTo(0.5, 0)
        .lineTo(0.5, 0.62)
        .absellipse(0, 0.62, 0.5, 0.38, 0, Math.PI, false)
        .closePath();
    const arch = shop.batch(
        new T.ExtrudeGeometry(profile, {
            depth: 1,
            bevelEnabled: false,
            curveSegments: 12,
        }),
        8,
    );
    const badge = shop.batch(foldedStar(), 16);
    function wings(open: number) {
        const sill = -0.084;
        arch(0, sill, -0.234, 0.334, 0.382, 0.085, walnut);
        arch(0, sill, -0.151, 0.316, 0.372, 0.026, brass);
        arch(0, sill, -0.127, 0.3, 0.364, 0.014, cherry);
        arch(0, sill, -0.115, 0.257, 0.345, 0.01, cream);
        arch(0, sill, -0.106, 0.249, 0.339, 0.004, ink);
        // A string of bulbs traces the arch and continues down both jambs.
        for (let i = 0; i <= 12; i++) {
            const angle = (i * Math.PI) / 12;
            bulb(
                0.139 * Math.cos(angle),
                0.139 + 0.13 * Math.sin(angle),
                -0.108,
                0.013,
                0.013,
                0.013,
                cream,
            );
        }
        for (const side of [-1, 1]) {
            for (let i = 1; i <= 5; i++)
                bulb(
                    side * 0.139,
                    0.139 - i * 0.036,
                    -0.108,
                    0.013,
                    0.013,
                    0.013,
                    cream,
                );
            enamel(
                side * 0.14,
                sill + 0.019,
                -0.098,
                0.049,
                0.043,
                0.058,
                honey,
            );
            box(side * 0.14, sill + 0.038, -0.095, 0.052, 0.009, 0.057, brass);
        }
        pivot.position.set(-0.119, sill + 0.004, -0.088);
        pivot.rotation.set(0, -open * 1.36, 0);
        pivot.updateMatrix();
        arch(0.119, 0, -0.013, 0.236, 0.326, 0.026, '#154b63');
        arch(0.119, 0.007, 0.012, 0.22, 0.311, 0.007, mint);
        arch(0.119, 0.014, 0.018, 0.204, 0.295, 0.006, '#278d90');
        // A brass porthole and the same folded star as the stage.
        drum(0.119, 0.207, 0.028, 0.143, 0.014, 0.143, ink, half);
        drum(0.119, 0.207, 0.036, 0.122, 0.009, 0.122, '#483871', half);
        ring(0.119, 0.207, 0.043, 0.132, 0.132, 0.105, brass);
        badge(0.119, 0.206, 0.042, 0.049, 0.049, 0.069, '#ffde68', 0, 0, -0.12);
        for (const side of [-1, 1]) {
            enamel(
                0.119 + side * 0.044,
                0.068,
                0.026,
                0.079,
                0.089,
                0.009,
                '#15566a',
            );
            enamel(
                0.119 + side * 0.044,
                0.069,
                0.032,
                0.069,
                0.078,
                0.008,
                mint,
            );
        }
        drum(0.202, 0.126, 0.032, 0.043, 0.014, 0.043, walnut, half);
        jewel(0.202, 0.126, 0.052, 0.035, 0.035, 0.04, brass);
        pivot.matrix.identity();
        for (let i = 0; i < 3; i++) {
            const y = sill - 0.014 - i * 0.018,
                z = -0.11 + i * 0.041,
                w = 0.334 + i * 0.025;
            enamel(0, y, z, w, 0.024, 0.079, wood);
            enamel(0, y + 0.009, z + 0.004, w + 0.005, 0.008, 0.083, brass);
            box(0, y + 0.014, z + 0.005, 0.145, 0.004, 0.086, cherry);
            box(0, y, z + 0.046, 0.145, 0.023, 0.005, cherry);
        }
        // Painted timber gantries and braces frame the open-air theatre.
        for (const s of [-1, 1]) {
            const px = s * camera.aspect * 0.495;
            for (const k of [-1, 1])
                box(px + k * 0.048, 0.02, -0.085, 0.024, 1.09, 0.035, wood);
            for (let i = 0; i < 6; i++) {
                box(px, -0.37 + i * 0.16, -0.082, 0.139, 0.016, 0.045, honey);
                box(
                    px,
                    -0.29 + i * 0.16,
                    -0.073,
                    0.017,
                    0.177,
                    0.023,
                    brass,
                    0,
                    0,
                    i % 2 ? 0.54 : -0.54,
                );
            }
        }
    }

    function easel({ x, y, w, h }: Panel, reveal: boolean) {
        const trim = reveal ? brass : honey;
        box(x, y, -0.041, w + 0.052, h + 0.053, 0.071, walnut, -0.05);
        if (reveal) {
            for (const k of [-1, 1]) {
                box(
                    x + k * (w / 2 + 0.033),
                    y,
                    0,
                    0.022,
                    h + 0.089,
                    0.042,
                    brass,
                );
                box(
                    x,
                    y + k * (h / 2 + 0.033),
                    0,
                    w + 0.089,
                    0.022,
                    0.042,
                    brass,
                );
                for (const j of [-1, 1])
                    jewel(
                        x + k * (w / 2 + 0.032),
                        y + j * (h / 2 + 0.03),
                        0.023,
                        0.043,
                        0.043,
                        0.032,
                        cream,
                    );
            }
        }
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
                trim,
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
                trim,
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

    function painter({ x, y, w, h }: Panel, brush: Brush, reveal: boolean) {
        const feet = y - h / 2;
        drum(x, feet - 0.02, -0.023, w * 1.12, 0.061, w * 0.64, wood, 0.28);
        drum(x, feet + 0.005, -0.017, w * 1.16, 0.025, w * 0.66, brass, 0.28);
        drum(x, feet + 0.017, -0.015, w * 1.06, 0.01, w * 0.59, mint, 0.28);
        // Brush rests in the raised wing. Its tip points toward the canvas.
        pivot.position.set(x + w * (reveal ? 0.27 : 0.39), y - h * 0.11, 0);
        // Keep the bristles outside the live ink, even on a wide sheet.
        const edge = panels[0].x - panels[0].w / 2;
        const reach = T.MathUtils.clamp(
            (edge - pivot.position.x - 0.028) / 0.22,
            0.15,
            0.72,
        );
        pivot.rotation.set(
            0,
            0,
            reveal ? -0.17 : -Math.asin(reach) * (1 - brush.swing * 0.58),
        );
        pivot.updateMatrix();
        drum(0, 0.039, 0, 0.022, 0.205, 0.022, honey);
        drum(0, 0.133, 0, 0.031, 0.051, 0.031, brass);
        jewel(0, 0.176, 0, 0.041, 0.081, 0.038, cream);
        jewel(0, 0.198, 0, 0.034, 0.045, 0.033, brush.color ?? cherry);
        pivot.matrix.identity();
    }

    // Tilt the room around the back of the dais. Return to the label plane
    // for the two freestanding counsel tables and the judge's bench.

    const oak = '#934632',
        dark = '#482032',
        velvet = '#83223e';
    function place(x: number, y: number, z: number, tilt = 0, turn = 0) {
        pivot.position.set(x, y, z);
        pivot.rotation.set(tilt, turn, 0);
        pivot.updateMatrix();
    }
    let cottage: Panel | undefined;
    let receivers: (Panel & { matched: boolean; spy: boolean })[] = [];
    let stageItems: (Panel & { active: boolean })[] = [];
    let paper: Panel | undefined;
    let showRelay = false;
    function house({ x, y, w, h }: Panel) {
        const size = Math.min(w, h) * 0.86;
        pivot.scale.setScalar(size);
        place(x, y - h * 0.39, -size * 0.19, 0.16, -0.25);
        // Slabs of coloured card, with the entrance recessed behind the porch.
        drum(0, 0, 0, 1.35, 0.08, 0.92, walnut);
        drum(0, 0.044, 0, 1.34, 0.04, 0.91, mint);
        box(0, 0.34, 0, 0.84, 0.56, 0.52, '#ee9860');
        for (let i = 0; i < 7; i++) {
            const span = 0.84 - i * 0.113;
            box(0, 0.65 + i * 0.043, 0, span, 0.045, 0.51, brass);
        }
        for (const s of [-1, 1]) {
            box(0.245 * s, 0.79, 0, 0.635, 0.066, 0.7, walnut, 0, 0, -s * 0.64);
            for (let i = 0; i < 5; i++) {
                const a = i * 0.098;
                box(
                    s * (a + 0.064),
                    0.973 - a * 0.75,
                    0,
                    0.155,
                    0.052,
                    0.73,
                    i % 2 ? cherry : '#f86767',
                    0,
                    0,
                    -s * 0.64,
                );
            }
            box(0.397 * s, 0.34, 0.264, 0.05, 0.56, 0.05, walnut);
            box(0.275 * s, 0.36, 0.28, 0.181, 0.22, 0.05, walnut);
            box(0.275 * s, 0.36, 0.31, 0.152, 0.19, 0.015, cream);
            box(0.275 * s, 0.36, 0.32, 0.018, 0.193, 0.018, wood);
            box(0.275 * s, 0.36, 0.32, 0.16, 0.017, 0.018, wood);
            box(0.275 * s, 0.235, 0.32, 0.212, 0.04, 0.092, cherry);
            for (const i of [-1, 0, 1])
                jewel(
                    0.275 * s + 0.055 * i,
                    0.27,
                    0.35,
                    0.069,
                    0.069,
                    0.069,
                    '#5eaa79',
                );
            box(0.137 * s, 0.255, 0.3, 0.035, 0.385, 0.11, wood);
            box(0.15 * s, 0.2, 0.37, 0.045, 0.31, 0.04, cream);
            jewel(0.49 * s, 0.126, 0, 0.24, 0.21, 0.23, '#338e82');
        }
        box(0.307, 0.874, -0.12, 0.105, 0.23, 0.118, wood);
        box(0.307, 0.99, -0.12, 0.14, 0.05, 0.15, cream);
        drum(0, 0.741, 0.28, 0.159, 0.05, 0.159, wood, Math.PI / 2);
        drum(0, 0.741, 0.309, 0.116, 0.016, 0.116, cream, Math.PI / 2);
        box(0, 0.741, 0.321, 0.018, 0.12, 0.02, wood);
        box(0, 0.741, 0.321, 0.12, 0.018, 0.02, wood);
        box(0, 0.247, 0.264, 0.24, 0.38, 0.012, ink);
        box(0, 0.46, 0.34, 0.37, 0.045, 0.21, cherry, 0.21);
        box(0, 0.081, 0.4, 0.36, 0.045, 0.187, honey);
        pivot.scale.setScalar(1);
        pivot.matrix.identity();
    }
    function portraits() {
        const colors = [
            '#fc817c',
            '#62daca',
            '#a996ff',
            '#ffbf58',
            '#79caff',
            '#fa91be',
            '#9cd780',
            '#ff9860',
        ];
        for (const [i, { x, y, w, h, matched }] of receivers.entries()) {
            const d = Math.min(w * 0.8, h * 0.82);
            const trim = matched ? '#ffae22' : colors[i % colors.length];
            const base = -h * 0.31;
            place(x, y, -0.008, 0, -x * 0.09);
            const cy = h * 0.1;
            drum(0, cy, -0.025, d, 0.052, d, plum, Math.PI / 2);
            drum(0, cy, 0, d * 0.96, 0.012, d * 0.96, trim, Math.PI / 2);
            ring(
                0,
                cy,
                0.006,
                d * 0.99,
                d * 0.99,
                0.13,
                matched ? cream : brass,
            );
            ring(0, cy, 0.009, d * 0.8, d * 0.8, 0.055, trim);
            for (let k = -4; k <= 4; k++) {
                const angle = k * 0.43;
                const r = d * 0.043;
                bulb(
                    Math.sin(angle) * d * 0.445,
                    cy + Math.cos(angle) * d * 0.445,
                    0.016,
                    r,
                    r,
                    r,
                    matched ? '#fffbd3' : cream,
                );
            }
            enamel(0, base - 0.009, -0.002, w * 0.96, h * 0.32, 0.04, walnut);
            enamel(
                0,
                base,
                0.012,
                w * 0.95,
                h * 0.31,
                0.023,
                matched ? brass : trim,
            );
            enamel(
                0,
                base,
                0.023,
                w * 0.9,
                h * 0.255,
                0.009,
                matched ? '#502045' : '#fff4d5',
            );
            for (const side of [-1, 1]) {
                const r = d * (matched ? 0.185 : 0.086);
                badge(
                    side * d * 0.49,
                    cy - d * 0.17,
                    0.023,
                    r,
                    r,
                    r,
                    matched ? '#fff589' : trim,
                    0,
                    0,
                    -side * 0.22,
                );
            }
        }
        pivot.matrix.identity();
    }
    function televisions() {
        for (const { x, y, w, h, matched } of receivers) {
            const trim = matched ? '#84ffd5' : '#59d9db';
            place(x, y, -0.012, 0.025, -x * 0.075);
            // Sloped feet, lacquered shell, recessed glass and a tuning dial.
            for (const side of [-1, 1]) {
                enamel(
                    side * w * 0.31,
                    -h * 0.43,
                    -0.02,
                    w * 0.16,
                    h * 0.16,
                    0.04,
                    plum,
                    0,
                    0,
                    side * 0.17,
                );
            }
            enamel(0, 0, -0.021, w, h * 0.91, 0.06, '#152343');
            enamel(
                0,
                h * 0.025,
                0.006,
                w * 0.985,
                h * 0.89,
                0.024,
                matched ? '#ffcb52' : trim,
            );
            enamel(
                -w * 0.058,
                h * 0.025,
                0.018,
                w * 0.815,
                h * 0.79,
                0.016,
                '#182042',
            );
            enamel(
                -w * 0.058,
                h * 0.025,
                0.026,
                w * 0.77,
                h * 0.71,
                0.008,
                matched ? '#14665c' : '#284669',
            );
            const knob = Math.min(w * 0.093, h * 0.18);
            const dx = w * 0.413;
            drum(dx, h * 0.14, 0.021, knob, 0.019, knob, plum, Math.PI / 2);
            ring(dx, h * 0.14, 0.032, knob, knob, knob, brass);
            box(
                dx,
                h * 0.14,
                0.034,
                knob * 0.14,
                knob * 0.63,
                0.006,
                cream,
                0,
                0,
                -0.7,
            );
            for (let k = 0; k < 4; k++)
                enamel(
                    dx,
                    -h * (0.04 + k * 0.053),
                    0.019,
                    w * 0.076,
                    h * 0.025,
                    0.007,
                    '#153f56',
                );
            bulb(
                dx,
                h * 0.31,
                0.021,
                knob * 0.43,
                knob * 0.43,
                knob * 0.43,
                matched ? mint : '#ff7252',
            );
        }
        pivot.matrix.identity();
    }
    const heartShape = new T.Shape()
        .moveTo(0, -0.46)
        .bezierCurveTo(-0.12, -0.33, -0.5, -0.1, -0.5, 0.17)
        .bezierCurveTo(-0.5, 0.46, -0.17, 0.54, 0, 0.32)
        .bezierCurveTo(0.17, 0.54, 0.5, 0.46, 0.5, 0.17)
        .bezierCurveTo(0.5, -0.1, 0.12, -0.33, 0, -0.46);
    const heart = shop.batch(
        new T.ExtrudeGeometry(heartShape, {
            depth: 0.07,
            bevelSize: 0.028,
            bevelThickness: 0.03,
            bevelSegments: 3,
            curveSegments: 18,
        }),
        10,
    );
    let portrait: Panel | undefined;
    function affinity({ x, y, w, h }: Panel) {
        const d = Math.min(w, h);
        place(x, y, 0);
        heart(0, -0.012, -0.066, d * 1.04, d * 1.04, d, '#71204c');
        heart(0, 0, -0.04, d * 1.025, d * 1.025, d, '#ffcc61');
        heart(0, 0, -0.013, d * 0.94, d * 0.94, d, '#fa4675');
        heart(0, 0.005, 0.009, d * 0.83, d * 0.83, d, '#ff88a0');
        for (const s of [-1, 1]) {
            badge(
                s * d * 0.43,
                -d * 0.24,
                0.01,
                d * 0.084,
                d * 0.084,
                0.05,
                brass,
                0,
                0,
                s * 0.19,
            );
            badge(
                s * d * 0.29,
                -d * 0.37,
                0.01,
                d * 0.043,
                d * 0.043,
                0.025,
                cream,
            );
            heart(
                s * d * 0.49,
                d * 0.42,
                0,
                d * 0.12,
                d * 0.12,
                d * 0.13,
                '#ff7194',
                0,
                0,
                -s * 0.3,
            );
        }
        pivot.matrix.identity();
    }
    function suspectFiles() {
        for (const { x, y, w, h, spy } of receivers) {
            place(x, y, -0.013, 0.025, -x * 0.07);
            const tint = spy ? '#f35763' : '#34788a';
            enamel(0, 0, -0.018, w, h * 0.92, 0.038, ink);
            enamel(0, 0, 0.001, w * 0.975, h * 0.9, 0.014, tint);
            box(0, -h * 0.02, 0.009, w * 0.88, h * 0.79, 0.008, '#fff3d4');
            box(
                0,
                h * 0.085,
                0.016,
                w * 0.8,
                h * 0.51,
                0.007,
                spy ? '#ffad86' : '#b4d7d2',
            );
            for (let k = -1; k <= 1; k++)
                box(
                    0,
                    h * (0.08 + k * 0.145),
                    0.021,
                    w * 0.79,
                    0.0025,
                    0.001,
                    spy ? cherry : '#74a8b7',
                );
            enamel(0, h * 0.388, 0.02, w * 0.29, h * 0.12, 0.02, walnut);
            enamel(0, h * 0.41, 0.031, w * 0.23, h * 0.073, 0.01, brass);
        }
        pivot.matrix.identity();
    }
    function displayCases() {
        for (const { x, y, w, h } of stageItems) {
            place(x, y, -0.01, 0, -x * 0.055);
            const crowd = stageItems.length > 4;
            const size = Math.min(w, h);
            enamel(0, 0, -0.02, w, h, 0.05, '#271a41');
            enamel(0, 0, 0, w * 0.97, h * 0.95, 0.012, '#57b5b1');
            enamel(0, 0, 0.01, w * 0.91, h * 0.86, 0.011, '#23345a');
            const cx = crowd ? -w * 0.11 : 0;
            const cy = crowd ? 0 : h * 0.075;
            drum(
                cx,
                cy,
                0.016,
                size * 0.78,
                0.006,
                size * 0.78,
                '#464677',
                half,
            );
            ring(cx, cy, 0.02, size * 0.8, size * 0.8, 0.025, '#816c95');
            for (const s of [-1, 1])
                jewel(s * w * 0.437, h * 0.38, 0.017, 0.01, 0.01, 0.01, brass);
        }
        pivot.matrix.identity();
    }
    function relay() {
        for (const [i, { x, y, w, h, active }] of stageItems.entries()) {
            const next = stageItems[i + 1];
            if (next) {
                const mid = (x + next.x) / 2;
                box(mid, y, -0.024, next.x - x, 0.022, 0.02, walnut);
                box(mid, y, -0.012, next.x - x, 0.009, 0.008, brass);
                jewel(mid, y, 0, 0.026, 0.026, 0.026, cream);
            }
            const d = Math.min(w, h);
            drum(x, y, -0.022, d * 1.14, 0.043, d * 1.14, ink, half);
            drum(x, y, 0.001, d, 0.012, d, active ? brass : '#fff6d8', half);
            ring(x, y, 0.007, d * 1.09, d * 1.09, 0.08, active ? cherry : mint);
            if (active)
                for (let k = 0; k < 12; k++) {
                    const angle = (k * Math.PI) / 6;
                    bulb(
                        x + Math.sin(angle) * d * 0.49,
                        y + Math.cos(angle) * d * 0.49,
                        0.017,
                        0.01,
                        0.01,
                        0.01,
                        cream,
                    );
                }
        }
    }
    function album() {
        for (const { x, y, w, h } of stageItems) {
            place(x, y, -0.01, 0, -x * 0.055);
            enamel(0, -0.007, -0.021, w, h, 0.045, walnut);
            enamel(0, 0, 0, w * 0.98, h * 0.98, 0.017, '#ffedcd');
            enamel(0, h * 0.382, 0.01, w * 0.94, h * 0.19, 0.01, '#28576a');
            for (let k = -2; k <= 2; k++)
                ring(k * w * 0.16, h * 0.502, 0.02, 0.026, 0.037, 0.05, brass);
        }
        pivot.matrix.identity();
    }
    function stationery({ x, y, w, h }: Panel, letter: boolean) {
        const d = Math.min(w, h);
        place(x, y, -0.02, 0.04, -0.16);
        if (letter) {
            enamel(0, 0, -0.02, w, h * 0.84, 0.056, walnut);
            box(0, 0, 0.012, w * 0.96, h * 0.8, 0.02, '#ffe8b7');
            for (const s of [-1, 1]) {
                const angle = Math.atan2(h * 0.38, w * 0.48);
                box(
                    s * w * 0.24,
                    h * 0.15,
                    0.025,
                    Math.hypot(w * 0.48, h * 0.38),
                    0.009,
                    0.008,
                    honey,
                    0,
                    0,
                    s * angle,
                );
                box(
                    s * w * 0.29,
                    -h * 0.26,
                    0.024,
                    w * 0.44,
                    0.005,
                    0.006,
                    honey,
                    0,
                    0,
                    -s * angle,
                );
            }
            drum(0, -h * 0.05, 0.037, d * 0.33, 0.028, d * 0.33, cherry, half);
            ring(0, -h * 0.05, 0.052, d * 0.3, d * 0.3, 0.05, '#a92855');
            badge(0, -h * 0.05, 0.06, d * 0.105, d * 0.105, 0.042, brass);
        } else {
            enamel(0, 0, -0.019, w * 0.84, h, 0.048, '#1d6773');
            box(0, 0, 0.01, w * 0.75, h * 0.9, 0.023, '#fff6d2');
            for (let i = -2; i <= 2; i++) {
                ring(
                    -w * 0.376,
                    i * h * 0.16,
                    0.024,
                    0.044,
                    0.026,
                    0.05,
                    brass,
                );
                box(0, i * h * 0.15, 0.023, w * 0.56, 0.004, 0.002, '#a6b1c2');
            }
            box(w * 0.29, 0, 0.044, 0.03, h * 0.96, 0.03, brass, 0, 0, -0.43);
            box(
                w * 0.29 + h * 0.2,
                h * 0.43,
                0.044,
                0.032,
                0.036,
                0.032,
                cherry,
                0,
                0,
                -0.43,
            );
            box(
                w * 0.29 - h * 0.21,
                -h * 0.46,
                0.044,
                0.014,
                0.03,
                0.014,
                ink,
                0,
                0,
                -0.43,
            );
        }
        for (const s of [-1, 1]) {
            badge(
                s * w * 0.71,
                s * h * 0.21,
                0.01,
                0.042,
                0.042,
                0.04,
                brass,
                0,
                0,
                s * 0.23,
            );
            badge(s * w * 0.85, -s * h * 0.12, 0, 0.022, 0.022, 0.025, cream);
        }
        pivot.matrix.identity();
    }
    function bluffCards({ x, y, w, h }: Panel) {
        const d = Math.min(h, 0.15);
        for (const s of [-1, 1]) {
            for (let i = 0; i < 2; i++) {
                pivot.position.set(
                    x + s * (w / 2 + d * (0.8 - i * 0.36)),
                    y + d * (0.11 - i * 0.13),
                    -0.04 + i * 0.028,
                );
                pivot.rotation.set(0.05, -s * 0.16, -s * (0.55 - i * 0.36));
                pivot.updateMatrix();
                enamel(0, -0.006, -0.01, d, d * 1.35, 0.025, ink);
                enamel(0, 0, 0.005, d, d * 1.35, 0.014, cream);
                enamel(
                    0,
                    0,
                    0.014,
                    d * 0.86,
                    d * 1.21,
                    0.008,
                    i ? cherry : mint,
                );
                if (i) badge(0, 0, 0.021, d * 0.31, d * 0.31, 0.04, brass);
            }
        }
        pivot.matrix.identity();
    }
    function faceoff() {
        for (const [i, { x, y, w, h }] of stageItems.entries()) {
            const d = Math.min(w, h) * 1.12;
            const tint = i ? mint : '#ff7993';
            drum(x, y, -0.023, d, 0.042, d, plum, half);
            ring(x, y, 0, d, d, 0.13, tint);
            for (let k = -4; k <= 4; k++) {
                const a = k * 0.52;
                bulb(
                    x + d * 0.45 * Math.sin(a),
                    y + d * 0.45 * Math.cos(a),
                    0.015,
                    0.009,
                    0.009,
                    0.009,
                    cream,
                );
            }
        }
    }
    function courtroom() {
        const span = camera.aspect / 2;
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
            const x = s * span * 0.762;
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
            // Stained glass insets and bookcases recessed between columns.
            for (let j = 0; j < 4; j++) {
                for (const k of [-1, 1])
                    box(
                        x + k * 0.108,
                        0.278 + j * 0.157,
                        0.056,
                        0.064,
                        0.136,
                        0.011,
                        [mint, '#ffb758', '#d37771', '#6282b3'][
                            (j + (k + 1)) % 4
                        ],
                    );
                box(
                    x,
                    0.274 + j * 0.157,
                    0.072,
                    0.054,
                    0.054,
                    0.009,
                    brass,
                    0,
                    0,
                    0.785,
                );
            }
            const shelf = s * span * 0.99;
            box(shelf, 0.405, 0.198, 0.238, 0.524, 0.116, dark);
            for (let j = 0; j < 4; j++) {
                const y = 0.18 + 0.115 * j;
                box(shelf, y, 0.251, 0.24, 0.016, 0.105, honey);
                for (let k = 0; k < 6; k++) {
                    const h = 0.065 + 0.009 * ((k + j) % 4);
                    box(
                        shelf + (k - 2.5) * 0.032,
                        y + h / 2 + 0.009,
                        0.257,
                        0.027,
                        h,
                        0.061,
                        [velvet, '#397679', honey, '#5e3a58'][(k + j) % 4],
                        0,
                        0,
                        k === 5 ? -0.11 : 0,
                    );
                    box(
                        shelf + (k - 2.5) * 0.032,
                        y + 0.026,
                        0.29,
                        0.028,
                        0.006,
                        0.008,
                        brass,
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
        for (let i = 0; i < 3; i++) {
            const z = 0.55 - i * 0.045;
            box(0, 0.066 + i * 0.045, z, 0.63 - i * 0.06, 0.047, 0.12, wood);
            box(0, 0.09 + i * 0.045, z, 0.64 - i * 0.06, 0.009, 0.126, brass);
            box(0, 0.092 + i * 0.045, z, 0.39, 0.009, 0.127, velvet);
        }
        // Plummo feather crest, above the hanging case file.
        drum(0, 0.708, 0.065, 0.184, 0.05, 0.184, brass, half);
        drum(0, 0.708, 0.096, 0.161, 0.024, 0.161, velvet, half);
        for (let j = -1; j <= 1; j++)
            jewel(
                j * 0.034,
                0.722 - 0.022 * Math.abs(j),
                0.12,
                0.041,
                0.091,
                0.032,
                cream,
                0,
                0,
                -j * 0.62,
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
        pivot.matrix.identity();
    }
    function court(
        focus: number,
        tilt: number,
        strike: number,
        reveal: boolean,
    ) {
        pivot.position.set(0.061, 0.081, -0.029);
        pivot.rotation.set(0.24, 0, 0.42 + 0.99 * strike);
        pivot.updateMatrix();
        drum(0.06, 0, 0, 0.014, 0.143, 0.014, honey, 0, 0, half);
        drum(0.117, 0, 0, 0.044, 0.075, 0.044, dark);
        for (const k of [-1, 1])
            drum(0.117, k * 0.024, 0, 0.047, 0.009, 0.047, brass);
        place(0, -0.065, 0.016);
        pivot.scale.setScalar(0.68);
        pivot.updateMatrix();
        // Suspended scales tip toward the speaker, then the winning side.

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
            const mic = (i === 0 ? 1 : -1) * w * 0.36;
            const led = lit && !reveal ? mint : wood;
            drum(mic, h / 2 + 0.03, 0, 0.059, 0.012, 0.05, ink);
            drum(
                mic,
                h / 2 + 0.068,
                0,
                0.008,
                0.077,
                0.009,
                brass,
                0,
                0,
                i === 0 ? -0.26 : 0.26,
            );
            jewel(
                mic,
                h / 2 + 0.105,
                0,
                0.032,
                0.05,
                0.031,
                ink,
                0,
                0,
                i === 0 ? -0.6 : 0.6,
            );
            bulb(mic, h / 2 + 0.099, 0.014, 0.027, 0.009, 0.011, led);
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
    let balance = 0,
        lastCourt = 0,
        verdictAt: number | undefined;
    let entrance = 0,
        previous: string | undefined;
    function layout(root: Element, width: number, height: number) {
        shop.invalidate();
        function measure(el: Element): Panel {
            const b = el.getBoundingClientRect();
            return {
                x: (b.left + b.width / 2 - width / 2) / height,
                y: (height / 2 - b.top - b.height / 2) / height,
                w: b.width / height,
                h: b.height / height,
            };
        }
        function locate(selector: string) {
            const node = root.querySelector(selector);
            return node?.clientWidth ? measure(node) : undefined;
        }
        sign = locate('.tribunal-question, .game-question, .bluff-wait h2');
        correct = locate('.game-choice.correct');
        cottage = locate('.mini-house-stage');
        receivers = Array.from(
            root.querySelectorAll('.connection-seat, .social-card'),
            (el) => ({
                ...measure(el),
                matched: el.matches('.is-match, .leader'),
                spy: el.matches('.spy'),
            }),
        );
        stageItems = Array.from(
            root.querySelectorAll(
                '.mini-cast-member, .relay span, .chain-strip article, .faceoff:not(.crowd) figure > svg',
            ),
            (el) => ({
                ...measure(el),
                active: el.classList.contains('active'),
            }),
        );
        showRelay = !!root.querySelector('.chain-stage .relay');
        portrait = locate('.affinity-portrait');
        paper = locate('.secret-paper');
        clock = locate('.game-timer');
        notebook = locate('.drawing-guesses');
        seats = Array.from(
            root.querySelectorAll('.player-character > .relative'),
            measure,
        );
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
        brush: Brush,
        arriving: boolean,
        winners: readonly number[],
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
            shop.invalidate();
            previous = set;
            entrance = t;
        }
        const open = t ? T.MathUtils.smoothstep(t - entrance, 0, 0.68) : 1;
        front.scale.setScalar(scale);
        const easelVisible = set === 'drawing' && panels.length > 0;
        const inCourt = set === 'tribunal' && panels.length === 2;
        shop.begin(() => {
            if (music || isQuiz) studio(music);
            if (winners.length) ceremony();
            if (easelVisible) {
                atelier();
                if (panels[0].w) easel(panels[0], reveal);
            }
            if (inCourt) courtroom();
            if (set === 'mini_games' && cottage) house(cottage);
            if (set === 'connection') televisions();
            if (set === 'social') portraits();
            if (set === 'affinity' && portrait) affinity(portrait);
            if (sign && set === 'bluff') bluffCards(sign);
            if (set === 'impostor') suspectFiles();
            if (set === 'mini_games' && stageItems.length) displayCases();
            if (set === 'chain' && stageItems.length) {
                if (showRelay) relay();
                else album();
            }
            if (paper && (set === 'mini_games' || set === 'confession'))
                stationery(paper, set === 'confession');
            if (set === 'duel' && stageItems.length) {
                faceoff();
                for (const { x, y, w } of desks)
                    badge(x, y + 0.107, 0, w * 0.18, w * 0.18, 0.04, brass);
            }
            if (sign && (isQuiz || music || set === 'tribunal'))
                hanging(sign, set === 'tribunal');
            if (set === 'drawing' || set === 'tribunal')
                for (const seat of seats) {
                    const { w, h } = seat;
                    const z = 0.42,
                        ratio = 1 - (z * scale) / 1.94;
                    const x = seat.x * ratio,
                        y = (seat.y - h * 0.38) * ratio;

                    const d = Math.min(w, h) * ratio;
                    drum(
                        x,
                        y - 0.009,
                        z,
                        d * 1.22,
                        0.018,
                        d * 0.79,
                        walnut,
                        0.39,
                    );
                    drum(x, y, z, d * 1.21, 0.012, d * 0.78, brass, 0.39);
                    drum(
                        x,
                        y + 0.004,
                        z,
                        d * 1.04,
                        0.008,
                        d * 0.68,
                        set === 'drawing' ? mint : wood,
                        0.39,
                    );
                }
        });
        if (easelVisible && artist?.w) painter(artist, brush, reveal);
        if (inCourt) {
            const target = focus === 0 ? 0.19 : focus === 1 ? -0.19 : 0;
            if (reveal) verdictAt ??= t;
            else verdictAt = undefined;
            balance = t
                ? T.MathUtils.lerp(
                      balance,
                      target,
                      1 - Math.exp(-7 * Math.min(0.07, t - lastCourt)),
                  )
                : target;
            lastCourt = t;
            const strike =
                t && verdictAt !== undefined
                    ? Math.sin(
                          Math.PI *
                              T.MathUtils.smoothstep(t - verdictAt, 0, 0.53),
                      )
                    : 0;
            court(focus, balance, strike, reveal);
        } else {
            verdictAt = undefined;
            balance = 0;
        }
        if ((!set || set === 'forest') && !winners.length) {
            if (!sign && seats.length)
                wings(
                    arriving && t
                        ? Math.sin(Math.PI * Math.min(1, elapsed / 1.65))
                        : 0,
                );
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

        if (correct && reveal && (isQuiz || music)) {
            const { x, y, w, h } = correct;
            for (const k of [-1, 1])
                for (let i = -4; i <= 4; i++)
                    bulb(
                        x + w * i * 0.1,
                        y + k * (h / 2 + 0.006),
                        0,
                        0.012,
                        0.012,
                        0.012,
                        cream,
                    );
        }
        if (
            clock &&
            (isQuiz || music || set === 'drawing' || set === 'tribunal')
        )
            watchFace(clock, light);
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
        for (const winner of winners) {
            const fall =
                celebrating && t
                    ? 1 - T.MathUtils.smoothstep(elapsed, 0.77, 1.37)
                    : 0;
            // Settle just above the crest, below the congratulations line.
            const cy = 0.208 + fall * 0.024;
            if (fall === 1) continue;
            pivot.position.set(winner, cy, 0);
            pivot.scale.setScalar(1 - fall);
            pivot.rotation.set(0, 0, 0);
            pivot.updateMatrix();
            drum(0, 0, 0, 0.102, 0.017, 0.095, brass, 0.19);
            drum(0, -0.005, 0, 0.106, 0.006, 0.098, cream, 0.19);
            for (let i = 0; i < 10; i++) {
                const a = (i * Math.PI) / 5 + fall * 2;
                const h = i % 2 ? 0.028 : 0.045;
                const x = Math.sin(a) * 0.043,
                    z = Math.cos(a) * 0.041;
                enamel(
                    x,
                    h / 2 - z * 0.18,
                    z,
                    0.024,
                    h,
                    0.011,
                    brass,
                    0.21,
                    a,
                    -0.12 * Math.sin(a),
                );
                jewel(x, h - z * 0.18, z, 0.014, 0.014, 0.014, cream);
            }
            jewel(0, 0, 0.052, 0.017, 0.02, 0.013, cherry);
            pivot.scale.setScalar(1);
            pivot.matrix.identity();
        }
        shop.end();
        return isQuiz || music || easelVisible || inCourt;
    }
    return { layout, draw, dispose: shop.dispose };
}

export type Brush = { swing: number; color?: string };

export type InstrumentState = {
    set?: string;
    seconds: number;
    track: number;
    focus: number;
    brush: Brush;
    arriving: boolean;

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
