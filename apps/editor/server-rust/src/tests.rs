use super::*;

#[test]
fn default_web_dist_dir_resolves_to_sibling_ui_dist() {
    let dir = ServerConfig::default_web_dist_dir();
    assert!(
        dir.ends_with("apps/editor/ui-react/dist"),
        "unexpected default: {}",
        dir.display()
    );
    assert_eq!(
        ServerConfig::web_dist_dir_for_app(None),
        dir,
        "React stays the default when no UI app is selected"
    );
    assert_eq!(
        ServerConfig::web_dist_dir_for_app(Some("react")),
        dir,
        "an explicit react selection keeps the React dist"
    );
    assert!(
        ServerConfig::web_dist_dir_for_app(Some(" SOLID ")).ends_with("apps/editor/ui-solid/dist"),
        "the solid selector opts into the Solid dist"
    );
}

#[test]
fn default_data_dir_resolves_to_repo_data() {
    let dir = ServerConfig::default_data_dir();
    assert!(
        dir.ends_with("data"),
        "unexpected default: {}",
        dir.display()
    );
    assert_eq!(
        ServerConfig {
            host: DEFAULT_HOST.to_owned(),
            port: DEFAULT_PORT,
            port_explicit: false,
            web_dist_dir: PathBuf::from("/x"),
            serve_web_dist: false,
            data_dir: dir.clone(),
        }
        .db_path(),
        dir.join("banknotes.db")
    );
}

#[test]
fn js_number_mirrors_ecmascript_number_coercion() {
    assert_eq!(js_number(&Value::Null), Some(0));
    assert_eq!(js_number(&json!(true)), Some(1));
    assert_eq!(js_number(&json!(false)), Some(0));
    assert_eq!(js_number(&json!(3)), Some(3));
    assert_eq!(js_number(&json!("  12 ")), Some(12));
    assert_eq!(js_number(&json!("")), Some(0));
    assert_eq!(js_number(&json!("   ")), Some(0));
    assert_eq!(js_number(&json!("abc"),), None);
    assert_eq!(js_number(&json!(2.5)), None);
    assert_eq!(js_number(&json!({"a": 1})), None);
    assert_eq!(js_number(&json!([1])), None);
}

#[test]
fn js_string_mirrors_ecmascript_string_coercion() {
    assert_eq!(js_string(&Value::Null), "");
    assert_eq!(js_string(&json!(true)), "true");
    assert_eq!(js_string(&json!(5)), "5");
    assert_eq!(js_string(&json!("x")), "x");
    assert_eq!(js_string(&json!([1])), "");
}

fn config_for_port(port: u16, port_explicit: bool) -> ServerConfig {
    ServerConfig {
        host: DEFAULT_HOST.to_owned(),
        port,
        port_explicit,
        web_dist_dir: PathBuf::from("/x"),
        serve_web_dist: false,
        data_dir: PathBuf::from("/x"),
    }
}

#[tokio::test]
async fn busy_default_port_falls_back_to_an_ephemeral_port() {
    let occupied = std::net::TcpListener::bind((DEFAULT_HOST, 0)).expect("test port binds");
    let port = occupied.local_addr().expect("test port reads").port();

    let listener = bind_listener(&config_for_port(port, false))
        .await
        .expect("falls back instead of failing");
    assert_ne!(listener.local_addr().unwrap().port(), port);
}

#[tokio::test]
async fn busy_explicit_port_fails_instead_of_falling_back() {
    let occupied = std::net::TcpListener::bind((DEFAULT_HOST, 0)).expect("test port binds");
    let port = occupied.local_addr().expect("test port reads").port();

    let error = bind_listener(&config_for_port(port, true))
        .await
        .expect_err("an explicit PORT never moves");
    assert!(error.contains("cannot bind server socket"), "{error}");
}
