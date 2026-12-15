//! SQLite layer: pool, schema/migrations, and collection CRUD over
//! `rusqlite` + `r2d2`. Statements keep the historical SQL verbatim so ordering,
//! defaults (`datetime('now')`), and migration behavior match exactly.

use std::{
    collections::{HashMap, HashSet},
    path::{Path, PathBuf},
    time::Duration,
};

use r2d2::{CustomizeConnection, Pool};
use r2d2_sqlite::SqliteConnectionManager;
use rusqlite::{params, Connection, ErrorCode, Row};
use serde::Serialize;

use crate::error::{is_database_unavailable, AppError};

pub type DbPool = Pool<SqliteConnectionManager>;

/// Every pooled connection enforces foreign keys (the cascade deletes the
/// schema relies on) and waits on locked rows with a 5 s busy timeout
/// instead of failing immediately.
#[derive(Debug)]
struct ConnectionSetup;

impl CustomizeConnection<Connection, rusqlite::Error> for ConnectionSetup {
    fn on_acquire(&self, conn: &mut Connection) -> Result<(), rusqlite::Error> {
        conn.execute_batch("PRAGMA foreign_keys = ON;")?;
        conn.busy_timeout(Duration::from_secs(5))?;
        Ok(())
    }
}

#[derive(Debug)]
pub enum DbError {
    /// A SQLITE_* availability failure; the raw engine message is kept so
    /// routes that answer it directly stay byte-identical.
    Unavailable(String),
    /// A friendly UNIQUE-violation message.
    Conflict(String),
    /// Anything else, with the engine message.
    Failed(String),
}

impl DbError {
    pub fn user_message(&self) -> &str {
        match self {
            Self::Unavailable(message) | Self::Conflict(message) | Self::Failed(message) => message,
        }
    }
}

fn availability_prefix(code: ErrorCode) -> Option<&'static str> {
    Some(match code {
        ErrorCode::DatabaseBusy => "SQLITE_BUSY",
        ErrorCode::CannotOpen => "SQLITE_CANTOPEN",
        ErrorCode::DatabaseCorrupt => "SQLITE_CORRUPT",
        ErrorCode::SystemIoFailure => "SQLITE_IOERR",
        ErrorCode::DatabaseLocked => "SQLITE_LOCKED",
        ErrorCode::NotADatabase => "SQLITE_NOTADB",
        ErrorCode::PermissionDenied => "SQLITE_PERM",
        ErrorCode::ReadOnly => "SQLITE_READONLY",
        _ => return None,
    })
}

pub(crate) fn classify(error: rusqlite::Error) -> DbError {
    match &error {
        rusqlite::Error::SqliteFailure(sqlite_error, _) => {
            match availability_prefix(sqlite_error.code) {
                Some(prefix) if is_database_unavailable(prefix) => {
                    DbError::Unavailable(error.to_string())
                }
                _ => DbError::Failed(error.to_string()),
            }
        }
        _ => DbError::Failed(error.to_string()),
    }
}

fn is_unique_violation(error: &rusqlite::Error, constraint: &str) -> bool {
    error
        .to_string()
        .contains(&format!("UNIQUE constraint failed: {constraint}"))
}

impl From<DbError> for AppError {
    fn from(error: DbError) -> Self {
        match error {
            DbError::Unavailable(_) => Self::DatabaseUnavailable,
            DbError::Conflict(message) | DbError::Failed(message) => Self::Http {
                status: axum::http::StatusCode::INTERNAL_SERVER_ERROR,
                message,
            },
        }
    }
}

/// Runs `op` on a pooled connection on a blocking thread: rusqlite and pool
/// checkout both block, so they must never run on an async worker. This is
/// the sync-pool-in-async answer: one blocking-thread hop per request,
/// transactions on the checked-out connection.
pub async fn with_conn<T, F>(pool: &DbPool, op: F) -> Result<T, AppError>
where
    F: FnOnce(&mut r2d2::PooledConnection<SqliteConnectionManager>) -> Result<T, DbError>
        + Send
        + 'static,
    T: Send + 'static,
{
    let pool = pool.clone();
    tokio::task::spawn_blocking(move || {
        let mut conn = pool.get().map_err(|_| AppError::DatabaseUnavailable)?;
        op(&mut conn).map_err(AppError::from)
    })
    .await
    .map_err(|_| AppError::Http {
        status: axum::http::StatusCode::INTERNAL_SERVER_ERROR,
        message: "Request failed.".to_owned(),
    })?
}

// ---------------------------------------------------------------------------
// Open + migrations (ports `openDatabase` / `initializeSchema` and helpers)
// ---------------------------------------------------------------------------

fn table_columns(conn: &Connection, table: &str) -> Result<Vec<String>, rusqlite::Error> {
    let mut stmt = conn.prepare("SELECT name FROM pragma_table_info(?1)")?;
    let rows = stmt.query_map(params![table], |row| row.get::<_, String>(0))?;
    rows.collect()
}

fn table_sql(conn: &Connection, table: &str) -> Result<String, DbError> {
    match conn.query_row(
        "SELECT sql FROM sqlite_master WHERE type = 'table' AND name = ?1",
        params![table],
        |row| row.get::<_, Option<String>>(0),
    ) {
        Ok(sql) => Ok(sql.unwrap_or_default()),
        Err(rusqlite::Error::QueryReturnedNoRows) => Ok(String::new()),
        Err(error) => Err(classify(error)),
    }
}

fn has_column(conn: &Connection, table: &str, column: &str) -> Result<bool, DbError> {
    Ok(table_columns(conn, table)
        .map_err(classify)?
        .iter()
        .any(|name| name == column))
}

