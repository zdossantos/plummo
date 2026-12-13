import { footlights, instruments, type InstrumentState } from './studioSet';
import * as T from 'three';

const lobbyHeight = 0.153;
const quarter = Math.PI / 2;
const gold = '#ffcb65',
    ivory = '#fff2be';
const palettes = [
    // dusk, horizon, distant hills, foothills, foliage, boards
    ['#35205f', '#ffa3c8', '#ae78bc', '#81559b', '#338884', '#c988ae'],
    ['#873b8c', '#ffc37e', '#e5767f', '#c95170', '#ff9063', '#ea9980'],
    ['#261849', '#ad89ee', '#8263ca', '#553b9c', '#a979d7', '#9667be'],
    ['#154783', '#95efe0', '#55b8cc', '#237ca6', '#24b4ab', '#63b6ba'],
];

function disc(n = 32) {
    return Array.from(
        { length: n },
        (_, i) =>
            new T.Vector2(
                Math.cos((i * 4 * quarter) / n),
                Math.sin((i * 4 * quarter) / n),
            ),
    );
}
const circle = disc();
const star = disc(10).map((p, i) =>
    p
        .rotateAround(new T.Vector2(), Math.PI / 10)
        .multiplyScalar(i % 2 ? 0.46 : 1),
);
const cloud = new T.Shape()
    .moveTo(-1, 0)
    .bezierCurveTo(-1, 0.36, -0.67, 0.51, -0.47, 0.38)
    .bezierCurveTo(-0.31, 1, 0.4, 0.92, 0.44, 0.49)
    .bezierCurveTo(0.83, 0.63, 1.26, 0.08, 0.84, 0)
    .bezierCurveTo(0.58, -0.06, -0.93, -0.12, -1, 0)
    .getPoints(8);
const pine = new T.Shape()
    .moveTo(0, 1)
    .bezierCurveTo(-0.16, 0.94, -0.44, 0.34, -0.67, 0.19)
    .bezierCurveTo(-0.8, 0, -0.35, -0.1, 0, 0.03)
    .bezierCurveTo(0.35, -0.1, 0.8, 0, 0.67, 0.19)
    .bezierCurveTo(0.44, 0.34, 0.16, 0.94, 0, 1)
    .getPoints(6);
const crescent = new T.Shape()
    .moveTo(-0.43, 0.93)
    .bezierCurveTo(0.88, 1.28, 1.55, -0.56, 0.36, -0.92)
    .bezierCurveTo(-0.47, -1.25, -1.15, -0.6, -0.93, 0.19)
    .bezierCurveTo(-0.25, -0.64, 0.55, 0.49, -0.43, 0.93)
    .getPoints(12);

