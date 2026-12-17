# Defer desktop_drop 0.9 until file_picker supports cross_file 0.4

The Flutter Viewer's archive drop zone uses `desktop_drop`. Version 0.9.2 adds
iOS drop targets, typed drop items, async `onDrop`, and Windows and Linux fixes,
but conflicts with `file_picker` 13.x: `desktop_drop >=0.9.0` requires
`cross_file ^0.4.0`, while stable `file_picker` 12.x through 13.6.3 requires
`cross_file ^0.3.5+4`, so `flutter pub get` fails with a version-solving error.
Overriding `cross_file` to 0.4.0 does not compile `file_picker` 13, because
`cross_file` 0.4.0 removes `XFile(path)`, `XFile.fromData`, `path` and
`mimeType` and makes `name` asynchronous; every `file_picker` platform package
still uses that API.

This is tracked upstream as `file_picker` issue #2364. The migration is open as
PR #2300 against `file_picker` 14.0.0, but is held until packages that share
`cross_file` (`file_selector`, `image_picker`) publish 0.4 releases. Until then
the Viewer keeps `desktop_drop: ^0.8.0` in `pubspec.yaml`, which resolves and
locks 0.8.4, the last release on `cross_file` 0.3.

## Considered Options

- **Force `cross_file` 0.4.0 with `dependency_overrides`.** Rejected:
  `file_picker` 13 does not compile against the new `XFile` API.
- **Fork or vendor `file_picker` from PR #2300.** Rejected: a large
  per-platform fork to maintain for a drop zone that works today; revisit only
  if the 0.9 Windows fix becomes urgent.
- **Downgrade `file_picker` to 7.0.2.** Rejected: pub suggests it because that
  release predates the `cross_file` dependency, but it drops over two years of
  fixes and does not match the current `pickFiles` API.
- **Keep 0.8.4 and migrate later.** Chosen: no Viewer feature needs 0.9 today
  and 0.8.4 works with the current Flutter 3.50 toolchain.

## Consequences

- Revisit when `file_picker` 14.0.0 or later is published on `cross_file` 0.4.
- Bump `desktop_drop` to `^0.9.2` and `file_picker` to `^14`.
- Raise the Viewer environment floor to `sdk: ^3.13.5` and
  `flutter: ">=3.47.7"`, as `desktop_drop` 0.9 requires.
- Migrate the drop zone to `DropTarget` with `enabled`,
  `acceptedKinds: {DropItemKind.file}`, `onEnter`, `onLeave`, and `onDrop`.
- Content handling moves to `DropFileItem`: `localPath` replaces `path` and is
  nullable, and `appleBookmark` replaces `extraAppleBookmark`. Reads must finish
  inside `onDrop` because provider access and temporary files end with the
  callback. The current staging copies from a local path; once upgraded it must
  read through `DropFileItem.file` and copy to app storage inside `onDrop`, or
  provider-backed drops (Windows virtual files, iOS) cannot be staged.
- Move the drop-zone tests to the new API: invoke `onDrop(DropDetails)` instead
  of `onDragDone`; construct `DropDetails` with `operation: DropOperation.copy`
  and `DragDetails` for hover callbacks; replace `DropItemFile` with
  `DropFileItem.fromPath`; build `DropDirectoryItem` with an `XDirectory` such
  as `FileSystemXDirectory(path)` and a `name`.
- `desktop_drop` 0.9 adds an iOS target. Decide whether iOS should accept drops
  (there is a copy-only target on iOS 13+) and update the zone hint,
  `acceptsDrop`, and tests if so.
- Smoke-test after migrating: the Flutter checks and the Windows and macOS
  desktop builds, since the plugin's native code changes too.