/// Runs a parameter-free SELECT and collects every row. (Chaining
/// `prepare()?.query_map()?.collect()` on temporaries does not borrow-check,
/// so this helper holds the statement binding.)
fn query_all<T, F>(conn: &Connection, sql: &str, map: F) -> Result<Vec<T>, DbError>
where
    F: FnMut(&Row<'_>) -> rusqlite::Result<T>,
{
    let mut stmt = conn.prepare(sql).map_err(classify)?;
    let rows = stmt.query_map([], map).map_err(classify)?;
    rows.collect::<Result<Vec<_>, _>>().map_err(classify)
}

fn normalize_collection_name(name: &str) -> String {
    name.split_whitespace().collect::<Vec<_>>().join(" ")
}

fn ensure_collections_table(conn: &mut Connection) -> Result<(), DbError> {
    conn.execute_batch(
        "CREATE TABLE IF NOT EXISTS collections (
           id INTEGER PRIMARY KEY AUTOINCREMENT,
           name TEXT NOT NULL,
           display_order INTEGER,
           created_at TEXT DEFAULT (datetime('now')),
           updated_at TEXT DEFAULT (datetime('now'))
         );

         CREATE UNIQUE INDEX IF NOT EXISTS idx_collections_name_nocase
           ON collections(name COLLATE NOCASE);",
    )
    .map_err(classify)?;

    if !has_column(conn, "collections", "display_order")? {
        conn.execute_batch("ALTER TABLE collections ADD COLUMN display_order INTEGER")
            .map_err(classify)?;
    }

    // The default-collection flag is retired: databases written before the
    // removal lose the column (and its partial unique index) here.
    conn.execute_batch("DROP INDEX IF EXISTS idx_collections_single_default")
        .map_err(classify)?;

    if has_column(conn, "collections", "is_default")? {
        conn.execute_batch("ALTER TABLE collections DROP COLUMN is_default")
            .map_err(classify)?;
    }

    conn.execute_batch(
        "CREATE INDEX IF NOT EXISTS idx_collections_display_order
           ON collections(display_order, id);",
    )
    .map_err(classify)?;

    // Backfill the manual order for collections that never had one. Runs on
    // every open so a partial backfill self-heals.
    let missing: Vec<i64> = query_all(
        conn,
        "SELECT id FROM collections WHERE display_order IS NULL ORDER BY id ASC",
        |row| row.get(0),
    )?;

    if missing.is_empty() {
        return Ok(());
    }

    let max_order: i64 = conn
        .query_row(
            "SELECT COALESCE(MAX(display_order), 0) AS value FROM collections",
            [],
            |row| row.get(0),
        )
        .map_err(classify)?;

    let tx = conn.transaction().map_err(classify)?;
    for (next_order, id) in (max_order + 1..).zip(missing) {
        tx.execute(
            "UPDATE collections SET display_order = ?1 WHERE id = ?2",
            params![next_order, id],
        )
        .map_err(classify)?;
    }
    tx.commit().map_err(classify)?;
    Ok(())
}

fn find_first_collection_id(conn: &Connection) -> Result<Option<i64>, DbError> {
    match conn.query_row(
        "SELECT id FROM collections ORDER BY display_order ASC, id ASC LIMIT 1",
        [],
        |row| row.get::<_, i64>(0),
    ) {
        Ok(id) => Ok(Some(id)),
        Err(rusqlite::Error::QueryReturnedNoRows) => Ok(None),
        Err(error) => Err(classify(error)),
    }
}

fn ensure_first_collection(conn: &mut Connection) -> Result<Option<i64>, DbError> {
    if let Some(id) = find_first_collection_id(conn)? {
        return Ok(Some(id));
    }

    let banknotes: i64 = conn
        .query_row("SELECT COUNT(*) AS value FROM banknotes", [], |row| {
            row.get(0)
        })
        .map_err(classify)?;
    let tags: i64 = conn
        .query_row("SELECT COUNT(*) AS value FROM tags", [], |row| row.get(0))
        .map_err(classify)?;

    if banknotes <= 0 && tags <= 0 {
        return Ok(None);
    }

    conn.execute(
        "INSERT INTO collections (name, display_order, created_at, updated_at)
         VALUES (?1, (SELECT COALESCE(MAX(display_order), 0) + 1 FROM collections), datetime('now'), datetime('now'))",
        params!["Default".to_owned()],
    )
    .map_err(classify)?;
    Ok(Some(conn.last_insert_rowid()))
}

fn migrate_tags_for_collection_scope(
    conn: &mut Connection,
    first_collection_id: Option<i64>,
) -> Result<(), DbError> {
    let tags_sql = table_sql(conn, "tags")?;
    let has_collection_column = has_column(conn, "tags", "collection_id")?;

    if !has_collection_column {
        conn.execute_batch("ALTER TABLE tags ADD COLUMN collection_id INTEGER")
            .map_err(classify)?;
        conn.execute(
            "UPDATE tags SET collection_id = ?1 WHERE collection_id IS NULL",
            params![first_collection_id],
        )
        .map_err(classify)?;
    }

    let normalized = tags_sql
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
        .to_uppercase();
    if normalized.contains("NAME TEXT NOT NULL UNIQUE") {
        // Mirrors the template interpolation: a missing first collection
        // binds NULL, which the later UPDATE cannot repair either.
        let fallback = first_collection_id
            .map(|id| id.to_string())
            .unwrap_or_else(|| "NULL".to_owned());
        conn.execute_batch(&format!(
            "PRAGMA foreign_keys = OFF;

             CREATE TABLE tags_new (
               id INTEGER PRIMARY KEY AUTOINCREMENT,
               name TEXT NOT NULL,
               collection_id INTEGER NOT NULL REFERENCES collections(id) ON DELETE CASCADE
             );

             INSERT INTO tags_new (id, name, collection_id)
             SELECT id, name, COALESCE(collection_id, {fallback})
             FROM tags;

             DROP TABLE tags;
             ALTER TABLE tags_new RENAME TO tags;

             PRAGMA foreign_keys = ON;"
        ))
        .map_err(classify)?;
    }

    conn.execute(
        "UPDATE tags SET collection_id = ?1 WHERE collection_id IS NULL",
        params![first_collection_id],
    )
    .map_err(classify)?;

    let rows: Vec<(i64, Option<i64>, String)> = query_all(
        conn,
        "SELECT id, collection_id, lower(name) AS normalized_name
         FROM tags
         ORDER BY collection_id ASC, normalized_name ASC, id ASC",
        |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)),
    )?;

    let tx = conn.transaction().map_err(classify)?;
    {
        let mut canonical_by_key: HashMap<(Option<i64>, String), i64> = HashMap::new();
        for (id, collection_id, normalized_name) in rows {
            let key = (collection_id, normalized_name);
            if let Some(canonical_id) = canonical_by_key.get(&key) {
                tx.execute(
                    "INSERT OR IGNORE INTO banknote_tags (banknote_id, tag_id)
                     SELECT banknote_id, ?1 FROM banknote_tags WHERE tag_id = ?2",
                    params![canonical_id, id],
                )
                .map_err(classify)?;
                tx.execute("DELETE FROM banknote_tags WHERE tag_id = ?1", params![id])
                    .map_err(classify)?;
                tx.execute("DELETE FROM tags WHERE id = ?1", params![id])
                    .map_err(classify)?;
            } else {
                canonical_by_key.insert(key, id);
            }
        }
    }
    tx.commit().map_err(classify)?;

    conn.execute_batch(
        "CREATE UNIQUE INDEX IF NOT EXISTS idx_tags_collection_name_nocase
           ON tags(collection_id, name COLLATE NOCASE);",
    )
    .map_err(classify)?;
    Ok(())
}

