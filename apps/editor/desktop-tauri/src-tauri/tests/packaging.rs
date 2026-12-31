//! Packaging contract for the Tauri shell (`08-packaging`).
//!
//! Asserts the `tauri.conf.json` bundle surface: explicit `nsis` + `appimage`
//! targets, `Utility` category, full icon set (no symlink placeholder),
//! the `web-dist` resource matching the runtime layout in `paths.rs`, and
//! per-user-or-machine NSIS installs (`oneClick: false` +
//! `allowToChangeInstallationDirectory: true` parity).
//!
//! `data` is deliberately NOT bundled (`8150d52`): the shell seeds the
//! user's data dir on first run instead. The UI is shipped only once, as the
//! `web-dist` resource; `frontendDist` is an empty file list so Tauri embeds
//! no second copy in the exe (the window loads the embedded server URL).
//! The source path (`../../ui-solid/dist`) is intentionally NOT asserted for
//! existence: it is a gitignored build input that only exists after a
//! seed/dev build or `beforeBuildCommand`.

use std::path::PathBuf;

use serde_json::Value;

fn src_tauri_dir() -> PathBuf {
    PathBuf::from(env!("CARGO_MANIFEST_DIR"))
}

fn load_config() -> Value {
    let raw = std::fs::read_to_string(src_tauri_dir().join("tauri.conf.json"))
        .expect("tauri.conf.json reads");
    serde_json::from_str(&raw).expect("tauri.conf.json is valid JSON")
}

fn load_react_config() -> Value {
    let raw = std::fs::read_to_string(src_tauri_dir().join("tauri.react.conf.json"))
        .expect("tauri.react.conf.json reads");
    serde_json::from_str(&raw).expect("tauri.react.conf.json is valid JSON")
}

fn bundle(config: &Value) -> &Value {
    config
        .get("bundle")
        .expect("tauri.conf.json has a bundle section")
}

#[test]
fn app_identity_matches_shell_metadata() {
    let config = load_config();
    assert_eq!(
        config.get("productName").and_then(Value::as_str),
        Some("Note Harbor Editor"),
    );
    assert_eq!(
        config.get("identifier").and_then(Value::as_str),
        Some("com.noteharbor.editor"),
    );
    // The shell, the npm package, and the Cargo crate ship one version.
    assert_eq!(
        config.get("version").and_then(Value::as_str),
        Some(env!("CARGO_PKG_VERSION")),
    );
}

#[test]
fn frontend_dist_and_build_hook_reuse_tauri_web_build() {
    let config = load_config();
    let build = config
        .get("build")
        .expect("tauri.conf.json has a build section");
    assert_eq!(
        build.get("frontendDist"),
        Some(&Value::Array(Vec::new())),
        "frontendDist must be an empty file list so Tauri embeds no UI assets \
         (the window loads the embedded server URL and web-dist is the only UI copy)",
    );
    // No devUrl: the shell window loads the embedded-server URL from
    // main.rs in both dev and release, so `tauri dev` must not wait on a
    // Vite dev server that nothing serves (beforeDevCommand only rebuilds
    // dist, which the embedded server reads from disk).
    assert!(
        build.get("devUrl").is_none(),
        "tauri.conf.json must not set build.devUrl: the window URL is owned by main.rs",
    );
    // Hook shell commands run with the tauri invocation directory as cwd
    // (the desktop-tauri package root via pnpm scripts), NOT src-tauri, so
    // their relative paths use the package-root depth. `../../...` here
    // breaks every pnpm-scripted dev/build invocation.
    // their relative paths use the package-root depth. `../../...` here
    // breaks every pnpm-scripted dev/build invocation.
    assert_eq!(
        build.get("beforeDevCommand").and_then(Value::as_str),
        Some("pnpm --dir . build:web:watch"),
        "dev rebuilds dist on save via desktop-tauri build:web:watch \
         (VITE_DESKTOP_RUNTIME=true): the shell serves dist from disk, \
         not the Vite dev server",
    );
    assert_eq!(
        build.get("beforeBuildCommand").and_then(Value::as_str),
        Some("pnpm --dir . build:web"),
        "packaged UI must reuse desktop-tauri build:web (VITE_DESKTOP_RUNTIME=true)",
    );
}

