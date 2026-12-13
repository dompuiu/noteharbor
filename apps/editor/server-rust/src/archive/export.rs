//! Export pipeline: assemble the download zip and orchestrate the run.
//! Snapshotting, filtering, and renumbering live in `snapshot`.

use std::fs::File;
use std::io::{Read, Write};
use std::path::{Path, PathBuf};

use super::import::snapshot_live_database;
use super::snapshot::{build_filtered_export_snapshot, to_posix};
use super::{io_failed, zip_failed, ArchiveError};

fn collect_export_files(dir: &Path) -> Result<Vec<PathBuf>, ArchiveError> {
    let mut files = Vec::new();
    let mut stack = vec![dir.to_path_buf()];
    while let Some(current) = stack.pop() {
        let mut entries: Vec<PathBuf> = std::fs::read_dir(&current)
            .map_err(io_failed)?
            .filter_map(Result::ok)
            .map(|entry| entry.path())
            .collect();
        entries.sort();
        for entry in entries {
            if entry.is_dir() {
                stack.push(entry);
            } else if entry.is_file() {
                files.push(entry);
            }
        }
    }
    files.sort();
    Ok(files)
}

pub fn build_export_zip(
    snapshot_db_path: &Path,
    export_images_dir: &Path,
) -> Result<Vec<u8>, ArchiveError> {
    let mut db_bytes = Vec::new();
    File::open(snapshot_db_path)
        .map_err(io_failed)?
        .read_to_end(&mut db_bytes)
        .map_err(io_failed)?;
    let cursor = std::io::Cursor::new(Vec::new());
    let mut zip = zip::ZipWriter::new(cursor);
    let options = zip::write::SimpleFileOptions::default()
        .compression_method(zip::CompressionMethod::Deflated)
        .compression_level(Some(9));
    zip.start_file("banknotes.db", options)
        .map_err(zip_failed)?;
    zip.write_all(&db_bytes).map_err(io_failed)?;

    if export_images_dir.is_dir() {
        let files = collect_export_files(export_images_dir)?;
        if files.is_empty() {
            // On an empty dir, the `images/` prefix itself travels so the
            // import's `banknotes.db` + `images/` probe still matches.
            zip.add_directory("images/", options).map_err(zip_failed)?;
        }
        for file in files {
            let relative = file
                .strip_prefix(export_images_dir)
                .map_err(|_| ArchiveError::internal("Export snapshot has invalid image paths."))?;
            let name = format!("images/{}", to_posix(&relative.to_string_lossy()));
            zip.start_file(&name, options).map_err(zip_failed)?;
            let mut content = Vec::new();
            File::open(&file)
                .map_err(io_failed)?
                .read_to_end(&mut content)
                .map_err(io_failed)?;
            zip.write_all(&content).map_err(io_failed)?;
        }
    } else {
        zip.start_file("images/.keep", options)
            .map_err(zip_failed)?;
    }
    Ok(zip.finish().map_err(zip_failed)?.into_inner())
}

/// Blocking export pipeline: snapshot the live database, filter + renumber
/// the snapshot, and assemble the download zip. Runs on a blocking thread.
pub struct ExportOutput {
    pub zip_bytes: Vec<u8>,
    pub filename: String,
    pub omitted_names: Vec<String>,
}

/// The archive's suggested name, `noteharbor-archive-YYYY-MM-DD.zip`. Shared
/// with the desktop shell so its save dialog opens pre-filled with the same
/// name the browser download would use.
pub fn default_archive_filename() -> String {
    format!(
        "noteharbor-archive-{}.zip",
        crate::ops::now_iso8601_utc()[..10].to_owned()
    )
}

pub fn run_export(
    pool: &crate::DbPool,
    data_dir: &Path,
    selected_collections: Option<Vec<i64>>,
    selected_showcases: Option<Vec<i64>>,
) -> Result<ExportOutput, ArchiveError> {
    let temp = tempfile::TempDir::new().map_err(io_failed)?;
    let snapshot_path = temp.path().join("banknotes.db");
    let pooled = pool.get().map_err(|_| ArchiveError::unavailable())?;
    snapshot_live_database(&pooled, &snapshot_path)?;
    drop(pooled);
    let export_images_dir = temp.path().join("images");
    let filtered = build_filtered_export_snapshot(
        &snapshot_path,
        selected_collections,
        &export_images_dir,
        &data_dir.join("images"),
        selected_showcases,
    )?;
    let zip_bytes = build_export_zip(&snapshot_path, &filtered.export_images_dir)?;
    Ok(ExportOutput {
        zip_bytes,
        filename: default_archive_filename(),
        omitted_names: filtered
            .omitted_showcases
            .into_iter()
            .map(|(_, name)| name)
            .collect(),
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn default_archive_filename_is_a_dated_zip() {
        let name = default_archive_filename();
        let date = name
            .strip_prefix("noteharbor-archive-")
            .and_then(|rest| rest.strip_suffix(".zip"))
            .expect("dated archive name");

        assert_eq!(date.len(), 10, "{name}");
        assert_eq!(&date[4..5], "-", "{name}");
        assert_eq!(&date[7..8], "-", "{name}");
        assert!(date[..4].chars().all(|c| c.is_ascii_digit()), "{name}");
        assert!(date[5..7].chars().all(|c| c.is_ascii_digit()), "{name}");
        assert!(date[8..].chars().all(|c| c.is_ascii_digit()), "{name}");
    }
}

#[cfg(test)]
mod coverage_tests {
    use super::*;

    #[test]
    fn build_export_zip_marks_an_absent_images_dir_and_walks_present_ones() {
        let dir = tempfile::tempdir().expect("tempdir");
        let snapshot = dir.path().join("banknotes.db");
        std::fs::write(&snapshot, b"db").expect("snapshot");

        fn names(bytes: Vec<u8>) -> Vec<String> {
            let mut archive =
                zip::ZipArchive::new(std::io::Cursor::new(bytes)).expect("zip archive");
            (0..archive.len())
                .map(|index| {
                    archive
                        .by_index(index)
                        .expect("entry")
                        .name()
                        .expect("name")
                        .into_owned()
                })
                .collect()
        }

        let bytes = build_export_zip(&snapshot, &dir.path().join("no-images")).expect("zip");
        assert!(names(bytes).iter().any(|name| name == "images/.keep"));

        let images = dir.path().join("images");
        std::fs::create_dir_all(images.join("notes").join("1")).expect("images");
        std::fs::write(images.join("notes").join("1").join("x.jpg"), b"x").expect("image");
        std::fs::create_dir_all(images.join("empty")).expect("empty dir");
        let bytes = build_export_zip(&snapshot, &images).expect("zip");
        assert!(names(bytes)
            .iter()
            .any(|name| name == "images/notes/1/x.jpg"));
    }
}
