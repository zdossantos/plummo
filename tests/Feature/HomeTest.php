<?php

use Inertia\Testing\AssertableInertia as Assert;

it('opens without an account with French translations', function () {
    $this->withoutVite()->withHeader('Accept-Language', '')->get('/join')->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('rooms/Join')->where('locale', 'fr')->where('translations.home.title', 'Tout le monde joue.'));
});
it('uses the supported browser language', function () {
    $this->withoutVite()->withHeader('Accept-Language', 'en-GB,en;q=0.9')->get('/join')
        ->assertInertia(fn (Assert $page) => $page->where('locale', 'en'));
});
it('does not expose player registration', function () {
    $this->get('/register')->assertNotFound();
});
it('responds to the health check', function () {
    $this->get('/up')->assertOk();
});

it('allows visitors to zoom the interface', function () {
    $this->withoutVite()->get('/join')->assertOk()
        ->assertSee('content="width=device-width, initial-scale=1"', false);
});

it('explains how to host or join without creating a room', function () {
    $this->withoutVite()->withHeader('Accept-Language', 'en')->get('/guide')
        ->assertOk()->assertSessionMissing('plummo.screen')
        ->assertInertia(fn (Assert $page) => $page->component('Welcome')
            ->where('translations.home.host', 'Open a room')
            ->where('translations.home.join', 'Join a room'));
});

it('only ships translations used by each page', function (string $url, string $needed, string $unused) {
    $this->withoutVite()->get($url)->assertOk()->assertInertia(fn (Assert $page) => $page
        ->has('translations.'.$needed)->missing('translations.'.$unused));
})->with([
    ['/', 'rooms', 'studio'],
    ['/guide', 'rooms', 'memories'],
    ['/join', 'party', 'admin'],
    ['/admin/login', 'admin', 'rooms'],
]);
