<?php

namespace App\Http\Middleware;

use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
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
            'translations' => ['extras' => __('extras'), 'studio' => __('studio'), 'recap' => __('recap'), 'party' => __('party'), 'memories' => __('memories'), 'home' => __('home'), 'rooms' => __('rooms'), 'plummo' => __('plummo'), 'admin' => __('admin'), 'interface' => __('interface')],
        ];
    }
}
