use super::*;

#[test]
fn begin_and_end_cycle_through_busy() {
    let mut state = OperationState::default();
    assert_eq!(
        state.status(),
        json!({
            "currentOperation": "idle",
            "isBusy": false,
            "startedAt": null,
            "details": null,
        })
    );
    state.begin("exporting_archive", None).expect("begin");
    assert_eq!(state.status()["isBusy"], json!(true));
    assert!(state.status()["startedAt"].is_string());
    let conflict = state
        .begin("importing_archive", None)
        .expect_err("second begin conflicts");
    assert_eq!(conflict.current_operation, "exporting_archive");
    assert_eq!(
        conflict.message,
        "This action is unavailable while exporting archive is in progress."
    );
    // Mismatched end keeps the operation; matching end clears it.
    state.end("importing_archive");
    assert_eq!(
        state.status()["currentOperation"],
        json!("exporting_archive")
    );
    state.end("exporting_archive");
    assert_eq!(state.status()["currentOperation"], json!("idle"));
}

#[tokio::test]
async fn exclusive_helper_releases_after_task() {
    let ops = Arc::new(Mutex::new(OperationState::default()));
    let ran = with_exclusive_operation(&ops, "clearing_data", None, async { 7 }).await;
    assert_eq!(ran, Ok(7));
    assert_eq!(
        ops.lock().expect("lock").status()["currentOperation"],
        json!("idle")
    );
}

#[tokio::test]
async fn exclusive_helper_conflicts_while_busy() {
    let ops = Arc::new(Mutex::new(OperationState::default()));
    ops.lock()
        .expect("lock")
        .begin("exporting_archive", None)
        .expect("begin");
    let conflict = with_exclusive_operation(&ops, "importing_archive", None, async {}).await;
    assert!(conflict.is_err());
    let conflict = conflict.expect_err("conflict");
    assert_eq!(conflict.status_code(), axum::http::StatusCode::CONFLICT);
    assert_eq!(
        conflict.body(),
        json!({
            "error": "This action is unavailable while exporting archive is in progress.",
            "currentOperation": "exporting_archive",
        })
    );
}
