// Evaluate one of two lazy branches without a ternary expression.
const chooseLazy = function chooseLazy<T>(
  condition: unknown,
  whenTrue: () => T,
  whenFalse: () => T,
): T {
  if (condition) {
    return whenTrue();
  }
  return whenFalse();
};

export default chooseLazy;
