//! Chrome CDP launcher owned by the Rust server.
//!
//! The server attaches to CDP for scraping; this module owns launching the
//! scrape browser when no CDP endpoint is reachable. It supports Windows,
//! macOS, Linux, and WSL (launching Windows Chrome through interop).

use std::{
    path::{Path, PathBuf},
    process::Stdio,
    sync::atomic::{AtomicBool, Ordering},
    time::Duration,
};

use serde::{Deserialize, Serialize};

use super::urls::{browser_cdp_url, probe_cdp_version};

pub const DEFAULT_CHROME_CDP_PORT: u16 = 9222;
pub const DEFAULT_CHROME_CDP_ADDRESS: &str = "127.0.0.1";
const WSL_CHROME_CDP_ADDRESS: &str = "0.0.0.0";
pub const WSL_CHROME_USER_DATA_DIR: &str = r"C:\temp\noteharbor-cdp";
pub const UNSUPPORTED_PLATFORM_MESSAGE: &str =
    "Launching the scrape browser is currently supported only on Windows, macOS, and Linux.";

pub(super) static SCRAPE_LAUNCHING: AtomicBool = AtomicBool::new(false);

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ScrapeBrowserStatus {
    pub supported: bool,
    pub available: bool,
    pub launching: bool,
    pub error: Option<String>,
}

impl ScrapeBrowserStatus {
    pub fn unsupported() -> Self {
        Self {
            supported: false,
            available: false,
            launching: false,
            error: Some(UNSUPPORTED_PLATFORM_MESSAGE.to_owned()),
        }
    }
}

pub fn current_platform() -> &'static str {
    match std::env::consts::OS {
        "windows" => "win32",
        "macos" => "darwin",
        other => other,
    }
}

pub fn running_in_wsl_from(distro: Option<&str>, proc_version: Option<&str>) -> bool {
    distro.is_some_and(|value| !value.trim().is_empty())
        || proc_version.is_some_and(|value| value.to_ascii_lowercase().contains("microsoft"))
}

/// Whether this process runs under WSL (interop to Windows executables is
/// available there).
pub fn running_in_wsl() -> bool {
    let distro = std::env::var("WSL_DISTRO_NAME").ok();
    let proc_version = std::fs::read_to_string("/proc/version").ok();
    running_in_wsl_from(distro.as_deref(), proc_version.as_deref())
}

pub fn home_dir() -> Option<String> {
    std::env::var("HOME")
        .or_else(|_| std::env::var("USERPROFILE"))
        .ok()
}

/// The CDP URL's explicit port or the default (`new URL().port` is empty for
/// default ports, hence `port()`).
pub fn chrome_cdp_port(cdp_url: &str) -> u16 {
    url::Url::parse(cdp_url)
        .ok()
        .and_then(|parsed| parsed.port())
        .unwrap_or(DEFAULT_CHROME_CDP_PORT)
}

/// Platform candidates for the scrape-browser executable.
/// The platform vocabulary is `win32`/`darwin`/`linux`. `wsl` adds Windows
/// Chrome locations reachable through `/mnt/c` on Linux.
pub fn chrome_candidate_paths(platform: &str, home_dir: Option<&str>, wsl: bool) -> Vec<String> {
    let mut paths = match platform {
        "win32" => vec![
            "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe".to_owned(),
            "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe".to_owned(),
        ],
        "darwin" => {
            let mut paths =
                vec!["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome".to_owned()];
            if let Some(home) = home_dir {
                paths.push(format!(
                    "{home}/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
                ));
            }
            paths
        }
        "linux" => vec![
            "/usr/bin/google-chrome".to_owned(),
            "/usr/bin/google-chrome-stable".to_owned(),
            "/usr/bin/chromium".to_owned(),
            "/usr/bin/chromium-browser".to_owned(),
            "/opt/google/chrome/chrome".to_owned(),
            "/snap/bin/chromium".to_owned(),
        ],
        _ => Vec::new(),
    };
    if platform == "linux" && wsl {
        paths.push("/mnt/c/Program Files/Google/Chrome/Application/chrome.exe".to_owned());
        paths.push("/mnt/c/Program Files (x86)/Google/Chrome/Application/chrome.exe".to_owned());
    }
    paths
}

