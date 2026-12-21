use super::*;

#[test]
fn database_unavailable_codes_map_to_the_app_error() {
    assert!(matches!(
        AppError::db_unavailable_if("SQLITE_BUSY"),
        Some(AppError::DatabaseUnavailable)
    ));
    assert!(AppError::db_unavailable_if("SOMETHING_ELSE").is_none());
}
