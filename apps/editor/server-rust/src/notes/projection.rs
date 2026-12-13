//! Field projection: the `fields` query that trims a note list to the columns
//! a screen actually paints.

use rusqlite::{params, Connection};
use serde_json::{json, Value};

use crate::{
    db::{classify, DbError},
    images,
};

use super::model::{parse_json_text, tag_map};

// ---------------------------------------------------------------------------
// Field projection
// ---------------------------------------------------------------------------

/// The fields `GET .../notes?fields=` accepts. Every one is a `NOTE_FIELDS`
/// column except `tags`, which comes from the tag join. A projected list omits
/// the unrequested columns from the SELECT itself, so a screen that paints
/// nine cells never reads (or transfers) the scraped payload or the full image
/// arrays unless it asks for them.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum ProjectedField {
    Id,
    CollectionId,
    DisplayOrder,
    Denomination,
    IssueDate,
    CatalogNumber,
    GradingCompany,
    Grade,
    Watermark,
    Serial,
    Url,
    Notes,
    Owned,
    ScrapedData,
    Images,
    CreatedAt,
    UpdatedAt,
    Tags,
}

impl ProjectedField {
    const FIELDS: [(&'static str, Self); 18] = [
        ("id", Self::Id),
        ("collection_id", Self::CollectionId),
        ("display_order", Self::DisplayOrder),
        ("denomination", Self::Denomination),
        ("issue_date", Self::IssueDate),
        ("catalog_number", Self::CatalogNumber),
        ("grading_company", Self::GradingCompany),
        ("grade", Self::Grade),
        ("watermark", Self::Watermark),
        ("serial", Self::Serial),
        ("url", Self::Url),
        ("notes", Self::Notes),
        ("owned", Self::Owned),
        ("scraped_data", Self::ScrapedData),
        ("images", Self::Images),
        ("created_at", Self::CreatedAt),
        ("updated_at", Self::UpdatedAt),
        ("tags", Self::Tags),
    ];

    fn parse(name: &str) -> Option<Self> {
        Self::FIELDS
            .iter()
            .find(|(field_name, _)| *field_name == name)
            .map(|(_, field)| *field)
    }

    /// The JSON key, which is also the column name for every field but `tags`.
    fn name(self) -> &'static str {
        Self::FIELDS
            .iter()
            .find_map(|&(field_name, field)| (field == self).then_some(field_name))
            .expect("every ProjectedField has a FIELDS entry")
    }

    fn column(self) -> Option<&'static str> {
        match self {
            Self::Tags => None,
            _ => Some(self.name()),
        }
    }
}

/// One parsed `fields` value: the output fields in request order, the SELECT
/// columns they need, and each field's column index.
pub(super) struct Projection {
    fields: Vec<ProjectedField>,
    columns: Vec<&'static str>,
    indexes: Vec<usize>,
}

impl Projection {
    pub(super) fn parse(raw: &str) -> Result<Self, String> {
        let mut fields: Vec<ProjectedField> = Vec::new();
        for name in raw.split(',') {
            let name = name.trim();
            if name.is_empty() {
                continue;
            }
            let field = ProjectedField::parse(name)
                .ok_or_else(|| format!("Unknown note field: {name}."))?;
            if !fields.contains(&field) {
                fields.push(field);
            }
        }
        if fields.is_empty() {
            return Err("The fields query names no note fields.".to_owned());
        }
        // `id` is always selected: it is the row identity the tag join answers
        // by, whether or not the caller asked to see it.
        let mut columns = vec!["id"];
        for field in &fields {
            if let Some(column) = field.column() {
                if !columns.contains(&column) {
                    columns.push(column);
                }
            }
        }
        let indexes = fields
            .iter()
            .map(|field| {
                // `tags` has no column: its slot is never read (the tags arm
                // of `projected_note` continues before it gets there).
                field
                    .column()
                    .and_then(|column| columns.iter().position(|entry| *entry == column))
                    .unwrap_or(0)
            })
            .collect();
        Ok(Self {
            fields,
            columns,
            indexes,
        })
    }
}