fn migrate_banknotes_for_collection_scope(
    conn: &mut Connection,
    first_collection_id: Option<i64>,
) -> Result<(), DbError> {
    if !has_column(conn, "banknotes", "collection_id")? {
        conn.execute_batch("ALTER TABLE banknotes ADD COLUMN collection_id INTEGER")
            .map_err(classify)?;
    }

    if let Some(id) = first_collection_id {
        if id > 0 {
            conn.execute(
                "UPDATE banknotes SET collection_id = ?1 WHERE collection_id IS NULL",
                params![id],
            )
            .map_err(classify)?;
        }
    }
    Ok(())
}

/// `banknotes`, shared by the fresh create and the two legacy rebuilds so the
/// shapes cannot drift. `owned` rides along; a database that predates it is
/// repaired by `ensure_banknotes_owned` after the rebuilds.
fn banknotes_definition(table: &str) -> String {
    format!(
        "CREATE TABLE IF NOT EXISTS {table} (
           id INTEGER PRIMARY KEY AUTOINCREMENT,
           collection_id INTEGER NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
           display_order INTEGER,
           denomination TEXT,
           issue_date TEXT,
           catalog_number TEXT,
           grading_company TEXT,
           grade TEXT,
           watermark TEXT,
           serial TEXT,
           url TEXT,
           notes TEXT,
           scraped_data TEXT,
           images TEXT,
           scrape_status TEXT DEFAULT 'pending',
           scrape_error TEXT,
           created_at TEXT DEFAULT (datetime('now')),
           updated_at TEXT DEFAULT (datetime('now')),
           owned INTEGER NOT NULL DEFAULT 0
         )"
    )
}

/// Every `banknotes` column, in creation order. Rebuilds copy the ones an old
/// database already has, so a column added later (like `owned`) survives them.
const BANKNOTES_COLUMNS: [&str; 19] = [
    "id",
    "collection_id",
    "display_order",
    "denomination",
    "issue_date",
    "catalog_number",
    "grading_company",
    "grade",
    "watermark",
    "serial",
    "url",
    "notes",
    "scraped_data",
    "images",
    "scrape_status",
    "scrape_error",
    "created_at",
    "updated_at",
    "owned",
];

fn migrate_banknotes_foreign_key(conn: &mut Connection) -> Result<(), DbError> {
    let hits: Vec<bool> = query_all(conn, "PRAGMA foreign_key_list(banknotes)", |row| {
        let table: String = row.get("table")?;
        let from: String = row.get("from")?;
        Ok(table == "collections" && from == "collection_id")
    })?;
    let has_fk = hits.into_iter().any(|hit| hit);

    if has_fk {
        return Ok(());
    }

    // Legacy databases added collection_id via ALTER TABLE, which cannot
    // declare a foreign key. Rebuild so deletes cascade instead of orphaning.
    let desired = BANKNOTES_COLUMNS;
    let existing: HashSet<String> = table_columns(conn, "banknotes")
        .map_err(classify)?
        .into_iter()
        .collect();
    let shared: Vec<&str> = desired
        .iter()
        .filter(|column| existing.contains(**column))
        .copied()
        .collect();
    let column_list = shared.join(", ");

    conn.execute_batch(&format!(
        "PRAGMA foreign_keys = OFF;

         {new_table};

         INSERT INTO banknotes_new ({column_list})
         SELECT {column_list} FROM banknotes;

         DROP TABLE banknotes;
         ALTER TABLE banknotes_new RENAME TO banknotes;

         PRAGMA foreign_keys = ON;",
        new_table = banknotes_definition("banknotes_new"),
    ))
    .map_err(classify)?;
    Ok(())
}

/// `banknotes.owned`: whether the collector holds the physical note. Runs
/// before the rebuilds so a database that predates the column gains it before
/// its rows are copied. The column keeps the same `DEFAULT 0` as a fresh
/// schema, so rows from before ownership existed are unowned like new notes.
fn ensure_banknotes_owned(conn: &Connection) -> Result<(), DbError> {
    if !has_column(conn, "banknotes", "owned")? {
        conn.execute_batch("ALTER TABLE banknotes ADD COLUMN owned INTEGER NOT NULL DEFAULT 0")
            .map_err(classify)?;
    }
    Ok(())
}

// The Showcases node tree (ADR 0001) and its catalog extension. Additive and
// idempotent: `CREATE ... IF NOT EXISTS` everywhere, plus a one-time rebuild
// of `showcase_nodes` for databases written before `catalog_entry`.
fn ensure_showcases_schema(conn: &mut Connection) -> Result<(), DbError> {
    conn.execute_batch(
        "CREATE TABLE IF NOT EXISTS categories (
           id INTEGER PRIMARY KEY AUTOINCREMENT,
           name TEXT NOT NULL,
           created_at TEXT DEFAULT (datetime('now')),
           updated_at TEXT DEFAULT (datetime('now'))
         );

         CREATE UNIQUE INDEX IF NOT EXISTS idx_categories_name_nocase
           ON categories(name COLLATE NOCASE);

         CREATE TABLE IF NOT EXISTS showcases (
           id INTEGER PRIMARY KEY AUTOINCREMENT,
           name TEXT NOT NULL,
           display_order INTEGER,
           created_at TEXT DEFAULT (datetime('now')),
           updated_at TEXT DEFAULT (datetime('now'))
         );

         CREATE UNIQUE INDEX IF NOT EXISTS idx_showcases_name_nocase
           ON showcases(name COLLATE NOCASE);

         CREATE INDEX IF NOT EXISTS idx_showcases_display_order
           ON showcases(display_order, id);",
    )
    .map_err(classify)?;

    ensure_showcase_nodes_table(conn)?;
    // The retired catalog specimen join. Earlier builds kept specimen sets per
    // Catalog entry; nothing reads them now, so a leftover table is dropped.
    conn.execute_batch("DROP TABLE IF EXISTS showcase_catalog_notes")
        .map_err(classify)?;

    // Fill a null position, per sibling group, in id order. Only self-heals a
    // partially written tree.
    let missing: Vec<(i64, i64, Option<i64>)> = query_all(
        conn,
        "SELECT id, showcase_id, parent_node_id
         FROM showcase_nodes
         WHERE position IS NULL
         ORDER BY id ASC",
        |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)),
    )?;

    if missing.is_empty() {
        return Ok(());
    }

    let tx = conn.transaction().map_err(classify)?;
    for (id, showcase_id, parent_node_id) in missing {
        let current: i64 = tx
            .query_row(
                "SELECT COALESCE(MAX(position), 0) AS value
                 FROM showcase_nodes
                 WHERE showcase_id = ?1 AND parent_node_id IS ?2",
                params![showcase_id, parent_node_id],
                |row| row.get(0),
            )
            .map_err(classify)?;
        tx.execute(
            "UPDATE showcase_nodes SET position = ?1 WHERE id = ?2",
            params![current + 1, id],
        )
        .map_err(classify)?;
    }
    tx.commit().map_err(classify)?;
    Ok(())
}