#[test]
fn react_config_swaps_web_dist_resource() {
    let config = load_react_config();
    assert!(
        config.get("build").is_none(),
        "the React config leaves frontendDist alone: it already embeds no assets",
    );
    let resources = bundle(&config)
        .get("resources")
        .and_then(Value::as_object)
        .expect("tauri.react.conf.json maps bundle resources");
    assert_eq!(
        resources.get("../../ui-react/dist").and_then(Value::as_str),
        Some("web-dist"),
        "the React dist maps to the packaged web-dist directory",
    );
    assert_eq!(
        resources.get("../../ui-solid/dist"),
        Some(&Value::Null),
        "a null Solid entry removes it from the base resource map when Tauri merges configs",
    );
}

#[test]
fn bundle_targets_are_the_explicit_parity_pair() {
    let targets = bundle(&load_config())
        .get("targets")
        .expect("bundle.targets is set")
        .clone();
    let targets: Vec<String> = if let Value::String(single) = &targets {
        vec![single.clone()]
    } else {
        serde_json::from_value(targets).expect("bundle.targets is a string or list")
    };
    for expected in ["nsis", "appimage"] {
        assert!(
            targets.contains(&expected.to_owned()),
            "bundle.targets must include {expected:?} (nsis/portable + AppImage/dir parity), got {targets:?}",
        );
    }
}

#[test]
fn bundle_category_matches_linux_category() {
    assert_eq!(
        bundle(&load_config())
            .get("category")
            .and_then(Value::as_str),
        Some("Utility"),
    );
}

#[test]
fn bundle_icons_are_committed_real_files() {
    let icons = bundle(&load_config())
        .get("icon")
        .and_then(Value::as_array)
        .cloned()
        .expect("bundle.icon is a non-empty list");
    assert!(!icons.is_empty(), "bundle.icon must list the icon set");
    let dir = src_tauri_dir();
    let mut saw_ico = false;
    let mut saw_icns = false;
    for entry in &icons {
        let rel = entry.as_str().expect("bundle.icon entries are strings");
        let path = dir.join(rel);
        let meta = std::fs::symlink_metadata(&path)
            .unwrap_or_else(|_| panic!("bundle icon {rel:?} exists"));
        assert!(
            !meta.file_type().is_symlink(),
            "bundle icon {rel:?} must be a real file, not the icon-source symlink placeholder",
        );
        saw_ico |= rel.ends_with(".ico");
        saw_icns |= rel.ends_with(".icns");
    }
    assert!(saw_ico, "icon set must include a Windows .ico");
    assert!(saw_icns, "icon set must include a macOS .icns");
}

#[test]
fn bundle_resources_map_to_web_dist() {
    let resources = bundle(&load_config())
        .get("resources")
        .expect("bundle.resources is set")
        .clone();
    let map: std::collections::BTreeMap<String, String> =
        serde_json::from_value(resources).expect("bundle.resources is a source->target map");
    let targets: Vec<&str> = map.values().map(String::as_str).collect();
    assert!(
        targets.contains(&"web-dist"),
        "resources must map the built UI to the \"web-dist\" target (paths.rs packaged layout), got {targets:?}",
    );
    assert!(
        !targets.contains(&"data"),
        "the installer must not embed the data dir (8150d52): the shell seeds the \
         user's data dir on first run, got {targets:?}",
    );
}

#[test]
fn nsis_install_mode_allows_per_user_or_machine() {
    let windows = bundle(&load_config())
        .get("windows")
        .cloned()
        .expect("bundle.windows is set");
    let nsis = windows.get("nsis").expect("bundle.windows.nsis is set");
    assert_eq!(
        nsis.get("installMode").and_then(Value::as_str),
        Some("both"),
        "NSIS installMode \"both\" keeps the per-user-or-machine choice (oneClick:false parity)",
    );
    let icon_rel = nsis
        .get("installerIcon")
        .and_then(Value::as_str)
        .expect("bundle.windows.nsis.installerIcon is set");
    assert!(
        src_tauri_dir().join(icon_rel).is_file(),
        "nsis installerIcon {icon_rel:?} exists",
    );
}

#[test]
fn release_shell_has_no_console_window() {
    let main_rs =
        std::fs::read_to_string(src_tauri_dir().join("src/main.rs")).expect("src/main.rs reads");
    assert!(
        main_rs.contains("windows_subsystem"),
        "src/main.rs must detach the Windows console in release builds",
    );
    assert!(
        main_rs.contains("not(debug_assertions)"),
        "console detach must apply to release builds only (dev keeps its terminal)",
    );
    let pos = main_rs
        .find("shell serving at")
        .expect("shell serving log line exists for dev diagnostics");
    let head = &main_rs[..pos];
    let window = &head[head.len().saturating_sub(500)..];
    assert!(
        window.contains("cfg(debug_assertions)"),
        "shell serving log must be debug-gated so release opens no cmd window",
    );
}
