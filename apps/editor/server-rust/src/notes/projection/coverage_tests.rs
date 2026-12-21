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
