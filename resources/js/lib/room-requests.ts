type Ticket = { controller: AbortController; background: boolean };
export class RoomRequests {
    private active: Ticket | null = null;
    private presenceUntil = 0;
    private actionsUntil = 0;

    throttle(background: boolean, retryAfter: string | null) {
        // Laravel returns Retry-After in seconds. Use a short fallback for missing headers.
        const delay = Math.max(1, Number(retryAfter) || 2) * 1000;
        if (background) this.presenceUntil = Date.now() + delay;
        else this.actionsUntil = Date.now() + delay;
    }

    remaining(background: boolean) {
        const until = background ? this.presenceUntil : this.actionsUntil;
        return Math.max(0, until - Date.now());
    }

    get pending() {
        return this.active !== null;
    }
    get busy() {
        return this.active !== null && !this.active.background;
    }
    begin(background: boolean): Ticket | null {
        if (this.remaining(background)) return null;
        if (this.active && (background || !this.active.background)) return null;
        this.active?.controller.abort();
        return (this.active = {
            controller: new AbortController(),
            background,
        });
    }
    current(ticket: Ticket) {
        return this.active === ticket;
    }
    finish(ticket: Ticket) {
        if (!this.current(ticket)) return false;
        this.active = null;
        return true;
    }
    abort() {
        this.active?.controller.abort();
        this.active = null;
    }
}
