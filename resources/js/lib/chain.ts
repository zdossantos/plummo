export function chainPoint(
    x: number,
    y: number,
    box: Pick<DOMRect, 'left' | 'top' | 'width'>,
) {
    const coordinate = (n: number) =>
        Math.round(Math.max(0, Math.min(1, n / box.width)) * 1000);
    return [coordinate(x - box.left), coordinate(y - box.top)];
}
export function pointCount(lines: number[][][]) {
    return lines.reduce((n, line) => n + line.length, 0);
}
export function appendPoint(
    lines: number[][][],
    point: number[],
    start: boolean,
) {
    const last = lines.at(-1);
    const count = pointCount(lines);
    if (count >= 3000) return false;
    if (start || !last || last.length >= 200) {
        if (lines.length >= 100) return false;
        // Share the end point between consecutive segments of a long gesture.
        lines.push(
            start || !last || count === 2999 ? [point] : [last.at(-1)!, point],
        );
    } else last.push(point);
    return true;
}
