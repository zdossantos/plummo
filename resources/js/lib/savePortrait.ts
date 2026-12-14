import type { Ref } from 'vue';
// Detached SVGs have no access to the page's expression stylesheet.
function serialize(photo: SVGSVGElement) {
    const copy = photo.cloneNode(true) as SVGSVGElement;
    const selector = '[data-ink],[data-plummo-part]';
    const parts = copy.querySelectorAll<SVGElement>(selector);
    photo.querySelectorAll(selector).forEach((part, i) => {
        const style = getComputedStyle(part);
        parts[i].style.display = style.display;
        for (const property of ['translate', 'rotate', 'scale'] as const)
            parts[i].style[property] = style[property];
    });
    return new XMLSerializer().serializeToString(copy);
}
export async function savePortrait(
    portrait: Ref<SVGSVGElement | undefined>,
    shareFailed: Ref<boolean>,
    share = false,
    filename = 'Plummo',
) {
    shareFailed.value = false;
    if (!portrait.value) return;
    const xml = serialize(portrait.value);
    const image = new Image();
    const link = document.createElement('a');
    link.download = filename + '.svg';
    link.href = image.src =
        'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml);
    try {
        await image.decode();
        const canvas = document.createElement('canvas');
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
        const context = canvas.getContext('2d');
        if (context) {
            context.drawImage(image, 0, 0);
            if (share) {
                const blob = await new Promise<Blob | null>((resolve) =>
                    canvas.toBlob(resolve, 'image/png'),
                );
                if (!portrait.value || serialize(portrait.value) !== xml)
                    return;
                if (blob) {
                    const files = [
                        new File([blob], filename + '.png', {
                            type: 'image/png',
                        }),
                    ];
                    if (navigator.canShare({ files })) {
                        await navigator.share({ files });
                        return;
                    }
                }
            } else {
                link.href = canvas.toDataURL('image/png');
                link.download = filename + '.png';
            }
        }
    } catch (error) {
        if (
            share &&
            error instanceof DOMException &&
            error.name === 'AbortError'
        )
            return;
        /* The same standalone SVG remains available if rasterisation fails. */
    }
    if (share) {
        shareFailed.value = true;
        return;
    }
    if (portrait.value && serialize(portrait.value) === xml) link.click();
}
