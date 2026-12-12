import { expect, test } from 'bun:test';
import {
    initializeTheme,
    useAppearance,
} from '../../resources/js/composables/useAppearance';

test('blocked storage never prevents startup, theme changes or following the OS', () => {
    const saved = ['window', 'document', 'localStorage'].map(
        (key) =>
            [key, Object.getOwnPropertyDescriptor(globalThis, key)] as const,
    );
    let dark = false;
    let changed = () => {};
    const media = {
        matches: true,
        addEventListener(_: string, listener: () => void) {
            changed = listener;
        },
    };
    const denied = () => {
        throw new Error('Storage disabled');
    };
    try {
        Object.defineProperties(globalThis, {
            window: { configurable: true, value: { matchMedia: () => media } },
            document: {
                configurable: true,
                value: {
                    documentElement: {
                        classList: {
                            toggle(_: string, value: boolean) {
                                dark = value;
                            },
                        },
                    },
                    set cookie(_: string) {
                        denied();
                    },
                },
            },
            localStorage: { configurable: true, get: denied },
        });
        initializeTheme();
        const { appearance, updateAppearance } = useAppearance();
        expect(dark).toBe(true);
        updateAppearance('light');
        expect(dark).toBe(false);
        changed();
        expect(appearance.value).toBe('light');
        expect(dark).toBe(false);
        updateAppearance('system');
        expect(dark).toBe(true);
        media.matches = false;
        changed();
        expect(dark).toBe(false);
    } finally {
        for (const [key, descriptor] of saved) {
            if (descriptor) Object.defineProperty(globalThis, key, descriptor);
            else Reflect.deleteProperty(globalThis, key);
        }
    }
});
