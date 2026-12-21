use super::*;

#[tokio::test(start_paused = true)]
async fn a_same_process_waiter_times_out_on_the_local_mutex() {
    let dir = tempfile::tempdir().unwrap();
    let gate = WriteGate::new(dir.path());
    let held = gate.acquire(Duration::from_millis(50)).await.unwrap();
    let error = gate.acquire(Duration::from_millis(10)).await.unwrap_err();
    assert!(matches!(error, WriteGateError::Busy), "{error:?}");
    drop(held);
}

#[test]
fn io_errors_display_with_their_message() {
    let error = WriteGateError::Io(std::io::Error::other("disk"));
    assert!(error.to_string().contains("disk"));
}
