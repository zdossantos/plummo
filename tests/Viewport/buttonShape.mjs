import assert from 'node:assert/strict';

export async function assertButtonShape(page, selector) {
    // Let resize notifications settle after a mode switch.
    await page.evaluate(
        () =>
            new Promise((resolve) =>
                requestAnimationFrame(() =>
                    requestAnimationFrame(() => resolve()),
                ),
            ),
    );
    const shapes = await page.locator(selector).evaluateAll((buttons) =>
        buttons
            .filter((el) => el.offsetWidth && el.offsetHeight)
            .map((el) => {
                // Quiz controllers draw the border on the wrapper, outside the label.
                const box = el.closest('.game-choice') ?? el;
                return {
                    name: el.className,
                    edge: Math.min(box.offsetWidth, box.offsetHeight),
                    radius: getComputedStyle(el).borderRadius,
                };
            }),
    );
    assert.ok(shapes.length, selector);
    for (const { name, edge, radius } of shapes) {
        assert.match(radius, /^\d+px$/, name);
        assert.ok(
            Math.abs(parseFloat(radius) - edge * 0.3) <= 1,
            `${name}: ${radius} on ${edge}px`,
        );
    }
}
