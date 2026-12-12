//! Scraper selection and the PMG, PCGS, and TQG page parsers, in the same
//! shape as the JS scrapers they replace.

use std::sync::OnceLock;
use std::time::{Duration, Instant};

use regex::Regex;
use scraper::{Html, Selector};
use serde_json::{json, Map, Value};

/// How long the readiness poll may spend after the navigation settles waiting
/// for the page to carry parseable data. A cold browser start renders the
/// grading page well past `goto`'s load event, and reading the shell page then
/// is what surfaced "no fields were found" on a first scrape.
pub const READY_TIMEOUT_MS: u64 = 15_000;

/// Selects the scraper for a note by URL/company (case-insensitive).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ScraperKind {
    Pmg,
    Pcgs,
    Tqg,
}

pub fn scraper_for_note(url: &str, company: &str) -> Option<ScraperKind> {
    let url = url.to_lowercase();
    let company = company.to_lowercase();
    if url.contains("pmgnotes.com") || company.contains("pmg") {
        return Some(ScraperKind::Pmg);
    }
    if url.contains("pcgs.com/banknotes/cert/") {
        return Some(ScraperKind::Pcgs);
    }
    if url.contains("tqggrading.com") || company.contains("tqg") {
        return Some(ScraperKind::Tqg);
    }
    None
}

/// Whether `html` already carries the data the selected parser reads. Drives
/// the readiness poll so a scrape waits for the real page instead of reading
/// the shell after a fixed delay. Each marker is the same anchor its parser
/// uses, so "ready" means "the parser can find fields".
pub fn content_ready(kind: ScraperKind, html: &str) -> bool {
    match kind {
        ScraperKind::Pmg => {
            html.contains("certlookup-wrapper") || html.contains("certlookup-images-item")
        }
        ScraperKind::Pcgs => html.contains("certNo:"),
        ScraperKind::Tqg => html.contains("query_wrap"),
    }
}

/// Time the readiness poll may spend: what is left of the navigation deadline,
/// capped at `READY_TIMEOUT_MS` so an unparseable page (wrong cert, error page)
/// still answers promptly instead of burning the whole navigation budget.
pub fn ready_budget(deadline: Instant) -> Duration {
    deadline
        .saturating_duration_since(Instant::now())
        .min(Duration::from_millis(READY_TIMEOUT_MS))
}

/// Note fields the parsers fall back to for the cert number, mirroring
/// `this.note.catalog_number` / `.serial` / `.id` in the JS scrapers.
#[derive(Debug, Default, Clone)]
pub struct NoteRef {
    pub id: Option<String>,
    pub catalog_number: Option<String>,
    pub serial: Option<String>,
}

