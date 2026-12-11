use laravel::config::server::Server;
use laravel::config::{self, Env};

#[config::section]
fn server(env: &Env) -> Server {
    let mut server = Server::from_env(env);

    // The admin saves a lesson as one form with its audio: 200 sentences come to a few thousand fields...
    server.max_input_vars = env.get("SERVER_MAX_INPUT_VARS").unwrap_or(4000);

    server
}