/// One projected row: the requested keys in request order. `scraped_data` and
/// `images` keep their parsed/normalized shapes so a projection changes only
/// which fields travel, never how one of them looks.
fn projected_note(
    row: &rusqlite::Row<'_>,
    projection: &Projection,
) -> rusqlite::Result<(i64, Value)> {
    let id: i64 = row.get(0)?;
    let mut map = serde_json::Map::new();
    for (field, index) in projection.fields.iter().zip(&projection.indexes) {
        let value = match field {
            ProjectedField::Id => json!(id),
            ProjectedField::CollectionId => json!(row.get::<_, i64>(*index)?),
            ProjectedField::DisplayOrder => json!(row.get::<_, Option<i64>>(*index)?),
            ProjectedField::Owned => json!(row.get::<_, i64>(*index)? != 0),
            ProjectedField::ScrapedData => {
                let parsed = parse_json_text(row.get(*index)?);
                if parsed.is_null() {
                    Value::Null
                } else {
                    parsed
                }
            }
            ProjectedField::Images => {
                json!(images::normalize_images(&parse_json_text(row.get(*index)?)))
            }
            ProjectedField::Tags => continue,
            ProjectedField::Denomination
            | ProjectedField::IssueDate
            | ProjectedField::CatalogNumber
            | ProjectedField::GradingCompany
            | ProjectedField::Grade
            | ProjectedField::Watermark
            | ProjectedField::Serial
            | ProjectedField::Url
            | ProjectedField::Notes
            | ProjectedField::CreatedAt
            | ProjectedField::UpdatedAt => json!(row.get::<_, Option<String>>(*index)?),
        };
        map.insert(field.name().to_owned(), value);
    }
    Ok((id, Value::Object(map)))
}

pub(super) fn list_notes_projected(
    conn: &Connection,
    collection_id: i64,
    projection: &Projection,
) -> Result<Vec<Value>, DbError> {
    let sql = format!(
        "SELECT {} FROM banknotes
         WHERE collection_id = ?1
         ORDER BY display_order ASC, id ASC",
        projection.columns.join(", ")
    );
    let mut stmt = conn.prepare(&sql).map_err(classify)?;
    let rows = stmt
        .query_map(params![collection_id], |row| {
            projected_note(row, projection)
        })
        .map_err(classify)?
        .collect::<Result<Vec<_>, _>>()
        .map_err(classify)?;
    if !projection.fields.contains(&ProjectedField::Tags) {
        return Ok(rows.into_iter().map(|(_, value)| value).collect());
    }
    let tags = tag_map(conn, Some(collection_id))?;
    Ok(rows
        .into_iter()
        .map(|(id, mut value)| {
            if let Value::Object(map) = &mut value {
                map.insert(
                    "tags".to_owned(),
                    json!(tags.get(&id).cloned().unwrap_or_default()),
                );
            }
            value
        })
        .collect())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn projected_fields_round_trip_through_their_names() {
        for (_, field) in ProjectedField::FIELDS {
            assert_eq!(ProjectedField::parse(field.name()), Some(field));
        }
        assert_eq!(ProjectedField::parse("not_a_field"), None);
    }
}

#[cfg(test)]
mod coverage_tests {
    use super::*;

    #[test]
    fn parse_skips_duplicates_and_projects_scalar_columns() {
        let projection =
            Projection::parse("id,collection_id,display_order,collection_id").expect("parses");
        assert_eq!(projection.fields.len(), 3);

        let conn = rusqlite::Connection::open_in_memory().expect("memory");
        conn.execute_batch(
            "CREATE TABLE banknotes (
               id INTEGER PRIMARY KEY,
               collection_id INTEGER NOT NULL,
               display_order INTEGER
             );
             INSERT INTO banknotes (id, collection_id, display_order) VALUES (5, 7, NULL);",
        )
        .expect("schema");

        let rows = list_notes_projected(&conn, 7, &projection).expect("projected");
        assert_eq!(
            rows,
            vec![serde_json::json!({
                "id": 5,
                "collection_id": 7,
                "display_order": null,
            })]
        );
    }
}