/// `showcase_nodes`, in the shape that allows `catalog_entry` and carries the
/// entry metadata. Shared by the fresh create and the legacy rebuild so both
/// shapes stay identical. The self-reference stays `showcase_nodes`: the
/// rebuild relies on the rename to resolve it.
fn showcase_nodes_definition(table: &str) -> String {
    format!(
        "CREATE TABLE IF NOT EXISTS {table} (
           id INTEGER PRIMARY KEY AUTOINCREMENT,
           showcase_id INTEGER NOT NULL REFERENCES showcases(id) ON DELETE CASCADE,
           parent_node_id INTEGER REFERENCES showcase_nodes(id) ON DELETE CASCADE,
           node_type TEXT NOT NULL
             CHECK (node_type IN ('category','grouping','note','catalog_entry')),
           category_id INTEGER REFERENCES categories(id) ON DELETE RESTRICT,
           name TEXT,
           note_id INTEGER REFERENCES banknotes(id) ON DELETE CASCADE,
           cover_note_id INTEGER REFERENCES banknotes(id) ON DELETE SET NULL,
           catalog_number TEXT,
           denomination TEXT,
           issue_date TEXT,
           source TEXT,
           notes TEXT,
           position INTEGER,
           created_at TEXT DEFAULT (datetime('now')),
           updated_at TEXT DEFAULT (datetime('now'))
         )"
    )
}

/// The columns a legacy `showcase_nodes` row is copied through during the
/// rebuild; the catalog metadata starts NULL.
const SHOWCASE_NODE_COPY_COLUMNS: &str = concat!(
    "id, showcase_id, parent_node_id, node_type, category_id, name, ",
    "note_id, cover_note_id, position, created_at, updated_at",
);

fn showcase_nodes_allow_catalog_entries(conn: &Connection) -> Result<bool, DbError> {
    Ok(table_sql(conn, "showcase_nodes")?
        .to_uppercase()
        .contains("CATALOG_ENTRY"))
}

fn ensure_showcase_nodes_table(conn: &mut Connection) -> Result<(), DbError> {
    conn.execute_batch(&showcase_nodes_definition("showcase_nodes"))
        .map_err(classify)?;

    if !showcase_nodes_allow_catalog_entries(conn)? {
        // Rebuild for the wider CHECK and the new columns. The transaction
        // rolls back on failure, so an interrupted migration never leaves
        // half a table behind. The pragma is set outside it (SQLite ignores it
        // inside a transaction) on the fresh connection `initialize_schema`
        // runs on.
        conn.execute_batch("PRAGMA foreign_keys = OFF")
            .map_err(classify)?;
        let rebuild = (|| {
            let tx = conn.transaction().map_err(classify)?;
            tx.execute_batch(&format!(
                "DROP TABLE IF EXISTS showcase_nodes_new;

                 {new_table};

                 INSERT INTO showcase_nodes_new ({columns})
                 SELECT {columns} FROM showcase_nodes;

                 DROP TABLE showcase_nodes;
                 ALTER TABLE showcase_nodes_new RENAME TO showcase_nodes;",
                new_table = showcase_nodes_definition("showcase_nodes_new"),
                columns = SHOWCASE_NODE_COPY_COLUMNS,
            ))
            .map_err(classify)?;
            tx.commit().map_err(classify)
        })();
        conn.execute_batch("PRAGMA foreign_keys = ON")
            .map_err(classify)?;
        rebuild?;
    }

    // A database from an intermediate build may carry the new CHECK but miss a
    // metadata column; add it rather than rebuilding again.
    for column in [
        "catalog_number",
        "denomination",
        "issue_date",
        "source",
        "notes",
    ] {
        if !has_column(conn, "showcase_nodes", column)? {
            conn.execute_batch(&format!(
                "ALTER TABLE showcase_nodes ADD COLUMN {column} TEXT"
            ))
            .map_err(classify)?;
        }
    }

    // Recreated after the rebuild, which drops the old table's indexes.
    conn.execute_batch(
        "CREATE UNIQUE INDEX IF NOT EXISTS idx_showcase_nodes_category_once
           ON showcase_nodes(showcase_id, category_id) WHERE node_type = 'category';

         CREATE INDEX IF NOT EXISTS idx_showcase_nodes_parent
           ON showcase_nodes(parent_node_id, position, id);",
    )
    .map_err(classify)?;
    Ok(())
}

