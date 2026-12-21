use super::*;

#[test]
fn assert_available_reports_the_label_while_busy() {
    let mut state = OperationState::default();
    assert!(state.assert_available("Exporting").is_ok());
    state.begin("exporting_archive", None).expect("begin");
    let conflict = state.assert_available("Exporting").expect_err("busy");
    assert_eq!(conflict.current_operation, "exporting_archive");
}

#[tokio::test]
async fn a_poisoned_operation_mutex_refuses_the_exclusive_helper() {
    let ops = Arc::new(Mutex::new(OperationState::default()));
    let poisoned = Arc::clone(&ops);
    let _ = std::thread::spawn(move || {
        let _guard = poisoned.lock().expect("lock");
        panic!("poison the mutex");
    })
    .join();
    let error = with_exclusive_operation(&ops, "clearing_data", None, async {})
        .await
        .expect_err("poisoned");
    assert_eq!(error.current_operation, "unknown");
}
