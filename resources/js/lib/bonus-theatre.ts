import * as T from 'three';
import { makeProp } from './bonus-props';
import type { BonusLaunchEvent } from './bonus-launch';
import { bonusScenes } from './bonus-scenes';
import { foldedStar, paperGrain } from './studioSet';

function launch(event: BonusLaunchEvent, start: number, grain: T.Texture) {
    const { root, move, impact } = makeProp(event, grain);
    const group = new T.Group();
    group.add(root);
    const origin = document
        .querySelector('[data-dock-player="' + event.actorId + '"]')
        ?.getBoundingClientRect();
    const x = origin?.width
        ? (origin.left + origin.width / 2 - innerWidth / 2) / innerHeight
        : 0;
    const y = origin?.height
        ? (innerHeight / 2 - origin.top) / innerHeight
        : -0.4;
    const family = bonusScenes[event.kind];
    const burst = new T.InstancedMesh(
        family === 'shield' && event.reaction
            ? new T.DodecahedronGeometry(0.81)
            : family === 'paint'
              ? new T.SphereGeometry(0.83, 8, 6)
              : family === 'bubbles'
                ? new T.SphereGeometry(0.11, 8, 6)
                : family === 'pinata'
                  ? new T.BoxGeometry(0.13, 0.21, 0.03)
                  : foldedStar(),
        new T.MeshPhongMaterial({ side: T.DoubleSide }),
        family === 'pinata' ? 42 : 16,
    );
    burst.frustumCulled = false;
    const stamp = new T.Object3D();
    const colors =
        family === 'paint'
            ? [0xff4479, 0x46d5be]
            : family === 'shield'
              ? [0xffad48, 0xb85234, 0xffea9f]
              : [0xffd25c, 0xff6694, 0xfff0b4, 0x68e4d7, 0xc291ff];
    for (let i = 0; i < burst.count; i++)
        burst.setColorAt(i, new T.Color(colors[i % colors.length]));
    group.add(burst);
    const shadow = new T.Mesh(
        new T.CircleGeometry(1, 36),
        new T.MeshBasicMaterial({
            transparent: true,
            opacity: 0.27,
            color: 0x240d31,
            depthWrite: false,
        }),
    );
    shadow.position.set(0, -1.62, -0.54);
    shadow.scale.set(1.09, 0.16, 1);
    group.add(shadow);
    function frame(t: number, lane: number, aspect: number) {
        const enter = 1 - Math.pow(Math.max(0, 1 - t / 0.62), 3);
        const exit = T.MathUtils.smoothstep(
            t,
            Math.max(2.1, impact + 0.08),
            2.77,
        );
        const size =
            Math.min(1, aspect * (lane ? 0.57 : 0.95)) * (lane ? 0.82 : 1);
        group.scale.setScalar(size);
        group.position.x = lane * Math.min(2.55, aspect * 1.52);
        root.position.set(
            x * 7 * (1 - enter),
            y * 7 * (1 - enter) +
                0.43 * Math.sin(enter * Math.PI) +
                0.09 * Math.sin(t * 5) +
                exit * 1.4,
            -3.6 * (1 - enter) + 0.48 * Math.sin(enter * Math.PI) + exit * 3,
        );
        root.rotation.set(
            0.16 * Math.cos(t * 3),
            -1.42 * (1 - enter) + 0.5 * Math.sin(3.76 * t) + exit * 1.25,
            0.13 * Math.sin(t * 4),
        );
        root.scale.setScalar((0.12 + 0.88 * enter) * (1 - exit));
        move(t);
        shadow.material.opacity = 0.29 * enter * (1 - exit);
        shadow.scale.x = 0.94 + 0.15 * Math.sin(t * 5);
        const age = t - impact;
        burst.visible = age >= 0 && age < 1.6;
        if (!burst.visible) return;
        for (let i = 0; i < burst.count; i++) {
            const a = i * 2.4;
            const reach =
                (1.34 + 0.42 * (i % 4)) *
                (1 - Math.pow(1 - Math.min(1, age * 1.6), 3));
            const rise =
                family === 'bubbles' ? age * 1.8 : age * (1.9 - age * 2.1);
            stamp.position.set(
                reach * Math.cos(a),
                0.73 * reach * Math.sin(a) + rise,
                Math.sin(i * 7) * reach * 0.78,
            );
            stamp.rotation.set(
                0.53 * Math.sin(age * 5 + i),
                0.74 * Math.cos(age * 7 + i),
                age * 6 + i,
            );
            stamp.scale.setScalar(
                (family === 'pinata' || family === 'bubbles'
                    ? 1
                    : 0.1 + 0.046 * (i % 4)) *
                    Math.min(1, age * 10, (1.6 - age) * 2) *
                    (1 - exit),
            );
            stamp.updateMatrix();
            burst.setMatrixAt(i, stamp.matrix);
        }
        burst.instanceMatrix.needsUpdate = true;
    }
    return {
        id: event.id,
        group,
        frame,
        start,
        dispose() {
            group.removeFromParent();
            burst.dispose();
            const materials = new Set<
                T.MeshBasicMaterial | T.MeshPhongMaterial
            >();
            group.traverse((o) => {
                if (o instanceof T.Mesh) {
                    o.geometry.dispose();
                    materials.add(o.material);
                }
            });
            for (const material of materials) {
                if (material.map !== grain) material.map?.dispose();
                material.dispose();
            }
        },
    };
}

