<?php

it('loads Plummo and persists the chosen appearance', function () {
    visit('/join')->assertSee('plummo')->assertNoJavaScriptErrors()
        ->select('.theme-picker', 'dark')->assertAttribute(':root', 'class', 'dark')
        ->refresh()->assertAttribute(':root', 'class', 'dark');
});
