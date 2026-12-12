import { expect, test } from 'bun:test';
import { currentMemory, photoSeats } from '../../resources/js/lib/memories';

test('a late join resumes the current scene and cannot restart the awards', () => {
    const awards = ['majority', 'bluff', 'climb'];
    expect(currentMemory(awards, 100, 99)).toBeUndefined();
    expect(currentMemory(awards, 100, 101)).toBe('majority');
    expect(currentMemory(awards, 100, 108)).toBe('bluff');
    expect(currentMemory(awards, 100, 117)).toBe('climb');
    expect(currentMemory(awards, 100, 118)).toBeUndefined();
    expect(currentMemory(awards, null, 104)).toBeUndefined();
    expect(currentMemory([], 100, 102)).toBeUndefined();
});

test('the portrait keeps up to eight guests within a 1200 by 900 frame', () => {
    for (const count of [1, 4, 5, 8]) {
        const seats = photoSeats(count);
        expect(seats).toHaveLength(count);
        expect(new Set(seats.map(({ x, y }) => x + ':' + y)).size).toBe(count);
        for (const { x, y } of seats) {
            expect(x >= 135 && x <= 1065 && y >= 210 && y <= 700).toBeTrue();
        }
    }
});

test('the card leaves space for three rows of titles and stats only at results', () => {
    const finalSeats = photoSeats(8, true);
    expect(finalSeats[0].y - 165 * 0.9).toBeGreaterThan(110);
    expect(finalSeats[4].y + 190 * 0.9).toBeLessThan(805);
    expect(finalSeats[4].y - finalSeats[0].y).toBeGreaterThanOrEqual(355 * 0.9);
    expect(photoSeats(8)[4].y).toBe(671);
});
