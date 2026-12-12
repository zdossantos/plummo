<?php

namespace App\Providers;

use App\Services\PlayCounts;
use Carbon\CarbonImmutable;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Date;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Validation\Rules\Password;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        $this->configureDefaults();
        PlayCounts::listen();

        // Keep Retry-After below the 15-second disconnect threshold, even on shared Wi-Fi.
        RateLimiter::for('room-traffic', function (Request $request): array {
            $ip = $request->ip();
            $code = strtoupper((string) $request->route('code'));
            $presence = $request->routeIs('rooms.presence', 'rooms.screen-presence');
            $bucket = $presence ? 'presence' : 'actions';

            return [
                Limit::perSecond(900, 10)->by($ip),
                Limit::perSecond($presence ? 300 : 150, 10)->by("$ip|$code|$bucket"),
            ];
        });
    }

    /**
     * Configure default behaviors for production-ready applications.
     */
    protected function configureDefaults(): void
    {
        Date::use(CarbonImmutable::class);

        DB::prohibitDestructiveCommands(
            app()->isProduction(),
        );

        Password::defaults(fn (): ?Password => app()->isProduction()
            ? Password::min(12)
                ->mixedCase()
                ->letters()
                ->numbers()
                ->symbols()
                ->uncompromised()
            : null,
        );
    }
}