fn initialize_schema(conn: &mut Connection) -> Result<(), DbError> {
    ensure_collections_table(conn)?;

    conn.execute_batch(&banknotes_definition("banknotes"))
        .map_err(classify)?;
    // Runs before the rebuilds: a database that predates the column gains it
    // here, so its existing rows are copied as owned instead of falling to the
    // new table's unowned default.
    ensure_banknotes_owned(conn)?;

    conn.execute_batch(
        "CREATE TABLE IF NOT EXISTS tags (
           id INTEGER PRIMARY KEY AUTOINCREMENT,
           name TEXT NOT NULL,
           collection_id INTEGER NOT NULL REFERENCES collections(id) ON DELETE CASCADE
         );

         CREATE TABLE IF NOT EXISTS banknote_tags (
           banknote_id INTEGER NOT NULL REFERENCES banknotes(id) ON DELETE CASCADE,
           tag_id INTEGER NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
           PRIMARY KEY (banknote_id, tag_id)
         );",
    )
    .map_err(classify)?;

    ensure_showcases_schema(conn)?;

    let first_collection_id = ensure_first_collection(conn)?;

    if table_sql(conn, "banknotes")?
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
        .to_uppercase()
        .contains("UNIQUE(CATALOG_NUMBER,SERIAL)")
    {
        let fallback = first_collection_id
            .map(|id| id.to_string())
            .unwrap_or_else(|| "NULL".to_owned());
        // Copy whatever the old table has; a missing collection becomes the
        // first collection, as `migrate_banknotes_for_collection_scope` does.
        let existing: HashSet<String> = table_columns(conn, "banknotes")
            .map_err(classify)?
            .into_iter()
            .collect();
        let columns: Vec<&str> = BANKNOTES_COLUMNS
            .iter()
            .filter(|column| **column == "collection_id" || existing.contains(**column))
            .copied()
            .collect();
        let insert_columns = columns.join(", ");
        let select_exprs: Vec<String> = columns
            .iter()
            .map(|column| {
                if *column == "collection_id" {
                    fallback.clone()
                } else {
                    (*column).to_owned()
                }
            })
            .collect();
        conn.execute_batch(&format!(
            "PRAGMA foreign_keys = OFF;

             {new_table};

             INSERT INTO banknotes_new ({insert_columns})
             SELECT {select_exprs} FROM banknotes;

             DROP TABLE banknotes;
             ALTER TABLE banknotes_new RENAME TO banknotes;

             PRAGMA foreign_keys = ON;",
            new_table = banknotes_definition("banknotes_new"),
            select_exprs = select_exprs.join(", "),
        ))
        .map_err(classify)?;
    }

    migrate_banknotes_for_collection_scope(conn, first_collection_id)?;
    migrate_tags_for_collection_scope(conn, first_collection_id)?;
    migrate_banknotes_foreign_key(conn)?;

    conn.execute_batch(
        "CREATE INDEX IF NOT EXISTS idx_banknotes_collection_display_order
           ON banknotes(collection_id, display_order, id);

         CREATE INDEX IF NOT EXISTS idx_banknotes_collection_id
           ON banknotes(collection_id);

         CREATE INDEX IF NOT EXISTS idx_tags_collection_id
           ON tags(collection_id);",
    )
    .map_err(classify)?;

    // Drop the legacy share-token table if it exists.
    conn.execute_batch("DROP TABLE IF EXISTS slideshow_sessions")
        .map_err(classify)?;

    if !has_column(conn, "banknotes", "display_order")? {
        conn.execute_batch("ALTER TABLE banknotes ADD COLUMN display_order INTEGER")
            .map_err(classify)?;
    }

    let collection_ids: Vec<i64> =
        query_all(conn, "SELECT id FROM collections ORDER BY id ASC", |row| {
            row.get(0)
        })?;

    let tx = conn.transaction().map_err(classify)?;
    for collection_id in collection_ids {
        let mut missing_stmt = tx
            .prepare(
                "SELECT id FROM banknotes
                 WHERE collection_id = ?1 AND display_order IS NULL
                 ORDER BY id ASC",
            )
            .map_err(classify)?;
        let missing_rows = missing_stmt
            .query_map(params![collection_id], |row| row.get::<_, i64>(0))
            .map_err(classify)?;
        let missing: Vec<i64> = missing_rows
            .collect::<Result<Vec<_>, _>>()
            .map_err(classify)?;

        if missing.is_empty() {
            continue;
        }

        let max_order: i64 = tx
            .query_row(
                "SELECT COALESCE(MAX(display_order), 0) AS value FROM banknotes WHERE collection_id = ?1",
                params![collection_id],
                |row| row.get(0),
            )
            .map_err(classify)?;

        for (next_order, id) in (max_order + 1..).zip(missing) {
            tx.execute(
                "UPDATE banknotes SET display_order = ?1 WHERE id = ?2",
                params![next_order, id],
            )
            .map_err(classify)?;
        }
    }
    tx.commit().map_err(classify)?;
    Ok(())
}

/// Opens (creating dirs and file as needed) the database at `db_path` and
/// runs the full migration chain once, before serving. Synchronous by design:
/// callers on async workers wrap this in `spawn_blocking`.
pub fn open_pool(db_path: &Path) -> Result<DbPool, String> {
    if let Some(data_dir) = db_path.parent() {
        for dir in [
            data_dir.to_path_buf(),
            data_dir.join("images"),
            data_dir.join("images").join("notes"),
        ] {
            std::fs::create_dir_all(&dir)
                .map_err(|error| format!("cannot create {}: {error}", dir.display()))?;
        }
    }

    let manager = SqliteConnectionManager::file(db_path);
    let pool = Pool::builder()
        .connection_customizer(Box::new(ConnectionSetup))
        .build(manager)
        .map_err(|error| format!("cannot open pool: {error}"))?;

    let mut conn = pool
        .get()
        .map_err(|error| format!("cannot open database: {error}"))?;
    initialize_schema(&mut conn).map_err(|error| error.user_message().to_owned())?;
    Ok(pool)
}

pub fn default_db_path(data_dir: &Path) -> PathBuf {
    data_dir.join("banknotes.db")
}

// ---------------------------------------------------------------------------
// Collections
// ---------------------------------------------------------------------------

#[derive(Debug, Clone, Serialize)]
pub struct Collection {
    pub id: i64,
    pub name: String,
    pub display_order: Option<i64>,
    pub created_at: String,
    pub updated_at: String,
    pub note_count: i64,
}

fn map_collection(row: &Row<'_>) -> rusqlite::Result<Collection> {
    Ok(Collection {
        id: row.get(0)?,
        name: row.get(1)?,
        display_order: row.get(2)?,
        created_at: row.get(3)?,
        updated_at: row.get(4)?,
        note_count: row.get(5)?,
    })
}

const LIST_COLLECTIONS_SQL: &str = "SELECT
    collections.id,
    collections.name,
    collections.display_order,
    collections.created_at,
    collections.updated_at,
    (SELECT COUNT(*) FROM banknotes WHERE banknotes.collection_id = collections.id) AS note_count
  FROM collections
  ORDER BY display_order ASC, id ASC";

const GET_COLLECTION_SQL: &str = "SELECT
    collections.id,
    collections.name,
    collections.display_order,
    collections.created_at,
    collections.updated_at,
    (SELECT COUNT(*) FROM banknotes WHERE banknotes.collection_id = collections.id) AS note_count
  FROM collections
  WHERE id = ?1";

pub fn get_all_collections(
    conn: &mut r2d2::PooledConnection<SqliteConnectionManager>,
) -> Result<Vec<Collection>, DbError> {
    list_collections(conn)
}

fn list_collections(conn: &Connection) -> Result<Vec<Collection>, DbError> {
    let mut stmt = conn.prepare(LIST_COLLECTIONS_SQL).map_err(classify)?;
    let rows = stmt.query_map([], map_collection).map_err(classify)?;
    rows.collect::<Result<Vec<_>, _>>().map_err(classify)
}

fn get_collection(conn: &Connection, id: i64) -> Result<Option<Collection>, DbError> {
    let mut stmt = conn.prepare(GET_COLLECTION_SQL).map_err(classify)?;
    match stmt.query_row(params![id], map_collection) {
        Ok(collection) => Ok(Some(collection)),
        Err(rusqlite::Error::QueryReturnedNoRows) => Ok(None),
        Err(error) => Err(classify(error)),
    }
}

fn next_default_collection_name(conn: &Connection) -> Result<String, DbError> {
    let taken: HashSet<String> = list_collections(conn)?
        .iter()
        .map(|collection| collection.name.to_lowercase())
        .collect();

    if !taken.contains("collection") {
        return Ok("Collection".to_owned());
    }

    let mut suffix = 2;
    while taken.contains(&format!("collection {suffix}")) {
        suffix += 1;
    }
    Ok(format!("Collection {suffix}"))
}