// One transparent foreground above the DOM game. The two impacts share
// its depth buffer and frame loop, independently of the backdrop's camera.
export function createBonusStage(canvas: HTMLCanvasElement, fail: () => void) {
    const renderer = new T.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
    });
    const scene = new T.Scene();
    const grain = paperGrain();
    const camera = new T.PerspectiveCamera(38, 1, 0.1, 30);
    camera.position.z = 9;
    const key = new T.DirectionalLight(0xffefd7, 2.15);
    key.position.set(-4, 7, 5);
    const rim = new T.DirectionalLight(0xffb0d7, 2.7);
    rim.position.set(3, 3, -4);
    scene.add(key, rim, new T.HemisphereLight(0xfffaff, 0xffd2ea, 1.63));
    let active: ReturnType<typeof launch>[] = [];
    let raf = 0,
        last = 0;
    function draw(now: number) {
        const aspect = innerWidth / innerHeight;
        const width = Math.min(innerWidth, 1280, Math.round(1280 * aspect));
        if (camera.aspect !== aspect || canvas.width !== width) {
            renderer.setSize(width, Math.round(width / aspect), false);
            camera.aspect = aspect;
            camera.updateProjectionMatrix();
        }
        for (const [i, item] of active.entries())
            item.frame(
                Math.max(0, (now - item.start) / 1000),
                active.length === 1 ? 0 : i * 2 - 1,
                aspect,
            );
        renderer.render(scene, camera);
        last = now;
    }
    function animate(now: number) {
        try {
            if (now - last >= 30) draw(now);
            if (active.some((item) => now - item.start < 2800))
                raf = requestAnimationFrame(animate);
        } catch {
            fail();
        }
    }
    function clear() {
        cancelAnimationFrame(raf);
        for (const item of active) item.dispose();
        active = [];
    }
    return {
        show(events: BonusLaunchEvent[], start: number) {
            cancelAnimationFrame(raf);
            for (const item of active)
                if (!events.some((e) => e.id === item.id)) item.dispose();
            active = events.map((event) => {
                const old = active.find((item) => item.id === event.id);
                if (old) return old;
                const item = launch(event, start, grain);
                scene.add(item.group);
                return item;
            });
            draw(performance.now());
            raf = requestAnimationFrame(animate);
        },
        clear,
        dispose() {
            clear();
            grain.dispose();
            renderer.dispose();
        },
    };
}