pub fn is_scrape_browser_supported(platform: &str) -> bool {
    matches!(platform, "win32" | "darwin" | "linux")
}

/// Mirrors `resolveChromeExecutablePath()`: platform candidates first, then
/// `NOTE_HARBOR_CHROME_PATH`. `exists` is injected so tests avoid the FS.
pub fn resolve_chrome_executable_path(
    candidates: &[String],
    configured_path: Option<&str>,
    exists: &dyn Fn(&str) -> bool,
) -> Result<String, String> {
    for candidate in candidates {
        if exists(candidate) {
            return Ok(candidate.clone());
        }
    }
    if let Some(configured) = configured_path
        .map(str::trim)
        .filter(|value| !value.is_empty())
    {
        if exists(configured) {
            return Ok(configured.to_owned());
        }
    }
    let mut lines = vec![
        "Chrome could not be found.".to_owned(),
        "Checked:".to_owned(),
    ];
    for candidate in candidates {
        lines.push(format!("- {candidate}"));
    }
    match configured_path
        .map(str::trim)
        .filter(|value| !value.is_empty())
    {
        Some(configured) => lines.push(format!("- {configured} (NOTE_HARBOR_CHROME_PATH)")),
        None => {
            lines.push("Set NOTE_HARBOR_CHROME_PATH to override the executable path.".to_owned())
        }
    }
    Err(lines.join("\n"))
}

/// Spawn args for opening the scrape browser.
pub fn chrome_launch_args(port: u16, address: &str, user_data_dir: &Path) -> Vec<String> {
    vec![
        format!("--remote-debugging-port={port}"),
        format!("--remote-debugging-address={address}"),
        format!("--user-data-dir={}", user_data_dir.display()),
    ]
}

/// Whether the resolved executable is a Windows Chrome launched from WSL.
pub fn is_windows_chrome_from_wsl(executable: &str, platform: &str) -> bool {
    platform == "linux" && executable.to_ascii_lowercase().ends_with(".exe")
}

