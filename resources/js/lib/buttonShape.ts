import type { ObjectDirective } from 'vue';

// CSS percentage corners turn elliptical on wide buttons. Use the shorter
// edge of the untransformed border box so pressed states keep the same curve.
let observer: ResizeObserver | undefined;

export const vButtonShape: ObjectDirective<HTMLElement> = {
    mounted(el) {
        observer ??= new ResizeObserver((entries) => {
            for (const { target, borderBoxSize } of entries) {
                const box = borderBoxSize[0];
                if (!box || !(target instanceof HTMLElement)) continue;
                const edge = Math.min(box.inlineSize, box.blockSize);
                if (edge > 0) {
                    target.style.setProperty(
                        '--button-radius',
                        Math.round(edge * 0.3) + 'px',
                    );
                }
            }
        });
        observer.observe(el, { box: 'border-box' });
    },
    unmounted(el) {
        observer?.unobserve(el);
    },
};
