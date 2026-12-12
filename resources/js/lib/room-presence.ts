import type { RoomRequests } from './room-requests';

function schedule(run: () => void, delay: number) {
    const timer = setTimeout(run, delay);
    return () => clearTimeout(timer);
}

// One timer for the HTTP fallback, Reverb invalidations and reconnects.
// Only presence is retried. Player actions always take priority and never replay.
export class RoomPresence {
    private active = false;
    private due = false;
    private dirty = false;
    private retryDelay = 0;
    private cancel?: () => void;

    constructor(
        private readonly requests: RoomRequests,
        private readonly refresh: () => void,
        private readonly drawing: () => boolean,
        private readonly later = schedule,
    ) {}

    resume() {
        this.active = true;
        this.retryDelay = 0;
        this.run();
    }

    pause() {
        this.active = false;
        this.due = false;
        this.dirty = false;
        if (!this.requests.busy) this.requests.abort();
        this.clearTimer();
    }

    private clearTimer() {
        this.cancel?.();
        this.cancel = undefined;
    }

    invalidate() {
        if (
            !this.active ||
            this.retryDelay ||
            this.dirty ||
            this.due ||
            this.requests.remaining(true)
        )
            return;
        this.dirty = true;
        if (this.requests.pending) this.clearTimer();
        else this.arm(150);
    }

    private arm(delay: number) {
        this.cancel?.();
        this.cancel = this.later(() => this.run(), delay);
    }

    private run() {
        this.clearTimer();
        this.dirty = false;
        const wait = this.requests.remaining(true);
        if (wait) return this.arm(wait);
        this.due = this.requests.pending;
        if (!this.due) this.refresh();
    }

    // Undefined means a player action completed, possibly replacing a poll.
    settled(presenceSucceeded?: boolean) {
        if (!this.active) return;
        if (this.requests.remaining(true)) {
            this.due = false;
            this.retryDelay = 0;
            this.run();
            return;
        }
        if (this.due) return this.run();
        if (presenceSucceeded === false) {
            this.dirty = false;
            this.retryDelay = Math.min(8000, this.retryDelay * 2 || 2000);
            this.arm(this.retryDelay);
            return;
        }
        if (this.cancel) return;
        // A fresh snapshot or a player action replacing a retry ends the backoff.
        this.retryDelay = 0;
        this.arm(this.dirty ? 150 : this.drawing() ? 300 : 2000);
    }
}
