import Echo from 'laravel-echo';
import Pusher from 'pusher-js';

export type Realtime = {
    key: string;
    host: string;
    port: number;
    scheme: string;
};

export function subscribeRoom(
    code: string,
    realtime: Realtime,
    token: string,
    invalidate: () => void,
) {
    const echo = new Echo({
        broadcaster: 'reverb',
        withoutInterceptors: true,
        client: new Pusher(realtime.key, {
            wsHost: realtime.host,
            wsPort: realtime.port,
            wssPort: realtime.port,
            forceTLS: realtime.scheme === 'https',
            enabledTransports: ['ws', 'wss'],
            cluster: '',
            disableStats: true,
            channelAuthorization: {
                endpoint: `/rooms/${code}/broadcast-auth`,
                transport: 'ajax',
                headers: { 'X-CSRF-TOKEN': token },
            },
        }),
    });
    echo.private(`room.${code}`).listen('.room.changed', invalidate);
    return () => {
        echo.leave(`room.${code}`);
        echo.disconnect();
    };
}