// Bake the static paper cuts into one indexed mesh per backdrop. Distances
// are in stage units, with the camera at +Z.
function scenery(index: number) {
    const [night, dawn, far, near, accent, floor] = palettes[index];
    const base = index === 0 ? lobbyHeight : 0;
    const xyz: number[] = [],
        rgb: number[] = [],
        uv: number[] = [],
        indices: number[] = [];
    function point(x: number, y: number, z: number, c: T.Color) {
        xyz.push(x, y, z);
        rgb.push(c.r, c.g, c.b);
        uv.push(x * 2 + z, y * 2 + z * 2);
    }
    function strip(rows: number[][], colors: string[]) {
        const start = xyz.length / 3;
        rows.forEach(([x, y, z], i) => {
            point(x, y, z, new T.Color(colors[i % colors.length]));
            const a = start + i;
            if (i >= 3 && i % 2) indices.push(a - 3, a - 2, a, a - 3, a, a - 1);
        });
    }
    function cut(
        path: T.Vector2[],
        x: number,
        y: number,
        z: number,
        w: number,
        h: number,
        paint: string,
        depth = 0.035,
        angle = 0,
    ) {
        const c = new T.Color(paint),
            rim = c.clone().lerp(new T.Color('#421b43'), 0.67);
        const start = xyz.length / 3;
        const dx = Math.cos(angle),
            dz = Math.sin(angle);
        // Keep the slight scissor wobble identical on the front and back faces.
        if (path.length > 8)
            path = path.map((p, i) =>
                p.clone().multiplyScalar(1 + 0.007 * Math.sin(i * 15 + x * 42)),
            );
        const faces = T.ShapeUtils.triangulateShape(path, []);
        const count = path.length;
        // The fold line and edge catch more light on the upper left.
        const bevel = Math.abs(w) > 0.045 && depth > 0.02;
        for (const d of [0, -depth]) {
            for (const p of path)
                point(
                    x + p.x * w * dx + d * dz,
                    y + p.y * h,
                    z - p.x * w * dz + d * dx,
                    d
                        ? rim
                        : c
                              .clone()
                              .multiplyScalar(
                                  (paint === gold ? 1.12 : 0.74) +
                                      0.32 * p.y -
                                      0.15 * p.x,
                              ),
                );
            const offset = xyz.length / 3 - count;
            for (const [a, b, k] of faces)
                indices.push(offset + a, offset + b, offset + k);
        }
        for (let i = 0; i < count; i++) {
            const a = start + i,
                b = start + ((i + 1) % count);
            indices.push(a, b, a + count, b, b + count, a + count);
            if (bevel) {
                const p = path[i];
                const k = start + 2 * count + i;
                const l = start + 2 * count + ((i + 1) % count);
                const highlight = paint === gold ? ivory : '#ffdcb3';
                point(
                    x + p.x * w * dx + 0.003 * dz,
                    y + p.y * h + 0.008,
                    z - p.x * w * dz - 0.007 * dx,
                    new T.Color(highlight),
                );
                indices.push(a, b, k, b, k, l);
            }
        }
    }
    const rect = [
        [-1, 0],
        [1, 0],
        [1, 1],
        [-1, 1],
    ].map(([x, y]) => new T.Vector2(x, y));
    // Two facing leaves of the pop-up book. A gilded spine marks each seam.
    for (const side of [-1, 1]) {
        const wall = [];
        for (const [y, l] of [
            [0, 1.52],
            [0.37, 1.52],
            [0.89, 1.52],
            [1.54, 1.47],
            [1.59, 1.41],
        ]) {
            wall.push([0, y, 0.01], [side * l, y, l + 0.01]);
        }
        strip(wall, [
            far,
            far,
            dawn,
            dawn,
            night,
            night,
            night,
            night,
            gold,
            gold,
        ]);
        for (let i = 0; i < 26; i++) {
            const z = 0.09 + 1.32 * ((i * 0.618) % 1);
            const y = 0.53 + 0.95 * ((i * 0.357) % 1);
            const size = 0.004 + (i % 3) * 0.005;
            cut(
                i % 3 ? disc(5) : star,
                side * (z - 0.016),
                y,
                z,
                size,
                size,
                ivory,
                0.004,
                (-side * quarter) / 2,
            );
        }
    }
    // The curved fascia is made of stacked paper rings, with a row of footlights.
    const rings: [number, number, string][] = [
        [2.18, -0.34, '#391938'],
        [2.26, -0.29, gold],
        [2.26, -0.26, '#903058'],
        [2.24, -0.24, '#57254d'],
        [2.24, -0.09, '#922f56'],
        [2.27, -0.075, gold],
        [2.27, -0.04, ivory],
        [2.25, -0.015, '#9b4865'],
        [2.23, 0, gold],
        [2.2, 0, floor],
        [2.14, 0, floor],
        [2.13, 0, ivory],
        [2.12, 0, floor],
        [1.62, 0, floor],
        [1.2, 0, near],
        [0, 0, night],
    ];
    if (index === 0) {
        // A raised apron keeps the whole cast in front of the forest.
        for (const row of rings) row[1] += lobbyHeight;
        rings.unshift([2.17, -0.34, '#391938']);
    }
    for (let j = 1; j < rings.length; j++) {
        const rows = [];
        for (let i = -32; i <= 32; i++) {
            const a = (i * quarter) / 64;
            for (const [r, y] of [rings[j - 1], rings[j]])
                rows.push([r * Math.sin(a), y, r * Math.cos(a)]);
        }
        strip(rows, [rings[j - 1][2], rings[j][2]]);
    }
    for (let i = -9; i <= 9; i++) {
        const a = (i * quarter) / 19;
        cut(
            i % 2 ? disc(12) : star,
            2.26 * Math.sin(a),
            base - 0.166,
            2.26 * Math.cos(a),
            0.045,
            0.045,
            ivory,
            0.026,
            a,
        );
    }
    // Rolling silhouettes overlap in depth; the lower scallops hide their feet.
    for (let j = 0; j < 3; j++) {
        const z = 1.02 + 0.14 * j,
            path = [new T.Vector2(-1, 0)];
        for (let k = 0; k <= 64; k++) {
            const x = k / 32 - 1;
            const y =
                0.32 +
                base * 0.82 -
                0.088 * j +
                0.22 * x * x +
                0.06 * Math.sin(x * 9 + j * 4 + index) +
                0.03 * Math.cos(x * 16 + j);
            path.push(new T.Vector2(x, y * (1 - 0.88 * Math.pow(x, 12))));
        }
        path.push(new T.Vector2(1, 0));
        cut(path, 0, 0, z, z - 0.065, 1, [far, near, accent][j]);
    }
    for (const s of [-1, 1]) {
        cut(cloud, s * 0.84, s < 0 ? 0.77 : 0.62, 1.17, 0.23, 0.17, '#ffd3cf');
        cut(cloud, s * 0.97, s < 0 ? 0.81 : 0.66, 1.26, 0.16, 0.14, '#fff0d6');
        cut(cloud, s * 0.52, s < 0 ? 0.58 : 0.51, 1.06, 0.12, 0.1, '#ffbace');
        for (let i = 0; i < 7; i++) {
            const x = s * (0.78 + 0.08 * i),
                z = 1.37 + 0.022 * i;

            const radius = 0.105 + 0.062 * Math.cos(i * 2.7);
            cut(
                circle,
                x,
                base + 0.064,
                z,
                radius,
                radius,
                [near, accent, far][i % 3],
            );
            if (i % 2 === 1) {
                for (let l = 0; l < 5; l++)
                    cut(
                        disc(10),
                        x + 0.04 * Math.sin(l * 2.513),
                        base + radius + 0.04 * Math.cos(l * 2.513),
                        z + 0.04,
                        0.031,
                        0.032,
                        '#ff709a',
                        0.017,
                    );
                cut(
                    disc(10),
                    x,
                    base + radius,
                    z + 0.051,
                    0.023,
                    0.023,
                    gold,
                    0.013,
                );
            }
        }
        for (let i = 0; i < 3; i++) {
            const x = s * (0.88 + i * 0.174),
                z = 1.38 + i * 0.09,
                h = [0.36, 0.64, 0.49][i];
            if (index === 0) {
                cut(rect, x, 0, z, 0.037, 0.24, '#874351');
                for (let l = 0; l < 3; l++)
                    cut(
                        pine,
                        x,
                        base * 0.8 + 0.09 + h * l * 0.205,
                        z + 0.035 * l,
                        h * (0.45 - 0.055 * l),
                        h * 0.51,
                        ['#226170', '#45a38e', '#87d5ad'][l],
                    );
            } else if (index === 2) {
                cut(rect, x, 0, z, 0.009, h, gold);
                cut(star, x, h, z + 0.03, 0.115, 0.115, i === 1 ? ivory : gold);
            } else if (index === 1) {
                cut(rect, x, 0, z, 0.013, h, '#8e3455');
                cut(
                    circle,
                    x,
                    h,
                    z + 0.03,
                    0.135,
                    0.17,
                    i === 1 ? '#ffcd68' : '#ff7081',
                );
                cut(circle, x, h, z + 0.04, 0.063, 0.17, ivory, 0.008);
                cut(rect, x, h - 0.25, z + 0.02, 0.05, 0.062, '#9c4a4b');
            } else {
                cut(rect, x, 0, z, 0.009, h, ivory);
                cut(
                    [
                        new T.Vector2(0, 1),
                        new T.Vector2(0.97, 0),
                        new T.Vector2(0, 0),
                    ],
                    x,
                    0.16,
                    z + 0.02,
                    s * 0.18,
                    h - 0.14,
                    '#fff5cd',
                );
                cut(cloud, x, 0.16, z + 0.05, 0.19, -0.13, '#ed657f');
            }
        }
    }
    // Crossbar for the hanging wires, with gilt end caps.
    cut(rect, 0, 1.425, 1.39, 1.37, 0.042, '#9b4865', 0.045);
    cut(rect, 0, 1.452, 1.402, 1.37, 0.014, gold, 0.04);
    for (const s of [-1, 1])
        cut(circle, 1.355 * s, 1.45, 1.412, 0.048, 0.048, ivory);
    function geometry() {
        const geometry = new T.BufferGeometry();
        geometry.setIndex(indices);
        for (const [name, data, size] of [
            ['position', xyz, 3],
            ['color', rgb, 3],
            ['uv', uv, 2],
        ] as const)
            geometry.setAttribute(
                name,
                new T.Float32BufferAttribute(data, size),
            );
        return geometry;
    }

    // Hanging paper mobiles cast a silhouette against the sky.
    for (const [x, y, z, size] of [
        [0.62, 0.802, 1.37, 0.142],
        [-0.69, 0.878, 1.38, 0.096],
        [-0.51, 0.83, 1.37, 0.058],
        [0.397, 0.71, 1.37, 0.056],
        [0.9, 1.04, 1.39, 0.06],
    ]) {
        cut(rect, x, y, z, 0.003, 1.445 - y, gold, 0.006);
        cut(
            size > 0.12 ? [crescent, circle, star, circle][index] : star,
            x,
            y,
            z + 0.03,
            size,
            size,
            gold,
            0.044,
        );
    }
    return geometry();
}

