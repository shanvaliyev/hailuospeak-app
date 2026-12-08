use laravel::auth::{Authenticate, RedirectIfAuthenticated};
use laravel::http::middleware::PreventRequestForgery;
use laravel::prelude::*;
use laravel::routing::resource;

use crate::http::handlers::{
    attempts, checkout, collections, home, lessons, onboarding, payments, pricing, profile, progress, recordings,
    sessions, topics,
};

pub fn routes(route: &mut Router) {
    route.get("/", home::show);
    route.get("/topics/{topic}", topics::show);
    resource!(collections::{index, show});
    resource!(lessons::{index, show});

    route.middleware(RedirectIfAuthenticated).group(|route| {
        route.get("/login", sessions::create);
        route.post("/login", sessions::store);
        route.post("/login/codes", sessions::codes::store);
        route.delete("/login/codes", sessions::codes::destroy);
    });

    route.middleware(Authenticate).group(|route| {
        route.post("/logout", sessions::destroy);
        resource!(onboarding).single();
        resource!(profile).single();

        route.get("/lessons/{lesson}/audio", lessons::audio::show);
        route.post("/lessons/{lesson}/recordings", lessons::recordings::store);
        route.get("/recordings/{recording}/audio", recordings::audio::show);
        resource!(attempts::{show, update, destroy});
        route.get("/progress", progress::show);

        route.get("/pricing", pricing::show);
        route.get("/checkout/{plan}", checkout::show);
        route.get("/payments/{payment}", payments::show);
    });

    route
        .post("/payments/{payment}/notifications", payments::notifications::store)
        .without_middleware::<PreventRequestForgery>();

    route.fallback(async || laravel::abort(404));
}