pub fn create_collection(
    conn: &mut r2d2::PooledConnection<SqliteConnectionManager>,
    name: &str,
) -> Result<Collection, DbError> {
    let normalized = normalize_collection_name(name);
    let final_name = if normalized.is_empty() {
        next_default_collection_name(conn)?
    } else {
        normalized
    };

    let inserted = conn.execute(
        "INSERT INTO collections (name, display_order, created_at, updated_at)
         VALUES (?1, (SELECT COALESCE(MAX(display_order), 0) + 1 FROM collections), datetime('now'), datetime('now'))",
        params![final_name],
    );
    match inserted {
        Ok(_) => {}
        Err(error) if is_unique_violation(&error, "collections.name") => {
            return Err(DbError::Conflict(
                "A collection with this name already exists.".to_owned(),
            ));
        }
        Err(error) => return Err(classify(error)),
    }

    let id = conn.last_insert_rowid();
    get_collection(conn, id)?.ok_or_else(|| DbError::Failed("Collection not found.".to_owned()))
}

pub fn rename_collection(
    conn: &mut r2d2::PooledConnection<SqliteConnectionManager>,
    id: i64,
    name: &str,
) -> Result<Collection, DbError> {
    let normalized = normalize_collection_name(name);
    if normalized.is_empty() {
        return Err(DbError::Failed("Collection name is required.".to_owned()));
    }
    if get_collection(conn, id)?.is_none() {
        return Err(DbError::Failed("Collection not found.".to_owned()));
    }

    match conn.execute(
        "UPDATE collections SET name = ?1, updated_at = datetime('now') WHERE id = ?2",
        params![normalized, id],
    ) {
        Ok(_) => {}
        Err(error) if is_unique_violation(&error, "collections.name") => {
            return Err(DbError::Conflict(
                "A collection with this name already exists.".to_owned(),
            ));
        }
        Err(error) => return Err(classify(error)),
    }

    get_collection(conn, id)?.ok_or_else(|| DbError::Failed("Collection not found.".to_owned()))
}

pub fn delete_collection(
    conn: &mut r2d2::PooledConnection<SqliteConnectionManager>,
    notes_images_dir: &Path,
    id: i64,
) -> Result<(), DbError> {
    if get_collection(conn, id)?.is_none() {
        return Err(DbError::Failed("Collection not found.".to_owned()));
    }

    let note_ids: Vec<i64> = {
        let mut note_ids_stmt = conn
            .prepare("SELECT id FROM banknotes WHERE collection_id = ?1 ORDER BY id ASC")
            .map_err(classify)?;
        let note_id_rows = note_ids_stmt
            .query_map(params![id], |row| row.get::<_, i64>(0))
            .map_err(classify)?;
        note_id_rows
            .collect::<Result<Vec<_>, _>>()
            .map_err(classify)?
    };

    let tx = conn.transaction().map_err(classify)?;
    tx.execute(
        "DELETE FROM banknotes WHERE collection_id = ?1",
        params![id],
    )
    .map_err(classify)?;
    tx.execute("DELETE FROM tags WHERE collection_id = ?1", params![id])
        .map_err(classify)?;
    tx.execute_batch(
        "DELETE FROM banknote_tags
         WHERE tag_id NOT IN (SELECT id FROM tags)
            OR banknote_id NOT IN (SELECT id FROM banknotes)",
    )
    .map_err(classify)?;
    tx.execute("DELETE FROM collections WHERE id = ?1", params![id])
        .map_err(classify)?;
    tx.commit().map_err(classify)?;

    for note_id in note_ids {
        let dir = notes_images_dir.join(note_id.to_string());
        if dir.exists() {
            std::fs::remove_dir_all(&dir).map_err(|error| DbError::Failed(error.to_string()))?;
        }
    }
    Ok(())
}

/// Checks that `ids` is a permutation of `existing`, answering `message` on
/// any empty, short, long, duplicate, or foreign list.
pub(crate) fn validate_reorder_ids(
    ids: &[i64],
    existing: &[i64],
    message: &str,
) -> Result<(), DbError> {
    let unique: HashSet<i64> = ids.iter().copied().collect();
    let is_permutation = !ids.is_empty()
        && ids.len() == existing.len()
        && unique.len() == ids.len()
        && existing.iter().all(|id| unique.contains(id));
    if !is_permutation {
        return Err(DbError::Failed(message.to_owned()));
    }
    Ok(())
}

pub fn reorder_collections(
    conn: &mut r2d2::PooledConnection<SqliteConnectionManager>,
    ids: &[i64],
) -> Result<Vec<Collection>, DbError> {
    const MESSAGE: &str = "Reorder request must include every collection exactly once.";
    let existing: Vec<i64> = list_collections(conn)?
        .iter()
        .map(|collection| collection.id)
        .collect();
    validate_reorder_ids(ids, &existing, MESSAGE)?;

    let tx = conn.transaction().map_err(classify)?;
    for (index, id) in ids.iter().enumerate() {
        tx.execute(
            "UPDATE collections SET display_order = ?1, updated_at = datetime('now') WHERE id = ?2",
            params![(index + 1) as i64, id],
        )
        .map_err(classify)?;
    }
    tx.commit().map_err(classify)?;
    list_collections(conn)
}

pub fn get_first_collection_id(
    conn: &mut r2d2::PooledConnection<SqliteConnectionManager>,
) -> Result<Option<i64>, DbError> {
    find_first_collection_id(conn)
}

pub fn collection_exists(
    conn: &mut r2d2::PooledConnection<SqliteConnectionManager>,
    id: i64,
) -> Result<bool, DbError> {
    Ok(get_collection(conn, id)?.is_some())
}

#[cfg(test)]
mod coverage_tests {
    use super::*;
    use crate::AppError;
    use rusqlite::Connection;

    fn open_memory() -> Connection {
        Connection::open_in_memory().expect("memory db")
    }

    #[test]
    fn db_errors_expose_their_messages_and_map_to_http() {
        assert_eq!(DbError::Unavailable("u".to_owned()).user_message(), "u");
        assert_eq!(DbError::Conflict("c".to_owned()).user_message(), "c");
        assert_eq!(DbError::Failed("f".to_owned()).user_message(), "f");

        assert!(matches!(
            AppError::from(DbError::Unavailable("u".to_owned())),
            AppError::DatabaseUnavailable
        ));
        for (error, expected) in [
            (DbError::Conflict("c".to_owned()), "c"),
            (DbError::Failed("f".to_owned()), "f"),
        ] {
            match AppError::from(error) {
                AppError::Http { status, message } => {
                    assert_eq!(status, axum::http::StatusCode::INTERNAL_SERVER_ERROR);
                    assert_eq!(message, expected);
                }
                AppError::DatabaseUnavailable => panic!("expected HTTP"),
            }
        }
    }

