<?php

namespace App\Http\Middleware;

use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /** @return array<string, mixed> */
    public function share(Request $request): array
    {
        return [
            ...parent::share($request),
            'name' => config('app.name'),
            'locale' => app()->getLocale(),
            'realtime' => config('broadcasting.default') === 'reverb' ? [
                'key' => config('broadcasting.connections.reverb.key'),
                'host' => config('reverb.public.host'),
                'port' => config('reverb.public.port'),
                'scheme' => config('reverb.public.scheme'),
            ] : null,
            'translations' => fn () => $this->translations($request),
        ];
    }

    /** @return array<string, mixed> */
    private function translations(Request $request): array
    {
        $groups = match (true) {
            $request->is('admin', 'admin/*') => ['admin', 'interface'],
            $request->routeIs('home', 'guide') => ['rooms', 'home', 'interface'],
            $request->routeIs('dev.plummo-animations') => ['plummo', 'interface'],
            default => ['extras', 'studio', 'recap', 'party', 'memories', 'home', 'rooms', 'plummo', 'interface'],
        };

        return array_combine($groups, array_map(fn ($group) => __($group), $groups));
    }
}