impl NoteRef {
    /// `scrapeUrl(url)` builds `{ url, grading_company: '' }`: no id,
    /// catalog, or serial, so cert fallbacks resolve to `""`.
    pub fn for_preview() -> Self {
        Self::default()
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ScrapedImage {
    pub side: String,
    pub variant: String,
    pub url: String,
}

#[derive(Debug, Clone)]
pub struct ParsedScrape {
    pub cert_number: String,
    pub details: Map<String, Value>,
    pub images: Vec<ScrapedImage>,
}

/// Normalizes a detail label: lowercase,
/// non-alnum runs become `_`, one leading/trailing `_` stripped.
pub fn normalize_label(label: &str) -> String {
    let mut out = String::with_capacity(label.len());
    let mut in_run = false;
    for ch in label.to_lowercase().chars() {
        if ch.is_ascii_alphanumeric() {
            out.push(ch);
            in_run = false;
        } else if !in_run {
            out.push('_');
            in_run = true;
        }
    }
    if out.starts_with('_') {
        out.remove(0);
    }
    if out.ends_with('_') {
        out.pop();
    }
    out
}

fn element_text(text: scraper::ElementRef<'_>) -> String {
    text.text().collect::<Vec<_>>().join("")
}

fn strip_trailing_colon(value: &str) -> String {
    value.strip_suffix(':').unwrap_or(value).to_owned()
}

fn resolve_url(base: &str, href: &str) -> Option<String> {
    url::Url::parse(base)
        .ok()?
        .join(href)
        .ok()
        .map(|url| url.to_string())
}

fn detail_str(details: &Map<String, Value>, key: &str) -> Option<String> {
    details.get(key)?.as_str().map(str::to_owned)
}

fn pmg_side(title: &str) -> &'static str {
    // PMG labels come out reversed relative to the note faces (verified
    // against live scrapes: the "Obverse" picture belongs on the back slot
    // and "Reverse"/"Rev"/"Back" on the front slot), so the sides are stored
    // swapped. This is PMG-specific: PCGS and TQG labels map straight onto
    // the faces.
    let title = title.to_lowercase();
    if title.contains("rev") || title.contains("back") || title.contains("reverse") {
        "front"
    } else {
        "back"
    }
}

pub fn parse_pmg(html: &str, page_url: &str, note: &NoteRef) -> ParsedScrape {
    let document = Html::parse_document(html);
    let dl_sel = Selector::parse(".certlookup-wrapper dl").expect("static selector");
    let dt_sel = Selector::parse("dt").expect("static selector");
    let dd_sel = Selector::parse("dd").expect("static selector");
    let item_sel = Selector::parse(".certlookup-images-item").expect("static selector");
    let anchor_sel = Selector::parse("a").expect("static selector");
    let img_sel = Selector::parse("img").expect("static selector");
    let disclaimer_sel = Selector::parse(".certlookup-disclaimer").expect("static selector");

    let mut details = Map::new();
    for dl in document.select(&dl_sel) {
        let label = dl
            .select(&dt_sel)
            .next()
            .map(|dt| strip_trailing_colon(element_text(dt).trim()))
            .unwrap_or_default();
        let value = dl
            .select(&dd_sel)
            .next()
            .map(|dd| element_text(dd).trim().to_owned())
            .unwrap_or_default();
        if !label.is_empty() && !value.is_empty() {
            details.insert(normalize_label(&label), Value::String(value));
        }
    }

    let mut images = Vec::new();
    for item in document.select(&item_sel) {
        let anchor = item.select(&anchor_sel).next();
        let img = item.select(&img_sel).next();
        let side = pmg_side(img.and_then(|el| el.value().attr("title")).unwrap_or(""));
        if let Some(href) = anchor.and_then(|el| el.value().attr("href")) {
            if let Some(full) = resolve_url(page_url, href) {
                images.push(ScrapedImage {
                    side: side.to_owned(),
                    variant: "full".to_owned(),
                    url: full,
                });
            }
        }
        if let Some(src) = img.and_then(|el| el.value().attr("src")) {
            if let Some(thumbnail) = resolve_url(page_url, src) {
                images.push(ScrapedImage {
                    side: side.to_owned(),
                    variant: "thumbnail".to_owned(),
                    url: thumbnail,
                });
            }
        }
    }

    let comments = comments_text(&document, &disclaimer_sel);

    let cert_number = detail_str(&details, "pmg_cert")
        .or_else(|| detail_str(&details, "cert"))
        .or_else(|| note.catalog_number.clone())
        .or_else(|| note.id.clone())
        .unwrap_or_default();

    details.insert("source_url".to_owned(), Value::String(page_url.to_owned()));
    details.insert(
        "page_comments".to_owned(),
        comments.map(Value::String).unwrap_or(Value::Null),
    );

    ParsedScrape {
        cert_number,
        details,
        images,
    }
}

fn comments_text(document: &Html, sel: &Selector) -> Option<String> {
    let combined: String = document.select(sel).map(element_text).collect();
    let trimmed = combined.trim().to_owned();
    if trimmed.is_empty() {
        None
    } else {
        Some(trimmed)
    }
}

// --- PCGS embedded-literal helpers ---

fn unescape_html_string(value: &str) -> String {
    value
        .replace("\\/", "/")
        .replace("\\\"", "\"")
        .replace("\\n", "\n")
        .replace("\\r", "\r")
        .replace("\\t", "\t")
        .replace("\\\\", "\\")
}

fn embedded_data_source(html: &str) -> &str {
    static RE: OnceLock<Regex> = OnceLock::new();
    let re = RE.get_or_init(|| {
        Regex::new(r"const data = \[(?s:(.*?))\];\s*Promise\.all\(").expect("static regex")
    });
    re.captures(html)
        .and_then(|captures| captures.get(1))
        .map(|group| group.as_str())
        .unwrap_or("")
}

fn read_string_literal(source: &str, key: &str) -> Option<String> {
    let pattern = format!(r#"{}:"([^"]*)""#, regex::escape(key));
    Regex::new(&pattern)
        .ok()?
        .captures(source)
        .and_then(|captures| captures.get(1))
        .map(|group| unescape_html_string(group.as_str()))
}

fn read_number_literal(source: &str, key: &str) -> Option<i64> {
    let pattern = format!(r#"{}:([0-9]+)"#, regex::escape(key));
    Regex::new(&pattern)
        .ok()?
        .captures(source)
        .and_then(|captures| captures.get(1))
        .and_then(|group| group.as_str().parse::<i64>().ok())
}

fn read_boolean_literal(source: &str, key: &str) -> Option<bool> {
    let pattern = format!(r"{}:(true|false)", regex::escape(key));
    Regex::new(&pattern)
        .ok()?
        .captures(source)
        .and_then(|captures| captures.get(1))
        .map(|group| group.as_str() == "true")
}

fn extract_embedded_images(source: &str) -> Vec<ScrapedImage> {
    static RE: OnceLock<Regex> = OnceLock::new();
    let re = RE.get_or_init(|| {
        Regex::new(
            r#"\{showThumbnail:(?:true|false),label:"([^"]+)",downloadUrl:"([^"]+)",thumbnailUrl:"([^"]+)",popupUrl:"([^"]+)"[^{}]*\}"#,
        )
        .expect("static regex")
    });
    let mut images = Vec::new();
    for captures in re.captures_iter(source) {
        let label = captures.get(1).map(|group| group.as_str()).unwrap_or("");
        // The site's "reverse" picture is the back face, anything else
        // (Obverse) is the front.
        let side = if label.to_lowercase().contains("reverse") {
            "back"
        } else {
            "front"
        };
        let full = captures
            .get(4)
            .map(|group| unescape_html_string(group.as_str()))
            .filter(|url| !url.is_empty())
            .or_else(|| {
                captures
                    .get(2)
                    .map(|group| unescape_html_string(group.as_str()))
                    .filter(|url| !url.is_empty())
            });
        if let Some(url) = full {
            images.push(ScrapedImage {
                side: side.to_owned(),
                variant: "full".to_owned(),
                url,
            });
        }
        if let Some(thumbnail) = captures
            .get(3)
            .map(|group| unescape_html_string(group.as_str()))
            .filter(|url| !url.is_empty())
        {
            images.push(ScrapedImage {
                side: side.to_owned(),
                variant: "thumbnail".to_owned(),
                url: thumbnail,
            });
        }
    }
    images
}

fn extract_table_details(document: &Html) -> Map<String, Value> {
    let row_sel = Selector::parse("table tr").expect("static selector");
    let cell_sel = Selector::parse("td").expect("static selector");
    let mut details = Map::new();
    for row in document.select(&row_sel) {
        let cells: Vec<_> = row.select(&cell_sel).collect();
        if cells.len() < 2 {
            continue;
        }
        let label = strip_trailing_colon(element_text(cells[0]).trim());
        let value = element_text(cells[1]).trim().to_owned();
        if !label.is_empty() && !value.is_empty() {
            details.insert(normalize_label(&label), Value::String(value));
        }
    }
    details
}

/// Normalizes the PCGS grade display value.
pub fn normalize_grade(
    display_grade: Option<&str>,
    grade_desc: Option<&str>,
    opq: Option<bool>,
) -> Option<String> {
    let display = display_grade.unwrap_or("").trim();
    if display.is_empty() {
        let desc = grade_desc.unwrap_or("").trim();
        if desc.is_empty() {
            return None;
        }
        static NUM: OnceLock<Regex> = OnceLock::new();
        let numeric = NUM
            .get_or_init(|| Regex::new(r"\b(\d{1,3})\b").expect("static regex"))
            .captures(desc)
            .and_then(|captures| captures.get(1))
            .map(|group| group.as_str().to_owned());
        let Some(numeric) = numeric else {
            return Some(desc.to_owned());
        };
        return Some(with_ppq(&numeric, opq));
    }
    Some(with_ppq(display, opq))
}

/// `[grade, opq ? 'PPQ' : null].filter(Boolean).join(' ')`.
fn with_ppq(base: &str, opq: Option<bool>) -> String {
    [
        Some(base.to_owned()),
        opq.filter(|flag| *flag).map(|_| "PPQ".to_owned()),
    ]
    .into_iter()
    .flatten()
    .collect::<Vec<_>>()
    .join(" ")
}

/// `Number(tableValue || '') || null` for population columns.
fn table_number_or_null(details: &Map<String, Value>, key: &str) -> Value {
    let raw = details
        .get(key)
        .and_then(Value::as_str)
        .unwrap_or("")
        .trim()
        .to_owned();
    if raw.is_empty() {
        return Value::Null;
    }
    match raw.parse::<f64>() {
        Ok(number) if number.is_finite() && number != 0.0 => {
            if number.fract() == 0.0 && number >= i64::MIN as f64 && number <= i64::MAX as f64 {
                json!(number as i64)
            } else {
                json!(number)
            }
        }
        _ => Value::Null,
    }
}

pub fn parse_pcgs(html: &str, page_url: &str, note: &NoteRef) -> ParsedScrape {
    let document = Html::parse_document(html);
    let embedded = embedded_data_source(html).to_owned();
    let table = extract_table_details(&document);
    let opq = read_boolean_literal(&embedded, "opq");
    let display_grade = read_string_literal(&embedded, "displayGrade");
    let grade_desc =
        read_string_literal(&embedded, "gradeDesc").or_else(|| detail_str(&table, "grade"));
    let banknote_details =
        read_string_literal(&embedded, "banknoteDetails").or_else(|| detail_str(&table, "details"));
    let cert_number = read_string_literal(&embedded, "certNo")
        .or_else(|| detail_str(&table, "cert"))
        .or_else(|| note.catalog_number.clone())
        .or_else(|| note.id.clone())
        .unwrap_or_default();

    let mut details = Map::new();
    let cert_no = read_string_literal(&embedded, "certNo").unwrap_or_else(|| cert_number.clone());
    details.insert("cert_no".to_owned(), Value::String(cert_no));
    details.insert(
        "spec_no".to_owned(),
        read_string_literal(&embedded, "specNo")
            .map(Value::String)
            .unwrap_or(Value::Null),
    );
    details.insert(
        "display_note_no".to_owned(),
        read_string_literal(&embedded, "displayNoteNo")
            .or_else(|| read_string_literal(&embedded, "pcgsDisplayNo"))
            .map(Value::String)
            .unwrap_or(Value::Null),
    );
    details.insert(
        "serial_number".to_owned(),
        read_string_literal(&embedded, "currencySerialNumber")
            .or_else(|| detail_str(&table, "serial_number"))
            .map(Value::String)
            .unwrap_or(Value::Null),
    );
    details.insert(
        "date".to_owned(),
        read_string_literal(&embedded, "currencyDate")
            .or_else(|| read_string_literal(&embedded, "dateMintmark"))
            .or_else(|| detail_str(&table, "date"))
            .map(Value::String)
            .unwrap_or(Value::Null),
    );
    details.insert(
        "denomination".to_owned(),
        read_string_literal(&embedded, "denomination")
            .or_else(|| detail_str(&table, "denomination"))
            .map(Value::String)
            .unwrap_or(Value::Null),
    );
    details.insert(
        "catalog_label".to_owned(),
        Value::String(
            read_string_literal(&embedded, "catalog1LongDesc")
                .unwrap_or_else(|| "Catalog".to_owned()),
        ),
    );
    details.insert(
        "catalog_number".to_owned(),
        read_string_literal(&embedded, "catalogNo1")
            .or_else(|| detail_str(&table, "catalog"))
            .map(Value::String)
            .unwrap_or(Value::Null),
    );
    details.insert(
        "country".to_owned(),
        read_string_literal(&embedded, "country")
            .or_else(|| detail_str(&table, "region"))
            .map(Value::String)
            .unwrap_or(Value::Null),
    );
    details.insert(
        "region".to_owned(),
        detail_str(&table, "region")
            .or_else(|| read_string_literal(&embedded, "countryCode"))
            .map(Value::String)
            .unwrap_or(Value::Null),
    );
    details.insert(
        "display_grade".to_owned(),
        display_grade
            .clone()
            .map(Value::String)
            .unwrap_or(Value::Null),
    );
    details.insert(
        "grade_desc".to_owned(),
        grade_desc.clone().map(Value::String).unwrap_or(Value::Null),
    );
    details.insert(
        "grade".to_owned(),
        normalize_grade(display_grade.as_deref(), grade_desc.as_deref(), opq)
            .map(Value::String)
            .unwrap_or(Value::Null),
    );
    details.insert(
        "details".to_owned(),
        banknote_details
            .clone()
            .map(Value::String)
            .unwrap_or(Value::Null),
    );
    details.insert(
        "banknote_details".to_owned(),
        banknote_details.map(Value::String).unwrap_or(Value::Null),
    );
    details.insert(
        "security".to_owned(),
        detail_str(&table, "security")
            .map(Value::String)
            .unwrap_or(Value::Null),
    );
    details.insert(
        "population".to_owned(),
        read_number_literal(&embedded, "population")
            .map(|number| json!(number))
            .unwrap_or_else(|| table_number_or_null(&table, "population")),
    );
    details.insert(
        "pop_higher".to_owned(),
        read_number_literal(&embedded, "popHigher")
            .map(|number| json!(number))
            .unwrap_or_else(|| table_number_or_null(&table, "pop_higher")),
    );
    details.insert(
        "opq".to_owned(),
        opq.map(Value::Bool).unwrap_or(Value::Null),
    );
    details.insert(
        "nfc_secure".to_owned(),
        read_boolean_literal(&embedded, "isNFCSecure")
            .map(Value::Bool)
            .unwrap_or(Value::Null),
    );
    details.insert("source_url".to_owned(), Value::String(page_url.to_owned()));

    ParsedScrape {
        cert_number,
        details,
        images: extract_embedded_images(&embedded),
    }
}

// --- TQG ---

/// Extracts the TQG query folder: last `/query/<folder>` path
/// segment, case-insensitive, else `None`.
pub fn tqg_query_folder(page_url: &str) -> Option<String> {
    let pathname = url::Url::parse(page_url).ok()?.path().to_owned();
    static RE: OnceLock<Regex> = OnceLock::new();
    RE.get_or_init(|| Regex::new(r"(?i)/query/([^/]+)$").expect("static regex"))
        .captures(&pathname)
        .and_then(|captures| captures.get(1))
        .map(|group| group.as_str().to_owned())
}

/// Reads a label cell's text with `span` descendants
/// removed, trimmed, one trailing colon stripped.
fn tqg_cell_text(cell: scraper::ElementRef<'_>) -> String {
    let inner = cell.inner_html();
    static SPAN: OnceLock<Regex> = OnceLock::new();
    let without_spans = SPAN
        .get_or_init(|| Regex::new(r"(?is)<span[^>]*>.*?</span>").expect("static regex"))
        .replace_all(&inner, "");
    let fragment = Html::parse_fragment(&without_spans);
    let text: String = fragment.root_element().text().collect();
    strip_trailing_colon(text.trim())
}

pub fn parse_tqg(html: &str, page_url: &str, note: &NoteRef) -> ParsedScrape {
    let document = Html::parse_document(html);
    let row_sel = Selector::parse(".query_wrap table tr").expect("static selector");
    let cell_sel = Selector::parse("td").expect("static selector");
    let img_sel = Selector::parse(".query_wrap .thumbs img").expect("static selector");

    let mut details = Map::new();
    for row in document.select(&row_sel) {
        let cells: Vec<_> = row.select(&cell_sel).collect();
        if cells.len() < 2 {
            continue;
        }
        let label = tqg_cell_text(cells[0]);
        let value = element_text(cells[1]).trim().to_owned();
        if !label.is_empty() && !value.is_empty() {
            details.insert(normalize_label(&label), Value::String(value));
        }
    }

    let mut images = Vec::new();
    for (index, img) in document.select(&img_sel).enumerate() {
        let Some(src) = img.value().attr("src") else {
            continue;
        };
        let Some(url) = resolve_url(page_url, src) else {
            continue;
        };
        let side = match index {
            // The first site image is the front face, the second the back.
            0 => "front".to_owned(),
            1 => "back".to_owned(),
            _ => format!("image_{}", index + 1),
        };
        images.push(ScrapedImage {
            side,
            variant: "full".to_owned(),
            url,
        });
    }

    let cert_number = tqg_query_folder(page_url)
        .or_else(|| note.serial.clone())
        .or_else(|| note.catalog_number.clone())
        .or_else(|| note.id.clone())
        .unwrap_or_default();

    details.insert("source_url".to_owned(), Value::String(page_url.to_owned()));
    ParsedScrape {
        cert_number,
        details,
        images,
    }
}
