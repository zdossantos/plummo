import { expect, test } from 'bun:test';
import { appendPoint, chainPoint } from '../../resources/js/lib/chain';
test('phone pointer capture clamps to the portable square drawing', () => {
    expect(chainPoint(-1, 612, { left: 50, top: 50, width: 200 })).toEqual([
        0, 1000,
    ]);
    expect(chainPoint(150, 100, { left: 50, top: 50, width: 200 })).toEqual([
        500, 250,
    ]);
});
test('long gestures stay continuous and respect all three chain limits', () => {
    const lines: number[][][] = [];
    for (let i = 0; i < 3500; i++) appendPoint(lines, [i % 1000, 25], i === 0);
    expect(lines.flat()).toHaveLength(3000);
    expect(lines[1]![0]).toEqual(lines[0]!.at(-1)!);
    expect(lines.every((l) => l.length <= 200)).toBe(true);
    const taps: number[][][] = [];
    for (let i = 0; i < 110; i++) appendPoint(taps, [i, 25], true);
    expect(taps).toHaveLength(100);
});
