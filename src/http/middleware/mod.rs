mod handle_inertia_requests;

use laravel::http::{Next, middleware};
use laravel::prelude::*;

pub use handle_inertia_requests::HandleInertiaRequests;

use crate::models::User;

/// Hides the admin area from everyone who isn't an admin.
#[middleware]
pub async fn ensure_admin(
    Authenticated(user): Authenticated<User>,
    request: Request,
    next: Next,
) -> laravel::Result<Response> {
    if !user.is_admin() {
        laravel::abort!(404);
    }

    Ok(next.run(request).await)
}
