use super::*;

fn env_lock() -> std::sync::MutexGuard<'static, ()> {
    crate::TEST_ENV_LOCK
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner())
}

fn clear_env() {
    for name in [
        "HOST",
        "PORT",
        "NOTE_HARBOR_SERVE_WEB_DIST",
        "NOTE_HARBOR_WEB_DIST_DIR",
        "NOTE_HARBOR_UI",
        "NOTE_HARBOR_DATA_DIR",
    ] {
        std::env::remove_var(name);
    }
}

#[test]
fn parse_bool_accepts_the_truthy_spellings() {
    for value in ["1", "true", "TRUE", " yes ", "on"] {
        assert!(ServerConfig::parse_bool(Some(value)), "{value}");
    }
    for value in [None, Some("0"), Some("false"), Some("off"), Some("")] {
        assert!(!ServerConfig::parse_bool(value), "{value:?}");
    }
}

#[test]
fn from_env_reads_every_override() {
    let _env = env_lock();
    clear_env();
    std::env::set_var("HOST", "0.0.0.0");
    std::env::set_var("PORT", " 4321 ");
    std::env::set_var("NOTE_HARBOR_SERVE_WEB_DIST", "yes");
    std::env::set_var("NOTE_HARBOR_WEB_DIST_DIR", "/tmp/dist");
    std::env::set_var("NOTE_HARBOR_DATA_DIR", "/tmp/data");

    let config = ServerConfig::from_env();
    assert_eq!(config.host, "0.0.0.0");
    assert_eq!(config.port, 4321);
    assert!(config.port_explicit);
    assert!(config.serve_web_dist);
    assert_eq!(config.web_dist_dir, PathBuf::from("/tmp/dist"));
    assert_eq!(config.data_dir, PathBuf::from("/tmp/data"));

    clear_env();
    let defaults = ServerConfig::from_env();
    assert_eq!(defaults.host, DEFAULT_HOST);
    assert_eq!(defaults.port, DEFAULT_PORT);
    assert!(!defaults.port_explicit);
    assert!(!defaults.serve_web_dist);
    assert_eq!(defaults.web_dist_dir, ServerConfig::default_web_dist_dir());

    std::env::set_var("NOTE_HARBOR_UI", "solid");
    let solid = ServerConfig::from_env();
    assert!(
        solid.web_dist_dir.ends_with("apps/editor/ui-solid/dist"),
        "unexpected solid dist: {}",
        solid.web_dist_dir.display()
    );
    clear_env();
}

#[test]
fn write_gate_timeout_parses_and_ignores_zero_and_garbage() {
    let _env = env_lock();
    std::env::remove_var("NOTE_HARBOR_WRITE_GATE_TIMEOUT_MS");
    assert_eq!(
        ServerConfig::write_gate_timeout(),
        DEFAULT_WRITE_GATE_TIMEOUT
    );

    std::env::set_var("NOTE_HARBOR_WRITE_GATE_TIMEOUT_MS", " 250 ");
    assert_eq!(
        ServerConfig::write_gate_timeout(),
        Duration::from_millis(250)
    );
    for value in ["0", "-5", "nope", ""] {
        std::env::set_var("NOTE_HARBOR_WRITE_GATE_TIMEOUT_MS", value);
        assert_eq!(
            ServerConfig::write_gate_timeout(),
            DEFAULT_WRITE_GATE_TIMEOUT,
            "{value}"
        );
    }
    std::env::remove_var("NOTE_HARBOR_WRITE_GATE_TIMEOUT_MS");
}

#[test]
fn percent_decode_handles_valid_invalid_and_truncated_sequences() {
    assert_eq!(percent_decode("a%20b"), "a b");
    assert_eq!(percent_decode("%2F%2f"), "//");
    assert_eq!(percent_decode("%zz"), "%zz");
    assert_eq!(percent_decode("%2"), "%2");
    assert_eq!(percent_decode("%"), "%");
    assert_eq!(percent_decode("é"), "é");
}

#[tokio::test]
async fn static_serving_confines_paths_and_types_files() {
    let dir = tempfile::tempdir().expect("tempdir");
    let root = dir.path().canonicalize().expect("canonical");
    std::fs::write(root.join("index.html"), "<p>spa</p>").expect("entry");
    std::fs::create_dir_all(root.join("nested")).expect("nested");
    std::fs::write(root.join("nested").join("styles.css"), "body{}").expect("css");
    let outside = tempfile::tempdir().expect("outside");
    std::fs::write(outside.path().join("secret.txt"), "secret").expect("secret");
    #[cfg(unix)]
    std::os::unix::fs::symlink(outside.path().join("secret.txt"), root.join("escape.txt"))
        .expect("symlink");

    let response = serve_static(&root, "/").await;
    assert!(response.is_none(), "empty path falls back to the SPA");

    let response = serve_static(&root, "/index.html").await.expect("html");
    assert_eq!(
        response
            .headers()
            .get(axum::http::header::CONTENT_TYPE)
            .unwrap(),
        "text/html; charset=utf-8"
    );

    let response = serve_static(&root, "//./nested//styles.css")
        .await
        .expect("css");
    assert_eq!(
        response
            .headers()
            .get(axum::http::header::CONTENT_TYPE)
            .unwrap(),
        "text/css"
    );

    assert!(serve_static(&root, "/../secret.txt").await.is_none());
    assert!(serve_static(&root, "/missing.css").await.is_none());
    #[cfg(unix)]
    assert!(serve_static(&root, "/escape.txt").await.is_none());
}
