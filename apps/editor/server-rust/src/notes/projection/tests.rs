use super::*;

#[test]
fn projected_fields_round_trip_through_their_names() {
    for (_, field) in ProjectedField::FIELDS {
        assert_eq!(ProjectedField::parse(field.name()), Some(field));
    }
    assert_eq!(ProjectedField::parse("not_a_field"), None);
}