    #[test]
    fn availability_prefix_covers_every_sqlite_code() {
        for code in [
            ErrorCode::DatabaseBusy,
            ErrorCode::CannotOpen,
            ErrorCode::DatabaseCorrupt,
            ErrorCode::SystemIoFailure,
            ErrorCode::DatabaseLocked,
            ErrorCode::NotADatabase,
            ErrorCode::PermissionDenied,
            ErrorCode::ReadOnly,
        ] {
            assert!(availability_prefix(code).is_some(), "{code:?}");
        }
        assert_eq!(availability_prefix(ErrorCode::InternalMalfunction), None);
    }

    #[test]
    fn classify_marks_read_only_errors_unavailable_and_others_failed() {
        let dir = tempfile::tempdir().expect("tempdir");
        let path = dir.path().join("banknotes.db");
        {
            let conn = Connection::open(&path).expect("open");
            conn.execute_batch("CREATE TABLE t (id INTEGER);")
                .expect("schema");
        }
        let readonly =
            Connection::open_with_flags(&path, rusqlite::OpenFlags::SQLITE_OPEN_READ_ONLY)
                .expect("readonly open");
        let error = readonly
            .execute_batch("INSERT INTO t (id) VALUES (1)")
            .expect_err("write refused");
        assert!(matches!(classify(error), DbError::Unavailable(_)));

        let error = open_memory()
            .execute_batch("CREATE TABLE t (id INTEGER); CREATE TABLE t (id INTEGER);")
            .expect_err("duplicate table");
        assert!(matches!(classify(error), DbError::Failed(_)));
    }

    #[test]
    fn table_sql_is_empty_for_a_missing_table() {
        let conn = open_memory();
        assert_eq!(table_sql(&conn, "nope").expect("query"), "");
    }

    #[test]
    fn initialize_backfills_collection_and_note_order() {
        let mut conn = open_memory();
        conn.execute_batch(
            "CREATE TABLE collections (
               id INTEGER PRIMARY KEY AUTOINCREMENT,
               name TEXT NOT NULL,
               created_at TEXT DEFAULT (datetime('now')),
               updated_at TEXT DEFAULT (datetime('now'))
             );
             CREATE UNIQUE INDEX idx_collections_name_nocase
               ON collections(name COLLATE NOCASE);
             INSERT INTO collections (id, name) VALUES (4, 'B'), (2, 'A');

             CREATE TABLE banknotes (
               id INTEGER PRIMARY KEY AUTOINCREMENT,
               collection_id INTEGER NOT NULL,
               display_order INTEGER,
               denomination TEXT
             );
             INSERT INTO banknotes (id, collection_id, display_order)
               VALUES (1, 2, NULL), (2, 2, 7), (3, 4, NULL);",
        )
        .expect("legacy schema");

        initialize_schema(&mut conn).expect("migrates");

        let order: Vec<(i64, Option<i64>)> = query_all(
            &conn,
            "SELECT id, display_order FROM collections ORDER BY id",
            |row| Ok((row.get(0)?, row.get(1)?)),
        )
        .expect("collections");
        assert_eq!(order, vec![(2, Some(1)), (4, Some(2))]);

