// Run asynchronous actions one at a time so polling and keystrokes stay ordered.

/**
@template T
@param {readonly T[]} items
@param {(item: T) => Promise<void>} action
@param {number} [index]
@returns {Promise<void>}
*/
const runSequentially = async function runSequentially(
  items,
  action,
  index = 0,
) {
  if (index >= items.length) {
    return;
  }
  await action(items[index]);
  await runSequentially(items, action, index + 1);
};

export default runSequentially;
