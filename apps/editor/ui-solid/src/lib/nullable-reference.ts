class NullableReference<Value> implements LockedReferenceObject<Value | null> {
  declare public current: Value | null;
}

export default NullableReference;