export function turntable(grain: T.Texture, shadow: T.Material) {
    const world = new T.Scene(),
        camera = new T.PerspectiveCamera(30, 1, 0.05, 30);
    world.add(camera);
    camera.position.set(0, 1.47, 3.92);
    camera.lookAt(0, 0.39, 1.6);
    const key = new T.DirectionalLight('#fff1cf', 2.2);
    key.position.set(-4, 7, 3);
    world.add(key, new T.HemisphereLight('#ffeace', '#ba6993', 1.55));
    const lights = footlights(camera, grain);
    const rig = instruments(world, grain, shadow);
    const material = new T.MeshBasicMaterial({
        map: grain,
        vertexColors: true,
        side: T.DoubleSide,
    });

    const sets = palettes.map((_, i) => {
        const set = new T.Mesh(scenery(i), material);
        set.visible = i === 0;
        world.add(set);
        return set;
    });
    let current = 0;
    return {
        layout: lights.layout,
        change(index: number) {
            sets[current].visible = false;
            current = index;
            sets[current].visible = true;
        },
        // Intersect the resting camera ray through the SVG feet with the deck.
        mount(
            body: T.Mesh,
            shade: T.Mesh,
            x: number,
            bottom: number,
            r: number,
            height: number,
        ) {
            const tan = -Math.tan(camera.rotation.x),
                cos = 1 / Math.sqrt(1 + tan * tan);
            const focal = height / (2 * Math.tan(Math.PI / 12));
            const deck = current === 0 ? lobbyHeight : 0;
            const depth =
                (camera.position.y - deck) / (cos * (tan - bottom / focal));
            const scale = depth / focal;
            body.position.set(
                x * scale,
                deck + 0.002,
                camera.position.z - depth * cos * (1 + (tan * bottom) / focal),
            );
            body.scale.set(r * scale, 0.001, r * scale);
            shade.position.copy(body.position);
            shade.rotation.x = -quarter;
            shade.scale.setScalar(2.94 * r * scale);
            sets[current].add(body, shade);
            return scale;
        },
        draw(
            renderer: T.WebGLRenderer,
            aspect: number,
            t: number,
            state: InstrumentState,
            winners: readonly number[],
            elapsed: number,
            celebrating: boolean,
        ) {
            if (camera.aspect !== aspect) {
                camera.aspect = aspect;
                camera.updateProjectionMatrix();
            }
            rig.draw(state, aspect, t);
            const indoor = lights.draw(
                t,
                state.set,
                state.reveal,
                state.seconds,
                state.focus,
                state.brush,
                state.arriving,
                winners,
                elapsed,
                celebrating,
            );
            sets[current].visible = !indoor;
            renderer.render(world, camera);
        },
        dispose() {
            rig.dispose();
            lights.dispose();
            sets.forEach((set) => set.geometry.dispose());
            material.dispose();
        },
    };
}
