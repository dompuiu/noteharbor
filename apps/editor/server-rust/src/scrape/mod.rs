//! Scrape routes: grading-company page parsers plus the CDP browser-attach
//! flow behind `POST /api/scrape/preview`.
//!
//! Crate choices follow the survey on `research/scrape`: `scraper`
//! (Servo `html5ever` + `selectors`) as the cheerio replacement for all
//! three parsers, `chromiumoxide` (`Browser::connect`) for the attach-only
//! CDP flow, `reqwest` for the `/json/version` readiness probe. The PCGS
//! embedded-JS-literal pass stays plain string/regex work, unchanged in
//! structure.
//!
//! `NOTE_HARBOR_BROWSER_CDP_URL` keeps its name and default verbatim. The
//! browser launcher also lives here so both `pnpm dev` and the desktop shell
//! share the same CDP launch path (Windows, macOS, Linux, and WSL).
//!
//! The work is split by concern and this module re-exports the public API, so
//! callers keep importing from `crate::scrape`:
//! - `urls`: CDP/URL helpers and the pure page-plan (tab reuse) decision.
//! - `parsers`: scraper selection, readiness, and the three site parsers.
//! - `browser`: the attach-only CDP fetch.
//! - `launcher`: Chrome launch and status helpers.
//! - `http`: the scrape routes.

mod browser;
mod http;
mod launcher;
mod parsers;
mod urls;

pub use browser::{fetch_html, READY_POLL_INTERVAL_MS};
pub use http::{scrape_router, NO_SCRAPER_MESSAGE};
pub use launcher::{
    chrome_candidate_paths, chrome_cdp_port, chrome_launch_args, current_platform,
    focus_command_for, home_dir, is_scrape_browser_supported, is_windows_chrome_from_wsl,
    open_scrape_browser, resolve_chrome_executable_path, resolve_chrome_launch_spec,
    running_in_wsl, running_in_wsl_from, scrape_browser_focus_command,
    scrape_browser_focus_command_for_runtime, scrape_browser_status, spawn_detached,
    windows_path_to_wsl, ChromeLaunchSpec, ScrapeBrowserStatus, DEFAULT_CHROME_CDP_ADDRESS,
    DEFAULT_CHROME_CDP_PORT, UNSUPPORTED_PLATFORM_MESSAGE, WSL_CHROME_USER_DATA_DIR,
};
pub use parsers::{
    content_ready, normalize_grade, normalize_label, parse_pcgs, parse_pmg, parse_tqg,
    ready_budget, scraper_for_note, tqg_query_folder, NoteRef, ParsedScrape, ScrapedImage,
    ScraperKind, READY_TIMEOUT_MS,
};
pub use urls::{
    browser_cdp_url, build_cdp_hint, canonical_scrape_key, describe_open_pages,
    find_key_matching_open_page, find_matching_open_page, is_http_url,
    normalize_navigation_timeout_ms, normalize_url, probe_cdp_version, real_page_urls,
    resolve_page_plan, PagePlan, DEFAULT_BROWSER_CDP_URL, DEFAULT_NAVIGATION_TIMEOUT_MS,
    MAX_NAVIGATION_TIMEOUT_MS, MIN_NAVIGATION_TIMEOUT_MS,
};

#[cfg(test)]
mod tests;

#[cfg(test)]
mod coverage_tests;
