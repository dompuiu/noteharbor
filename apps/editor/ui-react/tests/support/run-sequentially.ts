const runSequentially = async function runSequentially<T>(
  items: readonly T[],
  action: (item: T) => Promise<void>,
  index = 0,
): Promise<void> {
  if (index >= items.length) {
    return;
  }
  await action(items[index]);
  await runSequentially(items, action, index + 1);
};

export default runSequentially;
