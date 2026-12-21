use super::*;

#[test]
fn name_normalization_collapses_whitespace() {
    assert_eq!(normalize_name("  Themes   and  more "), "Themes and more");
    assert_eq!(normalize_name("   "), "");
}

#[test]
fn full_permutation_rejects_partial_and_foreign() {
    assert!(assert_full_permutation(&[1, 2], &[1, 2], "x").is_ok());
    assert!(assert_full_permutation(&[1, 2], &[1], "x").is_err());
    assert!(assert_full_permutation(&[1, 2], &[1, 1], "x").is_err());
    assert!(assert_full_permutation(&[1, 2], &[1, 3], "x").is_err());
    assert!(assert_full_permutation(&[1, 2], &[], "x").is_err());
}
