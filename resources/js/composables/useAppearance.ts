import { ref } from 'vue';
import type { Appearance } from '@/types';

const appearance = ref<Appearance>('system');

function applyTheme() {
    const dark =
        appearance.value === 'dark' ||
        (appearance.value === 'system' &&
            window.matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.classList.toggle('dark', dark);
}

export function initializeTheme() {
    if (typeof window === 'undefined') return;
    try {
        const saved = localStorage.getItem('appearance');
        appearance.value =
            saved === 'light' || saved === 'dark' ? saved : 'system';
    } catch {
        // Private browsing can block even reading localStorage.
    }
    applyTheme();
    window
        .matchMedia('(prefers-color-scheme: dark)')
        .addEventListener('change', applyTheme);
}

function updateAppearance(value: Appearance) {
    appearance.value = value;
    applyTheme();
    try {
        localStorage.setItem('appearance', value);
        document.cookie = `appearance=${value};path=/;max-age=31536000;SameSite=Lax`;
    } catch {
        // Keep this tab usable when persistence is disabled.
    }
}

export function useAppearance() {
    return { appearance, updateAppearance };
}
