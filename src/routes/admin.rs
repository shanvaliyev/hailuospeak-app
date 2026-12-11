use laravel::http::middleware::LimitUploads;
use laravel::prelude::*;
use laravel::routing::{Action, resource};

use crate::http::handlers::admin::{collections, lessons, topics};
use crate::http::middleware::ensure_admin;

pub fn routes(route: &mut Router) {
    route.redirect("/admin", "/admin/lessons");

    route.prefix("/admin").middleware(ensure_admin).group(|route| {
        resource!(lessons).middleware_for([Action::Store, Action::Update], LimitUploads::megabytes(64));
        route.post("/lessons/{lesson}/publication", lessons::publication::store);
        route.delete("/lessons/{lesson}/publication", lessons::publication::destroy);
        route.post("/lessons/{lesson}/highlight", lessons::highlight::store);
        route.delete("/lessons/{lesson}/highlight", lessons::highlight::destroy);
        route.put("/lessons/{lesson}/position", lessons::position::update);

        resource!(topics::{store, update, destroy});
        route.delete("/topics/{topic}/publication", topics::publication::destroy);
        route.put("/topics/{topic}/position", topics::position::update);

        resource!(collections);
        route.put("/collections/{collection}/position", collections::position::update);
    });
}