/// Converts a Windows drive path (`C:\temp\x`) to its WSL mount path
/// (`/mnt/c/temp/x`).
pub fn windows_path_to_wsl(path: &str) -> Option<String> {
    let bytes = path.as_bytes();
    if bytes.len() < 3
        || !bytes[0].is_ascii_alphabetic()
        || bytes[1] != b':'
        || (bytes[2] != b'\\' && bytes[2] != b'/')
    {
        return None;
    }
    let drive = (bytes[0] as char).to_ascii_lowercase();
    let rest = path[3..].replace('\\', "/");
    Some(format!("/mnt/{drive}/{rest}"))
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ChromeLaunchSpec {
    pub executable: String,
    pub args: Vec<String>,
    pub user_data_dir: PathBuf,
    pub windows_executable_on_linux: bool,
}

/// Resolves the executable, profile directory, and arguments for a launch.
/// `exists` and `temp_dir` are injected so tests avoid the FS and env.
pub fn resolve_chrome_launch_spec(
    platform: &str,
    wsl: bool,
    home_dir: Option<&str>,
    configured_path: Option<&str>,
    cdp_url: &str,
    temp_dir: &Path,
    exists: &dyn Fn(&str) -> bool,
) -> Result<ChromeLaunchSpec, String> {
    let candidates = chrome_candidate_paths(platform, home_dir, wsl);
    let executable = resolve_chrome_executable_path(&candidates, configured_path, exists)?;
    let windows_executable_on_linux = is_windows_chrome_from_wsl(&executable, platform);
    let user_data_dir = if windows_executable_on_linux {
        PathBuf::from(WSL_CHROME_USER_DATA_DIR)
    } else {
        temp_dir.join("noteharbor-cdp")
    };
    let address = if windows_executable_on_linux {
        WSL_CHROME_CDP_ADDRESS
    } else {
        DEFAULT_CHROME_CDP_ADDRESS
    };
    let args = chrome_launch_args(chrome_cdp_port(cdp_url), address, &user_data_dir);
    Ok(ChromeLaunchSpec {
        executable,
        args,
        user_data_dir,
        windows_executable_on_linux,
    })
}

pub(super) fn prepare_user_data_dir(spec: &ChromeLaunchSpec) -> Result<(), String> {
    if spec.windows_executable_on_linux {
        // Chrome creates the Windows profile; pre-create it through the WSL
        // mount when possible so Chrome never races the directory.
        if let Some(mount_path) = windows_path_to_wsl(&spec.user_data_dir.to_string_lossy()) {
            let _ = std::fs::create_dir_all(mount_path);
        }
        return Ok(());
    }
    std::fs::create_dir_all(&spec.user_data_dir).map_err(|error| error.to_string())
}

/// Detached spawn used by the launch flow (`detached: true, stdio: 'ignore'`).
pub fn spawn_detached(executable: &str, args: &[String]) -> Result<(), String> {
    // CREATE_NO_WINDOW keeps helper/console children from flashing a prompt.
    #[cfg(windows)]
    let mut command = {
        use std::os::windows::process::CommandExt;
        let mut command = std::process::Command::new(executable);
        command.creation_flags(0x0800_0008 /* CREATE_NO_WINDOW | DETACHED_PROCESS */);
        command
    };
    #[cfg(not(windows))]
    let mut command = std::process::Command::new(executable);
    let child = command
        .args(args)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
        .map_err(|error| error.to_string())?;
    // Reap the child so wrapper scripts (such as `/usr/bin/google-chrome`)
    // do not linger as zombies for the lifetime of the server.
    #[cfg(unix)]
    std::thread::spawn(move || {
        let mut child = child;
        let _ = child.wait();
    });
    #[cfg(not(unix))]
    drop(child);
    Ok(())
}

fn powershell_focus_args() -> Vec<String> {
    vec![
        "-NoProfile".to_owned(),
        "-NonInteractive".to_owned(),
        "-Command".to_owned(),
        "Add-Type -TypeDefinition 'using System; using System.Runtime.InteropServices; public class NHF { [DllImport(\"user32.dll\")] public static extern bool SetForegroundWindow(IntPtr hWnd); [DllImport(\"user32.dll\")] public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow); }'; Get-CimInstance Win32_Process -Filter \"Name='chrome.exe'\" | Where-Object { $_.CommandLine -like '*noteharbor-cdp*' } | ForEach-Object { $p = Get-Process -Id $_.ProcessId -ErrorAction SilentlyContinue; if ($p -and $p.MainWindowHandle -ne 0) { [NHF]::ShowWindow($p.MainWindowHandle, 9) | Out-Null; [NHF]::SetForegroundWindow($p.MainWindowHandle) | Out-Null } }".to_owned(),
    ]
}

/// Best-effort OS command that raises the scrape browser window above the
/// Editor so autopopulate bot checks are visible. Returns `(program, args)`
/// per platform vocabulary (`win32`/`darwin`; WSL uses `powershell.exe`).
/// Only the Chrome running the `noteharbor-cdp` profile is targeted — the
/// user's normal Chrome windows are left alone. Failures are ignored by the
/// caller: scraping still succeeds, the window just stays behind.
pub fn focus_command_for(platform: &str, wsl: bool) -> Option<(String, Vec<String>)> {
    match platform {
        "win32" => Some(("powershell".to_owned(), powershell_focus_args())),
        "darwin" => Some((
            "sh".to_owned(),
            vec![
                "-c".to_owned(),
                r#"for pid in $(pgrep -f noteharbor-cdp 2>/dev/null); do osascript -e "tell application \"System Events\" to set frontmost of (first process whose unix id is $pid) to true" >/dev/null 2>&1; done"#
                    .to_owned(),
            ],
        )),
        "linux" if wsl => Some(("powershell.exe".to_owned(), powershell_focus_args())),
        _ => None,
    }
}

pub fn scrape_browser_focus_command(platform: &str) -> Option<(String, Vec<String>)> {
    focus_command_for(platform, false)
}

pub fn scrape_browser_focus_command_for_runtime() -> Option<(String, Vec<String>)> {
    focus_command_for(current_platform(), running_in_wsl())
}

pub(crate) async fn is_scrape_browser_available_for(cdp_url: &str) -> bool {
    tokio::time::timeout(Duration::from_secs(1), probe_cdp_version(cdp_url))
        .await
        .ok()
        .is_some_and(|result| result.is_ok())
}

fn error_status(error: String) -> ScrapeBrowserStatus {
    ScrapeBrowserStatus {
        supported: true,
        available: false,
        launching: false,
        error: Some(error),
    }
}

async fn available_status_for(cdp_url: &str) -> ScrapeBrowserStatus {
    ScrapeBrowserStatus {
        supported: true,
        available: is_scrape_browser_available_for(cdp_url).await,
        launching: false,
        error: None,
    }
}

pub(crate) async fn scrape_browser_status_for(cdp_url: &str) -> ScrapeBrowserStatus {
    if !is_scrape_browser_supported(current_platform()) {
        return ScrapeBrowserStatus::unsupported();
    }
    ScrapeBrowserStatus {
        supported: true,
        available: is_scrape_browser_available_for(cdp_url).await,
        launching: SCRAPE_LAUNCHING.load(Ordering::SeqCst),
        error: None,
    }
}

pub async fn scrape_browser_status() -> ScrapeBrowserStatus {
    scrape_browser_status_for(&browser_cdp_url()).await
}

pub(super) fn resolve_launch_spec_for_runtime(cdp_url: &str) -> Result<ChromeLaunchSpec, String> {
    let platform = current_platform();
    let wsl = running_in_wsl();
    let configured = std::env::var("NOTE_HARBOR_CHROME_PATH").ok();
    let home = home_dir();
    let temp_dir = std::env::temp_dir();
    resolve_chrome_launch_spec(
        platform,
        wsl,
        home.as_deref(),
        configured.as_deref(),
        cdp_url,
        &temp_dir,
        &|path| Path::new(path).exists(),
    )
}

pub(super) async fn launch_scrape_browser_with(
    cdp_url: &str,
    spec: Result<ChromeLaunchSpec, String>,
    focus: bool,
) -> ScrapeBrowserStatus {
    let spec = match spec {
        Ok(spec) => spec,
        Err(error) => return error_status(error),
    };
    if let Err(error) = prepare_user_data_dir(&spec) {
        return error_status(error);
    }
    match spawn_detached(&spec.executable, &spec.args) {
        Ok(()) => {
            if focus {
                // A fresh Chrome window opens behind the Editor on some systems;
                // raise it best-effort so bot checks are visible.
                super::browser::focus_scrape_browser_window().await;
            }
            available_status_for(cdp_url).await
        }
        Err(error) => error_status(error),
    }
}

struct LaunchingGuard;

impl Drop for LaunchingGuard {
    fn drop(&mut self) {
        SCRAPE_LAUNCHING.store(false, Ordering::SeqCst);
    }
}

pub(super) async fn open_scrape_browser_with(
    cdp_url: &str,
    resolve_spec: impl FnOnce() -> Result<ChromeLaunchSpec, String>,
    focus: bool,
) -> ScrapeBrowserStatus {
    if !is_scrape_browser_supported(current_platform()) {
        return ScrapeBrowserStatus::unsupported();
    }
    if is_scrape_browser_available_for(cdp_url).await {
        return ScrapeBrowserStatus {
            supported: true,
            available: true,
            launching: false,
            error: None,
        };
    }
    if SCRAPE_LAUNCHING.swap(true, Ordering::SeqCst) {
        return ScrapeBrowserStatus {
            supported: true,
            available: false,
            launching: true,
            error: None,
        };
    }
    let _launching_guard = LaunchingGuard;
    let spec = resolve_spec();
    launch_scrape_browser_with(cdp_url, spec, focus).await
}

pub(crate) async fn open_scrape_browser_for(cdp_url: &str) -> ScrapeBrowserStatus {
    open_scrape_browser_with(cdp_url, || resolve_launch_spec_for_runtime(cdp_url), true).await
}

pub async fn open_scrape_browser() -> ScrapeBrowserStatus {
    open_scrape_browser_for(&browser_cdp_url()).await
}
