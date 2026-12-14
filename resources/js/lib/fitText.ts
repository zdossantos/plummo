import type { ObjectDirective } from 'vue';

// Each label has a CSS size ceiling and a bounded box. Fit only overflowing
// text, after layout, including when a card is reused for another round.
function fit(el: HTMLElement) {
    if (!el.clientWidth) return;
    el.style.removeProperty('font-size');
    const fits = () =>
        el.scrollHeight <= el.clientHeight + 1 &&
        el.scrollWidth <= el.clientWidth + 1;
    if (fits()) return;
    let high = Math.floor(parseFloat(getComputedStyle(el).fontSize));
    let low = Math.min(12, high);
    while (low < high) {
        const size = Math.ceil((high + low) / 2);
        el.style.fontSize = size + 'px';
        if (fits()) low = size;
        else high = size - 1;
    }
    el.style.fontSize = low + 'px';
}

const observers = new WeakMap<HTMLElement, ResizeObserver>();
export const vFitText: ObjectDirective<HTMLElement, string> = {
    mounted(el) {
        const observer = new ResizeObserver(() => fit(el));
        observers.set(el, observer);
        observer.observe(el);
        void document.fonts.ready.then(() => {
            if (el.isConnected) fit(el);
        });
    },
    updated(el, { value, oldValue }) {
        if (value !== oldValue) fit(el);
    },
    unmounted(el) {
        observers.get(el)?.disconnect();
        observers.delete(el);
    },
};
