import { expect, test } from 'bun:test';
import { needsSound, ovation } from '../../resources/js/lib/roomEnergy';
test('only blocks a pending music round when screen audio is lost', () => {
    const program = ['quiz', 'blind_test'];
    expect(needsSound(program, 0, false)).toBe(false);
    expect(needsSound(program, 1, false)).toBe(true);
    expect(needsSound(program, 1, true)).toBe(false);
});
test('counts distinct active reactions and ignores stale applause', () => {
    const chats = [
        { message: '👏', expiresAt: 6 },
        { message: '👏', expiresAt: 7 },
        { message: '🔥', expiresAt: 7 },
        undefined,
    ];
    expect(ovation(chats, 5)).toBe('👏');
    expect(ovation(chats, 6)).toBeNull();
    expect(ovation([...chats, { message: '🔥', expiresAt: 7 }], 5)).toBeNull();
});