        let notes: Vec<(i64, Option<i64>)> = query_all(
            &conn,
            "SELECT id, display_order FROM banknotes ORDER BY id",
            |row| Ok((row.get(0)?, row.get(1)?)),
        )
        .expect("notes");
        assert_eq!(notes, vec![(1, Some(8)), (2, Some(7)), (3, Some(1))]);
    }

    #[test]
    fn no_collections_with_existing_notes_creates_the_default_one() {
        let mut conn = open_memory();
        conn.execute_batch(
            "CREATE TABLE banknotes (
               id INTEGER PRIMARY KEY AUTOINCREMENT,
               collection_id INTEGER,
               display_order INTEGER,
               denomination TEXT
             );
             INSERT INTO banknotes (denomination) VALUES ('10 Lei');",
        )
        .expect("legacy notes");

        initialize_schema(&mut conn).expect("migrates");

        let collections: Vec<String> =
            query_all(&conn, "SELECT name FROM collections", |row| row.get(0))
                .expect("collections");
        assert_eq!(collections, vec!["Default".to_owned()]);
        let linked: i64 = conn
            .query_row(
                "SELECT collection_id FROM banknotes WHERE denomination = '10 Lei'",
                [],
                |row| row.get(0),
            )
            .expect("linked");
        assert_eq!(linked, 1);
    }

    #[test]
    fn legacy_unique_tags_are_scoped_and_deduped() {
        let mut conn = open_memory();
        conn.execute_batch(
            "CREATE TABLE collections (
               id INTEGER PRIMARY KEY AUTOINCREMENT,
               name TEXT NOT NULL,
               display_order INTEGER
             );
             INSERT INTO collections (id, name, display_order) VALUES (7, 'Only', 1);

             CREATE TABLE banknotes (
               id INTEGER PRIMARY KEY AUTOINCREMENT,
               collection_id INTEGER,
               display_order INTEGER,
               denomination TEXT
             );
             INSERT INTO banknotes (id, collection_id) VALUES (1, 7);

             CREATE TABLE tags (
               id INTEGER PRIMARY KEY AUTOINCREMENT,
               name TEXT NOT NULL UNIQUE
             );
             INSERT INTO tags (id, name) VALUES (10, 'Foo'), (11, 'foo'), (12, 'Bar');

             CREATE TABLE banknote_tags (
               banknote_id INTEGER NOT NULL,
               tag_id INTEGER NOT NULL,
               PRIMARY KEY (banknote_id, tag_id)
             );
             INSERT INTO banknote_tags (banknote_id, tag_id)
               VALUES (1, 10), (1, 11), (1, 12);",
        )
        .expect("legacy tags");

        initialize_schema(&mut conn).expect("migrates");

        let tags: Vec<(i64, String, i64)> = query_all(
            &conn,
            "SELECT id, name, collection_id FROM tags ORDER BY id",
            |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)),
        )
        .expect("tags");
        assert_eq!(
            tags,
            vec![(10, "Foo".to_owned(), 7), (12, "Bar".to_owned(), 7)]
        );
        let links: Vec<i64> = query_all(
            &conn,
            "SELECT tag_id FROM banknote_tags ORDER BY tag_id",
            |row| row.get(0),
        )
        .expect("links");
        assert_eq!(links, vec![10, 12]);
    }

    #[test]
    fn banknotes_without_the_collection_foreign_key_are_rebuilt() {
        let mut conn = open_memory();
        let legacy = banknotes_definition("banknotes")
            .replace(" REFERENCES collections(id) ON DELETE CASCADE", "");
        conn.execute_batch(&format!(
            "CREATE TABLE collections (
               id INTEGER PRIMARY KEY AUTOINCREMENT,
               name TEXT NOT NULL
             );
             INSERT INTO collections (id, name) VALUES (1, 'Only');
             {legacy};
             INSERT INTO banknotes (collection_id, denomination, owned)
               VALUES (1, '10 Lei', 1);"
        ))
        .expect("legacy banknotes");

        initialize_schema(&mut conn).expect("migrates");

        let fk: i64 = conn
            .query_row(
                "SELECT COUNT(*) FROM pragma_foreign_key_list('banknotes')
                 WHERE \"table\" = 'collections' AND \"from\" = 'collection_id'",
                [],
                |row| row.get(0),
            )
            .expect("fk");
        assert_eq!(fk, 1);
    }

    #[test]
    fn null_showcase_positions_are_filled_per_sibling_group() {
        let mut conn = open_memory();
        conn.execute_batch(
            "CREATE TABLE showcases (
               id INTEGER PRIMARY KEY AUTOINCREMENT,
               name TEXT NOT NULL,
               display_order INTEGER
             );
             CREATE TABLE categories (
               id INTEGER PRIMARY KEY AUTOINCREMENT,
               name TEXT NOT NULL,
               created_at TEXT DEFAULT (datetime('now')),
               updated_at TEXT DEFAULT (datetime('now'))
             );
             CREATE TABLE showcase_nodes (
               id INTEGER PRIMARY KEY AUTOINCREMENT,
               showcase_id INTEGER NOT NULL,
               parent_node_id INTEGER,
               node_type TEXT NOT NULL CHECK (node_type IN ('category','grouping','note')),
               category_id INTEGER,
               name TEXT,
               note_id INTEGER,
               cover_note_id INTEGER,
               position INTEGER,
               created_at TEXT DEFAULT (datetime('now')),
               updated_at TEXT DEFAULT (datetime('now'))
             );
             INSERT INTO showcases (id, name) VALUES (1, 'S');
             INSERT INTO showcase_nodes (id, showcase_id, node_type, position)
               VALUES (1, 1, 'grouping', NULL), (2, 1, 'grouping', 4), (3, 1, 'grouping', NULL);",
        )
        .expect("legacy tree");

        initialize_schema(&mut conn).expect("migrates");

        let rows: Vec<(i64, Option<i64>)> = query_all(
            &conn,
            "SELECT id, position FROM showcase_nodes ORDER BY id",
            |row| Ok((row.get(0)?, row.get(1)?)),
        )
        .expect("positions");
        assert_eq!(rows, vec![(1, Some(5)), (2, Some(4)), (3, Some(6))]);
    }

    #[test]
    fn next_default_name_steps_past_taken_suffixes() {
        let conn = open_memory();
        conn.execute_batch(
            "CREATE TABLE collections (
               id INTEGER PRIMARY KEY AUTOINCREMENT,
               name TEXT NOT NULL,
               display_order INTEGER,
               created_at TEXT DEFAULT (datetime('now')),
               updated_at TEXT DEFAULT (datetime('now'))
             );
             INSERT INTO collections (name) VALUES ('Collection'), ('Collection 2'), ('Collection 4');
             CREATE TABLE banknotes (id INTEGER PRIMARY KEY, collection_id INTEGER);",
        )
        .expect("seed");
        assert_eq!(
            next_default_collection_name(&conn).expect("name"),
            "Collection 3"
        );
    }

    #[test]
    fn direct_collection_writes_cover_their_refusals() {
        let dir = tempfile::tempdir().expect("tempdir");
        let db_path = dir.path().join("banknotes.db");
        let pool = open_pool(&db_path).expect("pool");
        let mut conn = pool.get().expect("conn");

        let created = create_collection(&mut conn, "One").expect("create");
        assert_eq!(created.name, "One");
        assert!(create_collection(&mut conn, "one").is_err());
        assert_eq!(
            rename_collection(&mut conn, created.id, "   ")
                .unwrap_err()
                .user_message(),
            "Collection name is required."
        );
        assert_eq!(
            rename_collection(&mut conn, 999, "Missing")
                .unwrap_err()
                .user_message(),
            "Collection not found."
        );
        assert_eq!(
            delete_collection(&mut conn, &dir.path().join("images"), 999)
                .unwrap_err()
                .user_message(),
            "Collection not found."
        );

        let other = create_collection(&mut conn, "Two").expect("create");
        assert_eq!(
            reorder_collections(&mut conn, &[created.id, created.id])
                .unwrap_err()
                .user_message(),
            "Reorder request must include every collection exactly once."
        );
        assert_eq!(
            reorder_collections(&mut conn, &[created.id, 999])
                .unwrap_err()
                .user_message(),
            "Reorder request must include every collection exactly once."
        );
        assert_eq!(
            get_first_collection_id(&mut conn).expect("first"),
            Some(created.id)
        );
        assert!(collection_exists(&mut conn, other.id).expect("exists"));
    }

    #[test]
    fn deleting_a_collection_removes_its_note_image_directories() {
        let dir = tempfile::tempdir().expect("tempdir");
        let db_path = dir.path().join("banknotes.db");
        let pool = open_pool(&db_path).expect("pool");
        let mut conn = pool.get().expect("conn");
        let collection = create_collection(&mut conn, "Photos").expect("create");
        conn.execute(
            "INSERT INTO banknotes (collection_id, denomination) VALUES (?1, 'x')",
            params![collection.id],
        )
        .expect("note");
        let note_id = conn.last_insert_rowid();
        let note_dir = dir
            .path()
            .join("images")
            .join("notes")
            .join(note_id.to_string());
        std::fs::create_dir_all(&note_dir).expect("note dir");
        std::fs::write(note_dir.join("front.webp"), b"x").expect("image");

        delete_collection(
            &mut conn,
            &dir.path().join("images").join("notes"),
            collection.id,
        )
        .expect("delete");
        assert!(!note_dir.exists());
    }

    #[test]
    fn open_pool_creates_the_image_directories() {
        let dir = tempfile::tempdir().expect("tempdir");
        let db_path = dir.path().join("nested").join("banknotes.db");
        let pool = open_pool(&db_path).expect("pool");
        drop(pool);
        assert!(db_path.exists());
        assert!(dir.path().join("nested").join("images").is_dir());
        assert!(dir
            .path()
            .join("nested")
            .join("images")
            .join("notes")
            .is_dir());
    }
}
