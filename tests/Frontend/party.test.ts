import { expect, test } from 'bun:test';
import {
    wheelRotation,
    wheelRemaining,
    partyStandings,
} from '../../resources/js/lib/party';

test('wheel stops with the actual server choice centered at the top', () => {
    for (let n = 2; n <= 12; n++) {
        const options = Array.from({ length: n }, (_, i) => String(i));
        for (const [index, choice] of options.entries()) {
            const turn = wheelRotation(options, choice);
            expect(turn).toBeGreaterThanOrEqual(1080);
            expect((turn + (index * 360) / n) / 360).toBeCloseTo(4);
        }
    }
    expect(wheelRotation([], null)).toBe(0);
    expect(wheelRotation(['cups'], 'cups')).toBe(0);
    expect(wheelRotation(['cups', 'hide'], 'unknown')).toBe(0);
});

test('server clock prevents wheel replay on reload and skips motion if requested', () => {
    expect(wheelRemaining(103, 100, false)).toBe(3);
    expect(wheelRemaining(103, 102.5, false)).toBe(0.5);
    expect(wheelRemaining(103, 104, false)).toBe(0);
    expect(wheelRemaining(103, 101, true)).toBe(0);
    expect(wheelRemaining(null, 101, false)).toBe(0);
});

test('show tied winners without leaking removed players or switching tied names', () => {
    const players = [
        { id: 1, name: 'Jo' },
        { id: 2, name: 'Jo' },
        { id: 3, name: 'Sam' },
        { id: 4, name: 'Liz' },
    ];
    const rows = partyStandings(players, { 1: 2, 2: 4, 3: 4, 5: 7 });
    expect(rows.map((p) => [p.id, p.rank, p.value])).toEqual([
        [2, 1, 4],
        [3, 1, 4],
        [1, 3, 2],
    ]);
    expect(players[0].id).toBe(1);
});
