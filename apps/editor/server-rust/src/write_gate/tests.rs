use super::*;

#[test]
fn fnv1a64_matches_known_vectors() {
    assert_eq!(fnv1a64(b""), 0xcbf2_9ce4_8422_2325);
    assert_eq!(fnv1a64(b"a"), 0xaf63_dc4c_8601_ec8c);
}

#[tokio::test(start_paused = true)]
async fn second_instance_times_out_while_first_holds_the_gate() {
    let dir = tempfile::tempdir().unwrap();
    let first = WriteGate::new(dir.path());
    let second = WriteGate::new(dir.path());
    assert_eq!(first.lock_path(), second.lock_path());

    let held = first.acquire(Duration::from_millis(50)).await.unwrap();
    let error = second.acquire(Duration::from_millis(50)).await.unwrap_err();
    assert!(matches!(error, WriteGateError::Busy), "{error:?}");

    drop(held);
    second
        .acquire(Duration::from_millis(250))
        .await
        .expect("gate is free after the guard drops");
}

#[tokio::test(start_paused = true)]
async fn same_instance_writes_queue_instead_of_failing() {
    let dir = tempfile::tempdir().unwrap();
    let gate = WriteGate::new(dir.path());
    let held = gate.acquire(Duration::from_millis(50)).await.unwrap();
    let (started_tx, started_rx) = tokio::sync::oneshot::channel();
    let waiter = {
        let gate = gate.clone();
        tokio::spawn(async move {
            let _ = started_tx.send(());
            gate.acquire(Duration::from_millis(500)).await
        })
    };
    // The send runs immediately before `acquire`, so on the current-thread
    // test runtime the waiter is queued on the mutex when this resumes.
    started_rx.await.expect("waiter started");
    drop(held);
    waiter
        .await
        .unwrap()
        .expect("queued write proceeds once the first finishes");
}
