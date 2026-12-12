<?php

use Illuminate\Http\Exceptions\ThrottleRequestsException;
use Illuminate\Http\Request;
use Illuminate\Routing\Middleware\ThrottleRequests;
use Illuminate\Support\Facades\Route;

// Exercise the real route limits without running the room transactions hundreds of times.
function roomTraffic(string $code, string $action, int $count = 1): void
{
    $request = Request::create("/rooms/$code/$action", 'POST');
    $route = Route::getRoutes()->match($request);
    $request->setRouteResolver(fn () => $route);
    $middleware = collect($route->gatherMiddleware())->first(fn ($name) => str_starts_with($name, 'throttle:'));
    $parameters = explode(',', substr($middleware, strlen('throttle:')));
    $limiter = app(ThrottleRequests::class);

    for ($i = 0; $i < $count; $i++) {
        $limiter->handle($request, fn () => response()->noContent(), ...$parameters);
    }
}

it('isolates room presence from actions and adjacent rooms on the same network', function () {
    $this->freezeTime();
    roomTraffic('ABCDEF', 'presence', 300);
    expect(fn () => roomTraffic('abcdef', 'screen-presence'))->toThrow(function (ThrottleRequestsException $e) {
        expect((int) $e->getHeaders()['Retry-After'])->toBe(10);
    });
    roomTraffic('ABCDEF', 'ready', 150);
    expect(fn () => roomTraffic('ABCDEF', 'answer'))->toThrow(ThrottleRequestsException::class);
    roomTraffic('GHIJKL', 'presence');
    roomTraffic('GHIJKL', 'ready');
    $this->travel(10)->seconds();
    roomTraffic('ABCDEF', 'presence');
});

it('bounds aggregate room traffic across codes on one network', function () {
    $this->freezeTime();
    foreach (['ABCDEF', 'GHIJKL', 'MNOPQR'] as $code) {
        roomTraffic($code, 'presence', 300);
    }
    expect(fn () => roomTraffic('STUVWX', 'ready'))->toThrow(ThrottleRequestsException::class);
    $this->travel(10)->seconds();
    roomTraffic('STUVWX', 'ready');
});
