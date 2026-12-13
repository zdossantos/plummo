import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { foldedStar } from './studioSet';
import type { BonusLaunchEvent } from './bonus-launch';

const ink = 0x392340,
    gold = 0xffb52f,
    cream = 0xffefb4,
    pink = 0xf05486,
    lilac = 0x9951df,
    mint = 0x46d5be,
    blue = 0x49bde6,
    white = 0xfff8ea;
const pi = Math.PI;
export function makeProp(
    { kind, reaction, deflected }: BonusLaunchEvent,
    grain: T.Texture,
) {
    // Seconds from launch to the main accent of each 2.8 s local sound.
    const impact = {
        bomb: 1.12,
        poison: 1.12,
        confiscate: 1.12,
        magnet: 1.12,
        jackpot: 1.12,
        wager: 1.12,
        vampire: 1.12,
        karma: 1.12,
        shell: 1.12,
        pickpocket: 1.12,
        mine: 1.12,
        breaker: 1.12,
        reflect: 1.12,
        sabotage: 1.12,
        second_life: 1.12,
        comeback: 1.12,
        heist: 1.12,
        circuit: 1.12,
        steal: 1.12,
        fifty: 1.12,
        revenge: 1.12,
        all_in: 1.12,
        insurance: 1.12,
        duel: 1.12,
        bounty: 1.12,
        accent: 0.45,
        advert: 0.74,
        alarm: 0.84,
        alphabet: 1.75,
        artist: 1.54,
        bolt: 1.12,
        boomerang: 0.83,
        borrow: 0.51,
        bubbles: 0.81,
        clumsy: 0.62,
        curtain: 1.72,
        dice: 2.28,
        extension: 0.64,
        freeze: 0.24,
        giant: 1.42,
        jelly: 0.33,
        last_breath: 0.28,
        leak: 0.26,
        lock: 1.22,
        mirror: 0.48,
        missing_word: 0.53,
        mystery: 0.24,
        overtime: 0.63,
        paint: 0.58,
        photobomb: 0.45,
        pinata: 1.34,
        scratch: 1.24,
        shield: 0.29,
        singer: 0.96,
        sneeze: 0.73,
        soap: 0.53,
        speed: 0.87,
        squatter: 0.52,
        stamp: 0.54,
        strike: 0.58,
        translator: 1.32,
        washer: 0.42,
        watch: 0.76,
    }[kind];
    const root = new T.Group();
    const materials = new Map<number, T.MeshPhongMaterial>();
    function mesh(
        parent: T.Object3D,
        g: T.BufferGeometry,
        c: number,
        x = 0,
        y = 0,
        z = 0,
    ) {
        let mat = materials.get(c);
        if (!mat) {
            mat = new T.MeshPhongMaterial({
                color: c,
                map: g.hasAttribute('uv') ? grain : null,
                shininess: 15,
                specular: 0x301c27,
                side: T.DoubleSide,
            });
            materials.set(c, mat);
        }
        const m = new T.Mesh(g, mat);
        m.position.set(x, y, z);
        parent.add(m);
        return m;
    }
    function group(parent: T.Object3D, x = 0, y = 0, z = 0) {
        const g = new T.Group();
        g.position.set(x, y, z);
        parent.add(g);
        return g;
    }
    function box(
        p: T.Object3D,
        c: number,
        w: number,
        h: number,
        d: number,
        x = 0,
        y = 0,
        z = 0,
        r = 0.065,
    ) {
        return mesh(p, new RoundedBoxGeometry(w, h, d, 1, r), c, x, y, z);
    }
    function ball(p: T.Object3D, c: number, r: number, x = 0, y = 0, z = 0) {
        return mesh(p, new T.SphereGeometry(r, 16, 10), c, x, y, z);
    }
    function drum(
        p: T.Object3D,
        c: number,
        r: number,
        d: number,
        x = 0,
        y = 0,
        z = 0,
        top = r,
    ) {
        return mesh(p, new T.CylinderGeometry(top, r, d, 36), c, x, y, z);
    }
    function disc(
        p: T.Object3D,
        c: number,
        r: number,
        d: number,
        x = 0,
        y = 0,
        z = 0,
    ) {
        const m = drum(p, c, r, d, x, y, z);
        m.rotation.x = pi / 2;
        return m;
    }
    function ring(
        p: T.Object3D,
        c: number,
        r: number,
        t: number,
        x = 0,
        y = 0,
        z = 0,
        arc = 2 * pi,
    ) {
        return mesh(p, new T.TorusGeometry(r, t, 8, 36, arc), c, x, y, z);
    }
    function star(p: T.Object3D, r: number, x = 0, y = 0, z = 0) {
        const m = mesh(p, foldedStar(), gold, x, y, z);
        m.scale.setScalar(r);
        return m;
    }
    function cut(
        p: T.Object3D,
        c: number,
        points: number[][],
        d: number,
        x = 0,
        y = 0,
        z = 0,
    ) {
        const shape = new T.Shape(points.map(([a, b]) => new T.Vector2(a, b)));
        return mesh(
            p,
            new T.ExtrudeGeometry(shape, {
                depth: d,
                bevelSegments: 1,
                bevelThickness: 0.025,
                bevelSize: 0.02,
            }),
            c,
            x,
            y,
            z - d / 2,
        );
    }
    // Painted paper inserts are reserved for printed faces and the original Plummos.
    function print(
        p: T.Object3D,
        label: string,
        size: number,
        x: number,
        y: number,
        z: number,
        color = ink,
    ) {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 384;
        const ctx = canvas.getContext('2d')!;
        const texture = new T.CanvasTexture(canvas);
        texture.colorSpace = T.SRGBColorSpace;
        if (label.startsWith('/')) {
            const image = new Image();
            image.onload = () => {
                ctx.drawImage(image, 0, 0, 384, 384);
                texture.needsUpdate = true;
            };
            image.src = label;
            texture.addEventListener('dispose', () => {
                image.onload = null;
            });
        } else {
            ctx.fillStyle = '#' + color.toString(16).padStart(6, '0');
            ctx.font = '900 260px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(label, 192, 209, 335);
        }
        const face = new T.Mesh(
            new T.PlaneGeometry(size, size),
            new T.MeshBasicMaterial({
                map: texture,
                alphaTest: 0.4,
                side: T.DoubleSide,
            }),
        );
        face.position.set(x, y, z);
        p.add(face);
        return face;
    }
    const body = group(root);
    const moves: ((t: number) => void)[] = [];
    function dial(
        p: T.Object3D,
        x: number,
        y: number,
        z: number,
        scale: number,
    ) {
        const g = group(p, x, y, z);
        g.scale.setScalar(scale);
        disc(g, ink, 1, 0.4);
        disc(g, gold, 0.99, 0.38, 0, 0, 0.06);
        disc(g, cream, 0.86, 0.06, 0, 0, 0.25);
        ring(g, ink, 0.843, 0.035, 0, 0, 0.295);
        for (let i = 0; i < 12; i++) {
            const a = (i * pi) / 6;
            box(
                g,
                ink,
                0.04,
                i % 3 ? 0.07 : 0.15,
                0.035,
                0.71 * Math.sin(a),
                0.71 * Math.cos(a),
                0.3,
            ).rotation.z = -a;
        }
        const hands = group(g, 0, 0, 0.35);
        box(hands, ink, 0.08, 0.68, 0.06, 0, 0.25);
        box(hands, pink, 0.085, 0.48, 0.06, -0.16, -0.12).rotation.z = -0.94;
        ball(g, gold, 0.098, 0, 0, 0.4);
        moves.push((t) => {
            hands.rotation.z =
                kind === 'freeze'
                    ? -Math.min(t, 0.52) * 8
                    : (kind === 'leak' ? 1 : -1) * t * 5;
        });
        return g;
    }
    function pencil(p: T.Object3D) {
        drum(p, gold, 0.24, 1.8);
        drum(p, pink, 0.24, 0.31, 0, 1.06);
        drum(p, ink, 0.25, 0.12, 0, 0.92);
        drum(p, cream, 0.045, 0.45, 0, -1.12, 0, 0.24);
        drum(p, ink, 0.002, 0.2, 0, -1.37, 0, 0.088);
        box(p, white, 0.055, 1.65, 0.025, 0, 0, 0.235);
    }
    function coin(parent: T.Object3D, x = 0, y = 0, z = 0, size = 1) {
        const c = group(parent, x, y, z);
        c.scale.setScalar(size);
        disc(c, gold, 0.78, 0.28);
        disc(c, cream, 0.66, 0.08, 0, 0, 0.14);
        ring(c, gold, 0.68, 0.052, 0, 0, 0.17);
        star(c, 0.5, 0, 0, 0.22);
        return c;
    }
    function crown(parent: T.Object3D, y = 0, z = 0) {
        const c = group(parent, 0, y, z);
        cut(
            c,
            gold,
            [
                [-0.82, -0.38],
                [-1, 0.48],
                [-0.41, 0.1],
                [0, 0.8],
                [0.41, 0.1],
                [1, 0.48],
                [0.82, -0.38],
            ],
            0.42,
        );
        box(c, cream, 1.8, 0.26, 0.56, 0, -0.4);
        for (const i of [-1, 0, 1]) ball(c, cream, 0.14, i, i ? 0.48 : 0.8);
        box(c, pink, 0.29, 0.29, 0.13, 0, 0.04, 0.24).rotation.z = pi / 4;
        return c;
    }
    function heart(parent: T.Object3D) {
        cut(
            parent,
            pink,
            [
                [-0.94, 0.04],
                [-0.62, 0.52],
                [0.62, 0.52],
                [0.94, 0.04],
                [0, -1],
            ],
            0.5,
        );
        for (const i of [-1, 1]) disc(parent, pink, 0.5, 0.55, i * 0.49, 0.28);
        ball(parent, white, 0.13, -0.59, 0.48, 0.29).scale.y = 0.58;
    }
    function arrow(parent: T.Object3D, c: number) {
        cut(
            parent,
            c,
            [
                [-0.75, -0.16],
                [0.14, -0.16],
                [0.14, -0.48],
                [0.8, 0],
                [0.14, 0.48],
                [0.14, 0.16],
                [-0.75, 0.16],
            ],
            0.26,
        );
    }
    function mask(parent: T.Object3D, z: number) {
        for (const s of [-1, 1]) {
            const eye = group(parent, s * 0.36, 0, z);
            box(eye, ink, 0.88, 0.57, 0.23, 0, 0, 0, 0.11);
            ball(eye, white, 0.16, 0, 0, 0.1).scale.set(1.35, 0.61, 0.45);
            eye.rotation.z = s * 0.22;
        }
    }
    function land(t: number) {
        return T.MathUtils.smoothstep(t, impact - 0.52, impact);
    }
    function open(t: number) {
        return T.MathUtils.smoothstep(t, impact, impact + 0.46);
    }
    switch (kind) {
        case 'bomb':
        case 'mine': {
            if (kind === 'bomb') {
                ball(body, ink, 0.96, 0, -0.15);
                drum(body, gold, 0.34, 0.31, 0, 0.83);
                const glint = star(body, 0.38, 0.26, 1.23);
                print(body, '?', 1.48, 0, -0.13, 0.98, cream);
                moves.push((t) => {
                    glint.rotation.z = -t * 8;
                });
            } else {
                drum(body, lilac, 1.13, 0.43, 0, -0.52);
                drum(body, ink, 1, 0.28, 0, -0.24);
                ball(body, pink, 0.77).scale.y = 0.8;
                for (let i = 0; i < 10; i++)
                    ball(
                        body,
                        cream,
                        0.095,
                        1.12 * Math.sin((i * pi) / 5),
                        -0.53,
                        1.12 * Math.cos((i * pi) / 5),
                    );
            }
            moves.push((t) => {
                const tense = land(t) * (1 - open(t));
                body.rotation.z = 0.13 * Math.sin(t * 35) * tense;
                body.scale.set(1 + 0.25 * tense, 1 - 0.34 * tense, 1);
                body.position.y =
                    kind === 'mine'
                        ? -0.43 * land(t)
                        : 0.48 * Math.sin(pi * open(t));
            });
            break;
        }
        case 'poison': {
            box(body, lilac, 1.6, 1.26, 1.33, 0, -0.42);
            box(body, mint, 0.32, 1.29, 1.36, 0, -0.42);
            const lid = group(body);
            box(lid, pink, 1.8, 0.37, 1.52);
            box(lid, mint, 0.34, 0.4, 1.56);
            for (const s of [-1, 1])
                ring(lid, mint, 0.25, 0.081, s * 0.29, 0.39).scale.y = 0.71;
            const face = group(body, 0, -0.44, 0.72);
            disc(face, white, 0.45, 0.1);
            for (const s of [-1, 1])
                disc(face, ink, 0.085, 0.05, 0.16 * s, 0.06, 0.062);
            ring(face, ink, 0.13, 0.033, 0, -0.2, 0.066, pi);
            moves.push((t) => {
                lid.position.y = 0.33 + 0.87 * open(t);
                lid.rotation.z = -0.42 * open(t);
                face.scale.setScalar(0.01 + land(t));
            });
            break;
        }
        case 'confiscate':
        case 'circuit':
        case 'bounty':
        case 'duel': {
            const leader = crown(body, 0.22, 0.33);
            if (kind === 'bounty') {
                disc(body, pink, 1.26, 0.24);
                ring(body, cream, 0.97, 0.11, 0, 0, 0.12);
                ring(body, cream, 0.48, 0.097, 0, 0, 0.12);
            } else if (kind === 'duel') {
                for (const s of [-1, 1]) {
                    const side = group(body, 0, -0.56, 0.54);
                    arrow(side, s === 1 ? pink : mint);
                    side.rotation.z = s === 1 ? pi : 0;
                    moves.push((t) => {
                        side.position.x =
                            s * (1.71 - 0.93 * land(t) + 0.32 * open(t));
                    });
                }
            } else {
                const seal = group(body, 0.29, -0.34, 0.73);
                if (kind === 'confiscate') {
                    disc(seal, pink, 0.67, 0.26);
                    box(seal, white, 0.94, 0.23, 0.09, 0, 0, 0.14);
                } else {
                    ring(seal, pink, 0.83, 0.11);
                    box(seal, pink, 1.65, 0.21, 0.23).rotation.z = 0.82;
                }
                moves.push((t) => {
                    seal.scale.setScalar(land(t));
                    seal.rotation.z = -pi * (1 - land(t));
                });
            }
            moves.push((t) => {
                leader.rotation.z =
                    0.33 * (1 - land(t)) - 0.27 * Math.sin(pi * open(t));
                leader.position.y =
                    (kind === 'duel' ? 0.55 : 0.16) + 0.74 * (1 - land(t));
            });
            break;
        }
        case 'magnet':
        case 'vampire':
        case 'heist':
        case 'steal':
        case 'pickpocket': {
            if (kind === 'magnet') {
                ring(body, pink, 0.72, 0.24, 0, -0.16, 0, pi).rotation.z = pi;
                for (const s of [-1, 1]) {
                    drum(body, pink, 0.24, 0.84, s * 0.72, 0.26);
                    drum(body, blue, 0.25, 0.36, s * 0.72, 0.84);
                }
                body.rotation.z = -0.32;
            } else if (kind === 'vampire') {
                ball(body, ink, 0.73);
                for (const s of [-1, 1]) {
                    const wing = group(body, s * 0.54);
                    cut(
                        wing,
                        lilac,
                        [
                            [0, 0.32],
                            [0.55, 0.72],
                            [1, 0.68],
                            [0.81, 0.22],
                            [0.9, -0.22],
                            [0.38, -0.16],
                            [0, -0.56],
                        ],
                        0.18,
                    );
                    wing.scale.x = s;
                    moves.push((t) => {
                        wing.rotation.y = s * 0.8 * Math.sin(t * 12);
                    });
                    box(
                        body,
                        cream,
                        0.26,
                        0.078,
                        0.09,
                        s * 0.27,
                        0.13,
                        0.68,
                    ).rotation.z = s * 0.35;
                    drum(body, white, 0.01, 0.38, s * 0.24, -0.34, 0.64, 0.117);
                }
            } else if (kind === 'heist') {
                ball(body, gold, 0.94, 0, -0.26).scale.z = 0.8;
                drum(body, gold, 0.33, 0.51, 0, 0.87, 0, 0.57);
                drum(body, pink, 0.47, 0.19, 0, 0.63);
                mask(body, 0.73);
            } else {
                box(body, blue, 1.74, 1.13, 0.59, 0, -0.34);
                cut(
                    body,
                    blue,
                    [
                        [-0.83, -0.83],
                        [0.83, -0.83],
                        [0, -1.26],
                    ],
                    0.54,
                );
                box(body, mint, 1.84, 0.31, 0.71, 0, 0.19);
                if (kind === 'pickpocket') mask(body, 0.43);
                else star(body, 0.39, 0, -0.39, 0.33);
            }
            for (let i = 0; i < 3; i++) {
                const prize = group(body);
                if (kind === 'steal' || kind === 'pickpocket') {
                    box(prize, lilac, 0.58, 0.67, 0.22);
                    star(prize, 0.23, 0, 0, 0.14);
                } else coin(prize, 0, 0, 0, 0.37);
                moves.push((t) => {
                    const f =
                        1 -
                        T.MathUtils.smoothstep(
                            t,
                            0.23 + i * 0.18,
                            impact + i * 0.18,
                        );
                    prize.position.set(
                        (i - 1) * f * 1.94,
                        0.13 + 1.66 * f,
                        0.9,
                    );
                    prize.rotation.y = pi * f * 2;
                    prize.scale.setScalar(Math.min(1, f * 4));
                    body.position.y = 0.19 * Math.sin(pi * open(t));
                });
            }
            break;
        }
        case 'jackpot':
        case 'insurance': {
            if (kind === 'insurance') {
                ring(body, ink, 0.24, 0.06, 0.24, -0.83, 0, pi).rotation.z = pi;
                drum(body, ink, 0.06, 1.62);
                mesh(
                    body,
                    new T.SphereGeometry(1.2, 24, 12, 0, pi * 2, 0, pi / 2),
                    mint,
                    0,
                    0.13,
                ).scale.y = 0.69;
                for (let i = -2; i <= 2; i++)
                    ball(
                        body,
                        cream,
                        0.24,
                        i * 0.47,
                        0.12,
                        Math.sqrt(1.42 - i * i * 0.22),
                    ).scale.y = 0.51;
            } else coin(body);
            for (let i = 0; i < 5; i++) {
                const reward = coin(body, 0, 0, 0.48, 0.37);
                moves.push((t) => {
                    const f = T.MathUtils.smoothstep(
                        t,
                        impact - 0.1 + i * 0.054,
                        impact + 0.84 + i * 0.054,
                    );
                    reward.position.x = (i - 2) * 0.79 * f;
                    reward.position.y =
                        kind === 'insurance'
                            ? -0.31 - 0.92 * f
                            : 1.55 * Math.sin(pi * f) - 0.78 * f;
                    reward.rotation.y = pi * f * 2;
                    reward.visible = t >= impact - 0.1 + i * 0.054;
                });
            }
            moves.push((t) => {
                body.scale.x = 0.33 + 0.67 * land(t);
            });
            break;
        }
        case 'wager':
        case 'fifty':
        case 'all_in': {
            const count = kind === 'all_in' ? 3 : 1;
            for (let j = 0; j < count; j++) {
                const chip = group(body);
                disc(chip, kind === 'fifty' ? mint : pink, 1, 0.24);
                for (let i = 0; i < 12; i++) {
                    const angle = (i * pi) / 6;
                    box(
                        chip,
                        white,
                        0.155,
                        0.23,
                        0.26,
                        0.86 * Math.sin(angle),
                        0.86 * Math.cos(angle),
                    ).rotation.z = -angle;
                }
                disc(chip, cream, 0.68, 0.07, 0, 0, 0.14);
                if (kind === 'all_in') star(chip, 0.53, 0, 0, 0.21);
                else if (kind === 'fifty')
                    print(chip, '50/50', 1.48, 0, 0, 0.21);
                else
                    for (const s of [-1, 1])
                        box(
                            chip,
                            ink,
                            0.19,
                            0.95,
                            0.12,
                            0,
                            0,
                            0.22,
                        ).rotation.z = (s * pi) / 4;
                moves.push((t) => {
                    chip.rotation.y = (1 - land(t)) * pi * 2;
                    chip.position.set(
                        j * 0.14 - (0.14 * (count - 1)) / 2,
                        (j - 1) *
                            (0.33 + 0.44 * (1 - land(t))) *
                            (count > 1 ? 1 : 0),
                        j * 0.31,
                    );
                });
            }
            break;
        }
        case 'karma':
        case 'sabotage':
        case 'revenge':
        case 'comeback': {
            if (kind === 'revenge') heart(body);
            else star(body, 0.64);
            for (const s of [-1, 1]) {
                const a = group(body);
                arrow(a, s === 1 ? mint : pink);
                moves.push((t) => {
                    if (kind === 'comeback') {
                        a.rotation.z = pi / 2;
                        a.position.set(s * 0.93, land(t) * 1.78 - 1.05, 0);
                    } else {
                        const angle = pi * land(t) + (s === 1 ? 0 : pi);
                        a.position.set(
                            1.15 * Math.sin(angle),
                            1.15 * Math.cos(angle),
                            0.21,
                        );
                        a.rotation.z = -angle;
                        if (kind === 'sabotage' && s === -1) a.visible = false;
                    }
                });
            }
            break;
        }
        case 'shell': {
            for (let i = -2; i <= 2; i++) {
                const rib = group(body, 0, -0.87);
                ball(rib, i % 2 ? blue : mint, 0.48, 0, 0.97).scale.set(
                    0.8,
                    2.13,
                    0.8,
                );
                moves.push((t) => {
                    rib.rotation.z = i * (0.07 + 0.39 * land(t));
                });
            }
            ball(body, white, 0.47, 0, -0.7, 0.5);
            print(body, '65', 0.78, 0, -0.7, 0.98);
            break;
        }
        case 'breaker': {
            for (const s of [-1, 1]) {
                const link = ring(body, ink, 0.48, 0.136);
                link.scale.x = 1.36;
                moves.push((t) => {
                    link.position.set(
                        s * (0.55 + 0.58 * open(t)),
                        s * 0.13,
                        s * 0.08,
                    );
                    link.rotation.set(s * 0.49, s * 0.26, s * 0.68 * open(t));
                });
            }
            const crack = print(body, '/bonuses/bolt.svg', 1.84, 0, 0, 0.64);
            moves.push((t) => {
                crack.scale.setScalar(land(t));
            });
            break;
        }
        case 'reflect': {
            for (const s of [-1, 1]) {
                const copy = group(body, 0, 0, s * 0.14);
                box(copy, s === 1 ? mint : lilac, 1.34, 1.94, 0.23);
                box(copy, s === 1 ? white : blue, 1.11, 1.7, 0.08, 0, 0, 0.12);
                star(copy, 0.51, 0, 0, 0.19);
                moves.push((t) => {
                    copy.rotation.z = -s * 0.18 * land(t);
                    copy.position.x = s * 0.81 * land(t);
                });
            }
            break;
        }
        case 'second_life': {
            heart(body);
            const plus = group(body, 0.63, -0.52, 0.47);
            for (const a of [0, pi / 2])
                box(plus, mint, 0.32, 1.04, 0.23).rotation.z = a;
            moves.push((t) => {
                body.scale.setScalar(0.91 + 0.14 * Math.abs(Math.sin(t * 7)));
                plus.scale.setScalar(land(t));
                plus.rotation.z = pi * (1 - land(t));
            });
            break;
        }

        case 'dice': {
            box(body, lilac, 1.6, 1.6, 1.6, 0, 0, 0, 0.16);
            for (let i = 0; i < 6; i++) {
                const face = group(body);
                if (i < 4) face.rotation.y = (pi * i) / 2;
                else face.rotation.x = i === 4 ? pi / 2 : -pi / 2;
                box(
                    face,
                    [pink, cream, mint, blue, gold, white][i],
                    1.43,
                    1.43,
                    0.055,
                    0,
                    0,
                    0.791,
                );
                const n = [3, 2, 4, 5, 6, 1][i];
                if (n % 2) disc(face, ink, 0.12, 0.04, 0, 0, 0.83);
                for (const a of [-1, 1]) {
                    if (n >= 2)
                        disc(face, ink, 0.12, 0.04, 0.41 * a, -0.41 * a, 0.83);
                    if (n >= 4)
                        disc(face, ink, 0.12, 0.04, 0.41 * a, 0.41 * a, 0.83);
                    if (n === 6) disc(face, ink, 0.12, 0.04, 0.41 * a, 0, 0.83);
                }
            }
            moves.push((t) => {
                const roll = Math.pow(Math.max(0, 1 - t / impact), 2);
                body.rotation.set(0.49 - 12 * roll, -0.68 + 15 * roll, 0.16);
                body.position.y =
                    Math.abs(Math.sin((impact - t) * 6)) *
                        Math.sqrt(roll) *
                        1.3 -
                    0.42;
            });
            break;
        }
        case 'bolt': {
            const path = [
                [0.35, 1.33],
                [-0.92, -0.13],
                [-0.11, -0.13],
                [-0.39, -1.32],
                [0.91, 0.22],
                [0.1, 0.22],
            ];
            cut(body, ink, path, 0.42).scale.set(1.09, 1.09, 1);
            cut(body, gold, path, 0.36, 0, 0, 0.14);
            cut(body, cream, path, 0.03, 0, 0, 0.35).scale.set(0.8, 0.87, 1);
            moves.push((t) => {
                body.position.y = 4 * Math.max(0, 1 - t / impact);
                body.position.x = 0.09 * Math.sin(t * 80) * Math.max(0, 1 - t);
            });
            break;
        }
        case 'shield': {
            for (const s of [-1, 1]) {
                const half = group(body);
                for (const [r, d, z, c] of [
                    [0.98, 0.32, 0, 0xb35a34],
                    [0.94, 0.27, 0.12, 0xefaa55],
                    [0.79, 0.11, 0.29, cream],
                ]) {
                    const g = mesh(
                        half,
                        new T.CylinderGeometry(
                            r,
                            r,
                            d,
                            24,
                            1,
                            false,
                            s < 0 ? pi : 0,
                            pi,
                        ),
                        c,
                        0,
                        0,
                        z,
                    );
                    g.rotation.x = pi / 2;
                }
                for (let i = 0; i < 10; i++) {
                    const a = (pi * (i + 0.5)) / 10;
                    ball(
                        half,
                        0xefaa55,
                        0.16,
                        s * 0.93 * Math.sin(a),
                        0.93 * Math.cos(a),
                        0.07,
                    );
                    if (i % 2)
                        disc(
                            half,
                            0x964528,
                            0.045,
                            0.04,
                            s * 0.66 * Math.sin(a),
                            0.66 * Math.cos(a),
                            0.352,
                        );
                }
                cut(
                    half,
                    lilac,
                    [
                        [0, 0.54],
                        [0.46 * s, 0.35],
                        [0.37 * s, -0.22],
                        [0, -0.58],
                    ],
                    0.12,
                    0,
                    0,
                    0.4,
                );
                if (reaction)
                    moves.push((t) => {
                        const f = Math.max(0, t - impact);
                        half.position.set(s * f * 0.98, -f * f * 0.83, 0);
                        half.rotation.z = -s * f;
                    });
            }
            const badge = star(body, 0.38, 0, 0, 0.5);
            if (reaction)
                moves.push((t) => {
                    badge.scale.setScalar(
                        0.38 * T.MathUtils.clamp(1 - (t - impact) * 4, 0, 1),
                    );
                });
            break;
        }
        case 'boomerang': {
            const v = [
                [-1.28, 0.32],
                [-1.09, 0.62],
                [0, -0.02],
                [1.18, 0.53],
                [1.32, 0.19],
                [0.13, -0.54],
                [-0.14, -0.54],
            ];
            cut(body, ink, v, 0.19).scale.set(1.07, 1.1, 1);
            cut(body, gold, v, 0.16, 0, 0, 0.09);
            for (const s of [-1, 1])
                for (const x of [0.83, 0.99])
                    box(
                        body,
                        pink,
                        0.09,
                        0.43,
                        0.045,
                        x * s,
                        0.52 * x - 0.11,
                        0.19,
                    ).rotation.z = s * 0.51;
            star(body, 0.21, 0, -0.27, 0.2);
            moves.push((t) => {
                const a = (t * pi) / 1.33;
                body.rotation.z = t * 9;
                body.rotation.x = 0.65 * Math.cos(a);
                body.position.set(
                    (deflected ? 1 : -1) * 1.48 * Math.sin(a),
                    0.45 * Math.cos(a),
                    -0.8 * Math.cos(a),
                );
            });
            break;
        }
        case 'curtain': {
            drum(body, gold, 0.08, 3.8, 0, 1.2).rotation.z = pi / 2;
            for (const s of [-1, 1]) {
                const side = group(body, 1.7 * s, 0);
                ball(body, gold, 0.16, 1.9 * s, 1.2);
                for (let i = 0; i < 7; i++) {
                    const x = -s * (i + 0.5) * 0.245;
                    const fold = drum(
                        side,
                        s < 0 ? pink : lilac,
                        0.19,
                        2.4,
                        x,
                        0,
                        0,
                        0.15,
                    );
                    fold.scale.z = 0.75;
                    ball(side, gold, 0.189, x, -1.16).scale.y = 0.5;
                    ring(side, gold, 0.104, 0.025, x, 1.16).rotation.y = pi / 2;
                }
                moves.push((t) => {
                    side.scale.x =
                        0.21 +
                        0.79 *
                            Math.min(
                                1,
                                Math.max(0, (t - 0.15) * 2.1),
                                Math.max(0, (2.51 - t) * 2.4),
                            );
                });
            }
            break;
        }
        case 'pinata': {
            const cord = drum(body, cream, 0.024, 5, 0, 2.85);
            const horse = group(body);
            for (const s of [-1, 1]) {
                for (const z of [-0.25, 0.25])
                    box(horse, lilac, 0.3, 0.76, 0.27, s * 0.62, -0.69, z);
                box(
                    horse,
                    pink,
                    0.15,
                    0.41,
                    0.13,
                    0.95 + s * 0.12,
                    1.04,
                ).rotation.z = s * 0.21;
            }
            for (let i = 0; i < 5; i++) {
                const c = [lilac, blue, gold, pink, mint][i];
                box(horse, c, 1.78, 0.23, 0.79, 0, 0.33 - i * 0.196);
                box(horse, c, 0.46, 0.23, 0.59, 0.65, 0.79 - i * 0.19);
            }
            box(horse, lilac, 1.08, 0.44, 0.68, 1, 0.76);
            ball(horse, ink, 0.061, 0.86, 0.81, 0.34);
            box(horse, pink, 0.16, 0.53, 0.2, -0.99, 0.27).rotation.z = 0.76;
            moves.push((t) => {
                body.rotation.z = Math.sin(t * 6) * 0.27;
                const f = Math.max(0, t - impact);
                horse.position.y = -f * f * 4;
                horse.rotation.z = f * 3;
                cord.position.y = 2.85 + f * 4;
            });
            break;
        }
        case 'stamp':
        case 'paint': {
            if (kind === 'stamp') {
                box(body, ink, 1.68, 0.22, 1.02, 0, -0.71);
                box(body, lilac, 1.75, 0.3, 1.08, 0, -0.5);
                drum(body, pink, 0.65, 0.4, 0, -0.24, 0, 0.36);
                drum(body, gold, 0.28, 0.8, 0, 0.29);
                ball(body, gold, 0.56, 0, 0.79).scale.y = 0.54;
                moves.push((t) => {
                    body.position.y =
                        Math.min(1.42, Math.abs(t - impact) * 4) - 0.52;
                });
            } else {
                drum(body, mint, 0.65, 1.37, 0, 0, 0, 0.78);
                drum(body, pink, 0.765, 0.06, 0, 0.71);
                ring(body, cream, 0.78, 0.074, 0, 0.69).rotation.x = pi / 2;
                ring(body, ink, 0.79, 0.037, 0, 0.22, 0, pi).rotation.x = 0.45;
                star(body, 0.35, 0, 0, 0.74);
                moves.push((t) => {
                    body.rotation.z = -Math.min(2.26, t * 3.8);
                    body.position.y = 0.43;
                });
            }
            if (kind === 'paint') {
                for (const side of [-1, 1]) {
                    const spill = ball(
                        root,
                        side === 1 ? pink : mint,
                        1,
                        side * 0.61,
                        -1.34,
                        0.12,
                    );
                    moves.push((t) => {
                        const f = open(t);
                        spill.scale.set(f * 0.84, f * 0.11, f * 0.85);
                    });
                }
            } else {
                const barrier = group(root, 0, -1.23, 0.32);
                box(barrier, ink, 2.38, 0.68, 0.28);
                for (let i = -2; i <= 2; i++)
                    box(
                        barrier,
                        gold,
                        0.23,
                        0.62,
                        0.06,
                        i * 0.445,
                        0,
                        0.15,
                    ).rotation.z = -0.42;
                moves.push((t) => {
                    const f = open(t);
                    barrier.scale.setScalar(f);
                    barrier.position.y = -1.23 + 0.46 * f;
                });
            }
            break;
        }
        case 'soap':
        case 'bubbles':
        case 'washer': {
            if (kind === 'washer') {
                box(body, mint, 1.77, 2.1, 1.24, 0, 0, 0, 0.16);
                box(body, cream, 1.53, 0.39, 0.11, 0, 0.71, 0.64);
                for (const s of [-1, 1])
                    disc(body, pink, 0.11, 0.08, 0.56 * s, 0.72, 0.72);
                disc(body, ink, 0.666, 0.13, 0, -0.21, 0.65);
                const front = group(body, 0, -0.21, 0.76);
                ring(front, lilac, 0.538, 0.093);
                disc(front, blue, 0.48, 0.06);
                for (let i = 0; i < 3; i++)
                    ball(
                        front,
                        i ? cream : pink,
                        0.2,
                        0.29 * Math.cos(i * 2),
                        0.29 * Math.sin(i * 2),
                        0.05,
                    ).scale.z = 0.3;
                moves.push((t) => {
                    front.rotation.z = t * 9;
                    body.rotation.z = 0.057 * Math.sin(t * 34);
                });
            } else if (kind === 'soap') {
                box(body, pink, 2, 1.14, 0.86, 0, 0, 0, 0.32);
                print(body, 'POP', 1.14, 0, 0, 0.45);
                moves.push((t) => {
                    body.rotation.z = -0.42 + 0.3 * Math.cos(t * 7);
                    body.position.x = 0.8 * Math.sin(t * 5);
                });
            }
            for (let i = 0; i < 10; i++) {
                const b = group(root);
                const r =
                    kind === 'bubbles'
                        ? 0.32 + (i % 3) * 0.14
                        : 0.13 + (i % 3) * 0.08;
                const skin = ball(b, [0x61d4fd, 0x86efd4, 0xc098f2][i % 3], r);
                skin.material.transparent = true;
                skin.material.opacity = 0.52;
                ring(b, white, r, 0.015);
                ball(b, white, 0.14 * r, -0.4 * r, 0.45 * r, 0.81 * r);
                moves.push((t) => {
                    const f = (t * (reaction ? 0.91 : 0.58) + i * 0.37) % 1;
                    b.position.set(
                        Math.sin(i * 17 + t) * (1.08 + f),
                        f * 3.9 - 1.64,
                        0.77 * Math.cos(i * 4),
                    );
                    b.scale.setScalar(Math.min(1, f * 5, (1 - f) * 9));
                });
            }
            break;
        }
        case 'leak': {
            for (const s of [-1, 1]) {
                drum(body, lilac, 0.89, 0.19, 0, s * 1.12);
                drum(body, gold, 0.85, 0.063, 0, s * 0.99);
                const glass = drum(
                    body,
                    blue,
                    0.07,
                    0.94,
                    0,
                    s * 0.47,
                    0,
                    0.73,
                );
                glass.rotation.z = s < 0 ? pi : 0;
                glass.material.transparent = true;
                glass.material.opacity = 0.39;
                const sand = drum(body, gold, 0.06, 0.7, 0, s * 0.36, 0, 0.55);
                sand.rotation.z = s < 0 ? pi : 0;
                moves.push((t) => {
                    const f = T.MathUtils.clamp(t * 0.48, 0, 1);
                    const fill = s < 0 ? f : 1 - f;
                    sand.scale.setScalar(fill);
                    sand.position.y = s > 0 ? 0.36 * fill : -0.91 + 0.35 * fill;
                });
            }
            drum(body, gold, 0.033, 0.95, 0, -0.45);
            for (const s of [-1, 1]) drum(body, gold, 0.044, 2.08, 0.76 * s);
            moves.push((t) => {
                body.rotation.z = 0.21 * Math.sin(t * 4);
            });
            break;
        }
        case 'extension': {
            const cable = new T.CatmullRomCurve3(
                [
                    [-0.1, -0.38],
                    [-0.65, -1.08],
                    [-1.2, -0.3],
                    [-0.73, 0.14],
                    [0.44, -0.92],
                    [1.27, -0.56],
                ].map(([x, y]) => new T.Vector3(x, y, -0.4)),
            );
            mesh(body, new T.TubeGeometry(cable, 36, 0.094, 8), lilac);
            box(body, gold, 1.02, 1.12, 0.84, 0, 0.13, 0, 0.16);
            for (const s of [-1, 1])
                drum(body, white, 0.077, 0.63, 0.24 * s, 0.92);
            print(body, 'ϟ', 0.86, 0, 0.14, 0.43);
            box(body, cream, 0.46, 0.45, 0.48, 1.29, -0.55, -0.4);
            moves.push((t) => {
                body.rotation.z = -0.5 + 0.15 * Math.sin(t * 12);
            });
            break;
        }
        case 'borrow':
        case 'last_breath':
        case 'watch':
        case 'alarm':
        case 'overtime':
        case 'freeze': {
            const small = kind === 'borrow' || kind === 'last_breath';
            const clock = dial(
                body,
                small ? 0.67 : 0,
                small ? -0.55 : 0,
                small ? 0.63 : 0,
                small ? 0.61 : 0.91,
            );
            if (kind === 'borrow') {
                box(body, lilac, 2.56, 0.23, 0.98, 0, -0.87);
                for (const x of [-0.86, -0.29, 0.29, 0.86])
                    drum(body, cream, 0.18, 1.37, x, -0.1);
                box(body, ink, 2.48, 0.21, 0.97, 0, 0.62);
                cut(
                    body,
                    gold,
                    [
                        [-1.29, 0.7],
                        [0, 1.42],
                        [1.29, 0.7],
                    ],
                    0.86,
                );
                star(body, 0.25, 0, 0.95, 0.45);
                moves.push((t) => {
                    clock.position.x = 0.83 * Math.cos(t * 3);
                });
            } else if (kind === 'last_breath') {
                drum(body, cream, 0.12, 1.28, 0, 0.65);
                for (const s of [-1, 1]) {
                    const lung = ball(body, pink, 0.58, 0.64 * s, -0.1);
                    lung.rotation.z = s * 0.3;
                    moves.push((t) => {
                        lung.scale.set(
                            0.81 + 0.2 * Math.sin(t * 7),
                            1.56 + 0.21 * Math.sin(t * 7),
                            0.76,
                        );
                    });
                }
            } else if (kind === 'watch') {
                box(body, pink, 0.85, 2.9, 0.26, 0, 0, -0.23);
                box(body, pink, 0.21, 2.69, 0.13, 0, 0, 0.45).rotation.z =
                    -0.74;
            } else if (kind === 'alarm') {
                for (const s of [-1, 1]) {
                    const bell = ball(body, pink, 0.47, 0.74 * s, 0.75);
                    bell.scale.y = 0.56;
                    bell.rotation.z = -s * 0.69;
                    box(
                        body,
                        gold,
                        0.19,
                        0.53,
                        0.2,
                        0.58 * s,
                        -0.84,
                    ).rotation.z = s * 0.4;
                }
                star(body, 0.36, 0, 1.04, 0.17);
                moves.push((t) => {
                    body.rotation.z = 0.16 * Math.sin(t * 32);
                });
            } else if (kind === 'freeze') {
                const ice = box(body, blue, 2.15, 2.15, 1.9, 0, 0, 0, 0.21);
                ice.material.transparent = true;
                ice.material.opacity = 0.36;
                for (const s of [-1, 1])
                    box(
                        body,
                        white,
                        0.08,
                        0.62,
                        0.045,
                        0.67 * s,
                        0.63 * s,
                        0.96,
                    ).rotation.z = -0.83;
                moves.push((t) => {
                    ice.scale.setScalar(Math.min(1, t * 1.9));
                });
            } else {
                disc(body, lilac, 0.43, 0.21, 0.65, -0.62, 0.35);
                for (const a of [0, pi / 2])
                    box(
                        body,
                        white,
                        0.13,
                        0.57,
                        0.07,
                        0.65,
                        -0.62,
                        0.49,
                    ).rotation.z = a;
                cut(
                    body,
                    mint,
                    [
                        [-0.4, 0],
                        [0, 0.43],
                        [0.4, 0],
                        [0.19, 0],
                        [0.19, -0.37],
                        [-0.19, -0.37],
                        [-0.19, 0],
                    ],
                    0.22,
                    0.69,
                    0.8,
                    0.36,
                );
            }
            break;
        }
        case 'missing_word':
        case 'strike':
        case 'photobomb':
        case 'squatter':
        case 'singer':
        case 'artist': {
            const artist = kind === 'artist';
            const actor = print(
                body,
                artist ? '/plummo/base.svg' : '/bonuses/' + kind + '.svg',
                2.76,
                0,
                0,
                0,
            );
            if (artist) {
                const label = group(body, 0, -0.96, 0.14);
                box(label, ink, 2.5, 0.57, 0.13);
                for (const side of [-1, 1]) {
                    ball(label, mint, 0.1, 0.86 * side, -0.06, 0.1);
                    box(
                        label,
                        mint,
                        0.055,
                        0.23,
                        0.06,
                        0.94 * side,
                        0.055,
                        0.1,
                    );
                }
                print(label, '???', 0.78, 0, 0, 0.1, cream);
                const disguise = print(
                    body,
                    '/bonuses/artist.svg',
                    1.84,
                    0,
                    -0.12,
                    0.13,
                );
                moves.push((t) => {
                    const f = 1 - land(t);
                    disguise.position.y = -0.12 + f * 1.35;
                    disguise.rotation.z = -f * 0.68;
                    label.scale.setScalar(1 - f);
                });
            }
            if (kind === 'photobomb') {
                disc(body, ink, 0.34, 0.34, 0, -0.46, 0.18);
                ring(body, mint, 0.27, 0.055, 0, -0.46, 0.37);
                ball(body, blue, 0.19, 0, -0.46, 0.38);
            } else if (kind === 'singer') {
                for (let i = 0; i < 4; i++) {
                    const note = group(body, i % 2 ? 1.26 : -1.26, 0, 0.3);
                    ball(note, ink, 0.14).scale.y = 0.72;
                    box(note, ink, 0.055, 0.47, 0.08, 0.11, 0.2);
                    box(note, ink, 0.23, 0.09, 0.08, 0.2, 0.41).rotation.z =
                        -0.28;
                    moves.push((t) => {
                        note.position.y = ((t + i * 0.69) % 2.4) - 1;
                        note.rotation.z = 0.3 * Math.sin(t * 5 + i);
                    });
                }
            } else if (kind === 'squatter' || kind === 'strike') {
                const width = kind === 'strike' ? 1.65 : 1;
                drum(body, ink, 1.07, 0.2, 0, -1.08).scale.x = width;
                drum(body, gold, 1.08, 0.1, 0, -0.99).scale.x = width;
                drum(body, lilac, 0.99, 0.14, 0, -0.91).scale.x = width;
                if (kind === 'strike') {
                    for (const side of [-1, 1]) {
                        const marcher = actor.clone();
                        marcher.scale.setScalar(0.74);
                        marcher.position.set(side * 1.15, 0, -0.46);
                        body.add(marcher);
                        moves.push((t) => {
                            marcher.position.y =
                                -0.11 + 0.25 * Math.sin(t * 9 + side);
                            marcher.rotation.z =
                                -side * 0.19 + 0.13 * Math.cos(t * 8);
                        });
                    }
                }
            }
            moves.push((t) => {
                if (!artist) actor.rotation.z = 0.09 * Math.sin(t * 7);
                body.position.y = 0.22 * Math.abs(Math.sin(t * 6));
                if (kind === 'squatter')
                    body.position.x = 1.3 * Math.sin(t * 4);
            });
            break;
        }
        case 'sneeze': {
            box(body, lilac, 2.05, 0.82, 1.22, 0, -0.52, 0, 0.11);
            box(body, ink, 1.14, 0.07, 0.24, 0, -0.1);
            for (let i = 0; i < 4; i++) {
                const tissue = box(body, white, 0.86, 0.94, 0.045, 0, 0.33);
                moves.push((t) => {
                    const f = (t * 0.97 + i * 0.25) % 1;
                    tissue.position.set(
                        f * Math.sin(i * 8) * 1.48,
                        f * 2.35 - 0.08,
                        f * 0.8,
                    );
                    tissue.rotation.set(f * 3, f * i, f * 4);
                    tissue.scale.setScalar(Math.sin(pi * f));
                });
            }
            break;
        }
        case 'advert': {
            drum(body, gold, 0.22, 1.38, 0, 0, 0, 0.79).rotation.z = -pi / 2;
            box(body, lilac, 0.29, 0.97, 0.37, -0.29, -0.57).rotation.z = 0.36;
            box(body, cream, 0.44, 0.54, 0.56, -0.82, 0);
            disc(body, ink, 0.71, 0.09, 0.71).rotation.y = pi / 2;
            ring(body, pink, 0.8, 0.11, 0.72).rotation.y = pi / 2;
            moves.push((t) => {
                body.rotation.z = 0.19 * Math.sin(t * 11);
                body.rotation.y = -0.63;
            });
            break;
        }
        case 'translator':
        case 'alphabet':
        case 'accent': {
            for (const s of [-1, 1]) {
                const card = group(body);
                box(card, ink, 1.13, 1.57, 0.14);
                box(card, s < 0 ? lilac : cream, 1.04, 1.48, 0.09, 0, 0, 0.077);
                const glyph =
                    kind === 'accent'
                        ? s < 0
                            ? 'R'
                            : 'W'
                        : s < 0
                          ? 'A'
                          : kind === 'translator'
                            ? 'Ô'
                            : 'B';
                print(card, glyph, 1.13, 0, 0, 0.136, s < 0 ? white : ink);
                moves.push((t) => {
                    const a =
                        kind === 'alphabet' ? t * 3 : 0.32 * Math.sin(t * 4);
                    card.position.set(
                        0.78 * s * Math.cos(a),
                        0.31 * s * Math.sin(t * 4),
                        s * 0.68 * Math.sin(a),
                    );
                    card.rotation.set(0, 0.29 * s * Math.sin(t * 4), -0.23 * s);
                });
            }
            break;
        }
        case 'lock': {
            const shackle = group(body);
            ring(shackle, cream, 0.55, 0.13, 0, 0.59, 0, pi);
            for (const s of [-1, 1])
                drum(shackle, cream, 0.13, 0.76, 0.55 * s, 0.23);
            box(body, gold, 1.79, 1.38, 0.74, 0, -0.39, 0, 0.19);
            disc(body, ink, 0.19, 0.06, 0, -0.27, 0.39);
            box(body, ink, 0.18, 0.37, 0.06, 0, -0.56, 0.39);
            moves.push((t) => {
                shackle.position.y = Math.max(0, impact - t) * 0.78;
            });
            break;
        }
        case 'mystery': {
            box(body, lilac, 1.73, 1.47, 1.69, 0, -0.16);
            const lid = group(body, 0, 0.65);
            box(lid, pink, 1.85, 0.35, 1.84);
            box(lid, gold, 0.29, 0.38, 1.87);
            for (let i = 0; i < 4; i++) {
                const side = group(body);
                side.rotation.y = (pi * i) / 2;
                print(side, '?', 1.32, 0, -0.16, 0.85, cream);
            }
            moves.push((t) => {
                lid.position.y = 0.65 + 0.26 * Math.abs(Math.sin(t * 6));
                body.rotation.y = t * 3.4;
            });
            break;
        }
        case 'jelly': {
            drum(body, lilac, 1.17, 0.23, 0, -0.69);
            const jelly = group(body, 0, -0.61);
            drum(jelly, pink, 0.91, 1.19, 0, 0.61, 0, 0.62);
            ball(jelly, pink, 0.62, 0, 1.2).scale.y = 0.62;
            for (const s of [-1, 1])
                ball(jelly, ink, 0.074, 0.29 * s, 0.74, 0.72);
            ring(jelly, ink, 0.119, 0.026, 0, 0.58, 0.83, pi).rotation.z = pi;
            moves.push((t) => {
                const f = 0.2 * Math.sin(t * 13);
                jelly.scale.set(1 - f, 1 + f, 1 - f);
                jelly.rotation.z = 0.21 * Math.sin(t * 7);
            });
            break;
        }
        case 'speed':
        case 'scratch': {
            disc(body, ink, 1.12, 0.21);
            for (let i = 0; i < 4; i++)
                ring(body, 0x684182, 0.64 + i * 0.11, 0.013, 0, 0, 0.11);
            disc(body, lilac, 0.56, 0.05, 0, 0, 0.12);
            disc(body, gold, 0.2, 0.07, 0, 0, 0.15);
            disc(body, ink, 0.061, 0.08, 0, 0, 0.17);
            for (const s of [-1, 1]) {
                if (kind === 'speed')
                    cut(
                        body,
                        cream,
                        [
                            [-0.16, -0.21],
                            [-0.16, 0.21],
                            [0.16, 0],
                        ],
                        0.055,
                        0.46 + s * 0.19,
                        0.61,
                        0.18,
                    );
                else
                    box(
                        body,
                        white,
                        0.046,
                        0.83,
                        0.03,
                        s * 0.64,
                        0.22 * s,
                        0.16,
                    ).rotation.z = -0.41;
            }
            moves.push((t) => {
                body.rotation.z =
                    kind === 'speed' ? -5 * t * t : Math.sin(t * 13) * 0.86;
                body.rotation.x = -0.43;
            });
            break;
        }
        case 'giant':
        case 'clumsy': {
            const thick = kind === 'giant';
            pencil(body);
            if (!thick)
                print(body, '/bonuses/clumsy.svg', 1.45, -0.4, -0.16, 0.31);
            const points = Array.from(
                { length: 49 },
                (_, i) =>
                    new T.Vector3(
                        (i - 24) * 0.066,
                        -1 + 0.17 * Math.sin(i * (thick ? 0.17 : 0.61)),
                        0,
                    ),
            );
            const line = mesh(
                root,
                new T.TubeGeometry(
                    new T.CatmullRomCurve3(points),
                    48,
                    thick ? 0.13 : 0.052,
                    6,
                ),
                pink,
            );
            moves.push((t) => {
                const f = T.MathUtils.smoothstep(t, 0.16, 2.13);
                const point = points[Math.round(f * 48)];
                line.geometry.setDrawRange(0, Math.floor(f * 48) * 36);
                const angle = thick ? -0.49 : -0.37 + 0.36 * Math.sin(t * 18);
                body.rotation.z = angle;
                body.position.set(
                    point.x - 1.47 * Math.sin(angle),
                    point.y + 1.47 * Math.cos(angle),
                    0.05,
                );
            });
            break;
        }
        case 'mirror': {
            box(body, gold, 1.52, 1.86, 0.34, 0, 0.23, 0, 0.17);
            box(body, blue, 1.29, 1.63, 0.19, 0, 0.23, 0.14, 0.12);
            box(body, lilac, 0.36, 0.83, 0.31, 0, -1);
            for (const i of [0, 1])
                box(
                    body,
                    white,
                    0.08,
                    0.74,
                    0.046,
                    0,
                    0.57 - i * 0.3,
                    0.26,
                ).rotation.z = -1.06;
            print(body, '↔', 1, 0, -0.18, 0.25);
            moves.push((t) => {
                body.rotation.y =
                    pi * 2 * T.MathUtils.smoothstep(t, 0.61, 1.69);
            });
            break;
        }
        default:
            kind satisfies never;
    }
    return {
        root,
        impact,
        move(t: number) {
            for (const move of moves) move(t);
        },
    };
}
