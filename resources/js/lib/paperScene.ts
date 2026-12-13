import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Cue, Mode } from './theatre';

// Paper cut-outs are authored in a 1920 × 1080 design space.
export function createScene(
    canvas: HTMLCanvasElement,
    context: WebGL2RenderingContext,
) {
    const renderer = new T.WebGLRenderer({ canvas, context }),
        scene = new T.Scene(),
        camera = new T.PerspectiveCamera(33.39849, 16 / 9, 10, 7000);
    const sun = new T.DirectionalLight(0xffeed9, 2.1);
    sun.position.set(-850, 1450, 1250);
    scene.add(sun, new T.HemisphereLight(0xfff6ff, 0xd3adff, 1.72));
    let seed = 54321;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    function texture(
        n: number,
        paint: (c: CanvasRenderingContext2D, n: number) => void,
    ) {
        const c = document.createElement('canvas');
        c.width = c.height = n;
        paint(c.getContext('2d')!, n);
        const t = new T.CanvasTexture(c);
        t.colorSpace = T.SRGBColorSpace;
        return t;
    }
    function grain(ctx: CanvasRenderingContext2D, n: number) {
        const d = ctx.getImageData(0, 0, n, n);
        for (let i = 0; i < d.data.length; i += 4) {
            const a = (rand() - 0.5) * 17;
            for (let j = 0; j < 3; j++) d.data[i + j] += a;
        }
        ctx.putImageData(d, 0, 0);
    }
    const paper = texture(512, (c, n) => {
        c.fillStyle = '#eee';
        c.fillRect(0, 0, n, n);
        grain(c, n);
    });
    paper.wrapS = paper.wrapT = T.RepeatWrapping;
    paper.repeat.set(1 / 330, 1 / 330);
    const sky = texture(512, (c, n) => {
        const g = c.createLinearGradient(0, 60, 0, 328);
        ['#211344', '#4c3082', '#9554ae', '#ffb3af'].forEach((v, i) =>
            g.addColorStop(i / 3, v),
        );
        c.fillStyle = g;
        c.fillRect(0, 0, n, n);
        grain(c, n);
        c.fillStyle = '#ffedbd';
        for (let i = 0; i < 130; i++) {
            c.beginPath();
            c.arc(
                rand() * n,
                85 + rand() * 150,
                rand() * 0.5 + 0.35,
                0,
                Math.PI * 2,
            );
            c.fill();
        }
    });
    function mesh(
        geo: T.BufferGeometry,
        mat: T.Material,
        parent: T.Object3D,
        x: number,
        y: number,
        z: number,
    ) {
        const m = new T.Mesh(geo, mat);
        parent.add(m);
        m.position.set(x, y, z);
        return m;
    }
    mesh(
        new T.PlaneGeometry(6500, 3300),
        new T.MeshBasicMaterial({ map: sky }),
        scene,
        0,
        0,
        -1700,
    );
    function group(
        x: number,
        y: number,
        z: number,
        parent: T.Object3D = scene,
    ) {
        const g = new T.Group();
        parent.add(g);
        g.position.set(x, y, z);
        return g;
    }
    function at(x: number, y: number, z: number) {
        const k = 1 - z / 1800,
            g = group((x - 960) * k, (540 - y) * k, z);
        g.scale.setScalar(k);
        return g;
    }
    const card = new T.MeshLambertMaterial({ map: paper, vertexColors: true });
    function cut(
        parent: T.Object3D,
        s: T.Shape,
        color: string,
        x = 0,
        y = 0,
        z = 0,
        d = 13,
        bevel = 2,
    ) {
        const geometry = new T.ExtrudeGeometry(s, {
            depth: d,
            bevelThickness: bevel,
            bevelSize: bevel,
            bevelSegments: 1,
            curveSegments: 5,
        });
        const colors = new T.BufferAttribute(
            new Float32Array(geometry.attributes.position.count * 3),
            3,
        );
        const tint = new T.Color(color);
        for (let i = 0; i < colors.count; i++)
            colors.setXYZ(i, tint.r, tint.g, tint.b);
        geometry.setAttribute('color', colors);
        return mesh(geometry, card, parent, x, y, z);
    }
    function poly(points: number[][]) {
        const s = new T.Shape();
        points.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
        s.closePath();
        return s;
    }
    function disk(r: number) {
        const s = new T.Shape();
        s.absarc(0, 0, r, 0, Math.PI * 2);
        return s;
    }
    cut(
        scene,
        poly([
            [-3000, -1350],
            [3000, -1350],
            [3000, 1900],
            [-3000, 1900],
        ]),
        '#c090da',
        0,
        -340,
        0,
        20,
    ).rotation.x = -Math.PI / 2;
    const light = new T.PointLight(0xffc7ea, 950000, 2100, 2);
    light.position.set(0, 420, 140);
    scene.add(light);
    // Layered mountain silhouettes and snow caps
    for (const [x, y, w, z, col] of [
        [420, 448, 460, -1300, '#9166bc'],
        [1000, 489, 410, -1280, '#895bb2'],
        [1350, 357, 480, -1220, '#ab79c5'],
        [650, 509, 390, -1100, '#8452a8'],
        [1660, 420, 420, -1060, '#785298'],
    ] as [number, number, number, number, string][]) {
        const g = at(x, y, z);
        cut(
            g,
            poly([
                [-w, -340],
                [-w * 0.36, -93],
                [-24, -10],
                [0, 0],
                [w * 0.54, -150],
                [w, -340],
            ]),
            col,
        );
        cut(
            g,
            poly([
                [-w * 0.36, -93],
                [-24, -10],
                [0, 0],
                [w * 0.37, -103],
                [56, -68],
                [30, -80],
                [-15, -47],
                [-58, -64],
                [-81, -57],
            ]),
            '#ffe3ef',
            0,
            0,
            13,
            5,
        );
    }
    for (let j = 0; j < 3; j++) {
        const g = at(960, 550 + j * 52, -950 + j * 205),
            s = new T.Shape();
        s.moveTo(-1900, -400);
        s.lineTo(-1900, 0);
        for (let i = -1900; i < 1900; i += 380)
            s.quadraticCurveTo(
                i + 160,
                rand() * 220 - 92,
                i + 380,
                rand() * 90 - 55,
            );
        s.lineTo(1900, -400);
        cut(g, s, ['#855ab3', '#684193', '#513472'][j]);
    }
    const trees: T.Group[] = [],
        clouds: [T.Group, number][] = [],
        flowers: T.Group[] = [];
    function pine(x: number, y: number, z: number, h: number, col: string[]) {
        const g = at(x, y, z);
        g.scale.multiplyScalar(h / 400);
        trees.push(g);
        cut(
            g,
            poly([
                [-18, 0],
                [18, 0],
                [12, 245],
                [-12, 245],
            ]),
            '#714253',
        );
        for (let i = 0; i < 4; i++) {
            const w = 146 - 24 * i,
                s = new T.Shape();
            s.moveTo(0, 190);
            s.quadraticCurveTo(w * 0.4, 86, w, 13);
            for (let j = 0; j < 4; j++)
                s.quadraticCurveTo(
                    w * (0.75 - j * 0.5),
                    -32,
                    w * (0.5 - j * 0.5),
                    13,
                );
            s.quadraticCurveTo(-w * 0.4, 86, 0, 190);
            cut(g, s, col[i], 0, 58 + i * 51, 12 + i * 17, 10, 3);
        }
    }
    const mint = ['#317377', '#489b90', '#79c8aa', '#bdeaca'],
        blue = ['#463869', '#595795', '#8074b8', '#aca0dc'];
    (
        [
            [1940, 773, -480, 740, blue],
            [1590, 724, -740, 318, blue],
            [1760, 748, -600, 525, mint],
            [1450, 710, -820, 282, mint],
            [108, 770, -430, 573, mint],
            [464, 735, -620, 282, blue],
            [550, 745, -540, 170, mint],
            [1885, 792, -360, 352, mint],
        ] as [number, number, number, number, string[]][]
    ).forEach((a) => pine(...a));
    const mobile: T.Group[] = [];
    for (const [x, y, r, moon] of [
        [1315, 94, 51],
        [1415, 196, 32],
        [1550, 131, 83, true],
        [1695, 181, 34],
        [348, 148, 38],
        [503, 70, 25],
    ] as [number, number, number, boolean?][]) {
        const g = at(x, -350, -410);
        let s = new T.Shape();
        cut(
            g,
            poly([
                [-1, 0],
                [1, 0],
                [1, -y - 350],
                [-1, -y - 350],
            ]),
            '#fadaaf',
            0,
            0,
            0,
            1,
            0.1,
        );
        if (moon) {
            s.moveTo(-20, 80);
            s.bezierCurveTo(85, 10, -16, -84, -79, -21);
            s.bezierCurveTo(-43, -136, 105, -72, 73, 28);
            s.quadraticCurveTo(52, 88, -20, 80);
        } else
            s = poly(
                Array.from({ length: 10 }, (_, i) => [
                    Math.sin((i * Math.PI) / 5) * r * (i % 2 ? 0.5 : 1),
                    Math.cos((i * Math.PI) / 5) * r * (i % 2 ? 0.5 : 1),
                ]),
            );
        cut(g, s, '#ffce61', 0, -y - 350, 3, 12, 3);
        mobile.push(g);
    }
    for (const [x, y, z] of [
        [265, 246, -850],
        [1875, 261, -880],
        [1207, 356, -900],
    ]) {
        const s = new T.Shape();
        s.moveTo(-158, 0);
        s.quadraticCurveTo(-150, 48, -90, 42);
        s.bezierCurveTo(-77, 126, 37, 106, 49, 47);
        s.quadraticCurveTo(107, 68, 124, 22);
        s.quadraticCurveTo(156, 21, 169, 0);
        const g = at(x, y, z);
        clouds.push([g, g.position.x]);
        cut(g, s, '#f8c6df');
    }
    function leaf(
        g: T.Group,
        x: number,
        y: number,
        h: number,
        angle: number,
        c: string,
        z: number,
    ) {
        const s = new T.Shape();
        s.moveTo(0, 0);
        s.quadraticCurveTo(-h * 0.43, h * 0.5, 0, h);
        s.quadraticCurveTo(h * 0.43, h * 0.5, 0, 0);
        const l = cut(g, s, c, x, y, z, 6, 1);
        l.rotation.z = angle;
        l.rotation.y = 0.27;
        cut(
            l,
            poly([
                [-1, 0],
                [1, 0],
                [0, h * 0.87],
            ]),
            '#f8e0a9',
            0,
            0,
            7,
            1,
            0.2,
        );
    }
    function flower(x: number, y: number, z: number, r: number) {
        const g = at(x, y, z);
        flowers.push(g);
        for (let i = 0; i < 5; i++) {
            const a = i * 1.257;
            cut(
                g,
                disk(0.46 * r),
                i % 2 ? '#ff8aaa' : '#fa7199',
                Math.sin(a) * r * 0.57,
                Math.cos(a) * r * 0.57,
                i * 3,
                5,
                1,
            );
        }
        cut(g, disk(0.27 * r), '#ffd362', 0, 0, 19, 8, 2);
    }
    for (const [x, y, z, ang] of [
        [0, 1080, 800, 0],
        [1920, 1080, 800, 1.58],
        [0, 0, 380, -1.58],
        [1920, 0, 380, 3.14],
    ]) {
        const g = at(x, y, z);
        g.rotation.z = ang;
        g.position.y += y === 1080 ? -45 : 0;
        for (let i = 0; i < 10; i++)
            leaf(
                g,
                0,
                0,
                165 + rand() * 180,
                0.12 - i * 0.2,
                ['#286063', '#469384', '#79b999', '#a2cc91'][i % 4],
                i * 7,
            );
    }
    [
        [121, 922, 875, 58],
        [223, 964, 882, 32],
        [1820, 930, 870, 68],
        [1685, 1012, 875, 40],
        [1825, 483, -245, 53],
        [97, 75, 530, 48],
    ].forEach(([x, y, z, r]) => flower(x, y, z, r));
    const flags = group(0, 0, 0);
    const palette = ['#ff789f', '#fadc76', '#79dabb', '#b190ee', '#fef1de'];
    for (let i = -10; i <= 10; i++) {
        const y = 390 + i * i * 1.35;
        cut(
            flags,
            poly([
                [-50, 0],
                [50, i * 2.7],
                [0, -74],
            ]),
            palette[(i + 10) % 5],
            i * 100,
            y,
            0,
            5,
        );
    }
    // One draw per moving silhouette and one for the fixed landscape.
    const fixed = group(0, 0, 0);
    const layers = [
        ...trees,
        ...mobile,
        ...flowers,
        ...clouds.map(([g]) => g),
        flags,
        fixed,
    ];
    for (const node of [...scene.children])
        if (node instanceof T.Group && !layers.includes(node)) fixed.add(node);
    for (const layer of layers) {
        const pieces: T.BufferGeometry[] = [];
        layer.updateMatrixWorld();
        const inverse = layer.matrixWorld.clone().invert();
        layer.traverse((node) => {
            if (node instanceof T.Mesh)
                pieces.push(
                    node.geometry.applyMatrix4(
                        new T.Matrix4().multiplyMatrices(
                            inverse,
                            node.matrixWorld,
                        ),
                    ),
                );
        });
        layer.clear();
        mesh(mergeGeometries(pieces), card, layer, 0, 0, 0);
        for (const piece of pieces) piece.dispose();
    }
    const sparks = new T.InstancedMesh(
        new T.PlaneGeometry(1, 1),
        new T.MeshBasicMaterial({ side: T.DoubleSide }),
        64,
    );
    sparks.frustumCulled = false;
    scene.add(sparks);
    const bit = new T.Object3D();
    const colors = palette.map((c) => new T.Color(c)),
        gold = new T.Color('#ffe096');
    const seeds = Array.from({ length: sparks.count }, () => [rand(), rand()]);
    camera.position.z = 1800;
    function draw(
        mode: Mode,
        cue: Cue,
        t: number,
        elapsed: number,
        low: boolean,
    ) {
        flags.visible = mode === 'encore';
        const cheer = cue === 'perfect' || cue === 'ready';
        const dip = Math.sin(Math.min(1, elapsed / 2) * Math.PI);
        sun.color.set(cue === 'miss' ? 0x88acff : 0xffeed9);
        sun.intensity = 2.1 + (cheer ? dip : 0);
        trees.forEach((g, i) => (g.rotation.z = Math.sin(t + i) * 0.017));
        mobile.forEach(
            (g, i) => (g.rotation.z = Math.sin(t * 0.8 + i) * 0.044),
        );
        clouds.forEach(
            ([g, x], i) => (g.position.x = x + Math.sin(t * 0.21 + i) * 48),
        );
        flowers.forEach((g, i) => {
            g.rotation.x = cue === 'miss' ? -1.25 * dip : 0;
            g.rotation.z = Math.sin(t + i) * 0.12 + (cheer ? dip : 0);
        });
        const confetti = cue === 'podium' || flags.visible;
        sparks.count = low ? 0 : confetti ? 64 : 19;
        for (let i = 0; i < sparks.count; i++) {
            const [x, y] = seeds[i];
            const floor = flags.visible;
            bit.position.set(
                (x - 0.5) * 1620 + (floor ? 0 : Math.sin(t + i) * 24),
                confetti
                    ? floor
                        ? -310 - y * 125
                        : 490 + y * 340 - elapsed * 540
                    : Math.sin(i + t) * 20 - 235 + 240 * y,
                280,
            );
            bit.rotation.set(
                floor ? -1 : 0,
                confetti && !floor ? t + i : 0,
                floor ? i : i + t,
            );
            bit.scale.set(confetti ? 13 : 4, confetti ? 7 : 4, 1);
            bit.updateMatrix();
            sparks.setMatrixAt(i, bit.matrix);
            sparks.setColorAt(i, confetti ? colors[i % 5] : gold);
        }
        sparks.instanceMatrix.needsUpdate = true;
        if (sparks.instanceColor) sparks.instanceColor.needsUpdate = true;
        renderer.render(scene, camera);
    }
    return {
        draw,
        resize(width: number, height: number, low: boolean) {
            const scale = Math.min(
                1,
                (low ? 800 : 1280) / width,
                (low ? 450 : 720) / height,
            );
            const w = Math.floor(width * scale),
                h = Math.floor(height * scale);
            if (canvas.width !== w || canvas.height !== h)
                renderer.setSize(w, h, false);
        },
        dispose() {
            scene.traverse((node) => {
                if (node instanceof T.Mesh) {
                    node.geometry.dispose();
                    if (node.material !== card) node.material.dispose();
                }
            });
            card.dispose();
            sparks.dispose();
            sky.dispose();
            paper.dispose();
            renderer.dispose();
        },
    };
}
