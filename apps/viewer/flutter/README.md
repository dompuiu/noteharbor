# Note Harbor Viewer

Read-only Flutter app that imports editor archives and presents their
collections without the Node server. Screen names and terms follow
[CONTEXT.md](../../../CONTEXT.md) and
[Editor and Viewer screens](../../../docs/editor-screens.md#viewer-screens).

## Screens

- Import screen: choose or drop a `.zip` archive exported from the editor,
  confirm the archive's collections before importing, show the imported
  archive's folder on desktop, and delete a collection or the archive from the
  device. Importing replaces installed collections with the same name and
  leaves the others in place.
- Table screen: table with a collection switcher, filters, sorting, and the
  read-only All notes scope. All notes opens sorted by Date and adds the
  Collection column shown only in this scope. Each collection and All notes
  remembers its last sort column across restarts.
- Note slideshow: full-screen presentation over the current view, with the
  Image popover and its zoom controls.

## Archive format

The viewer starts empty. Import a `.zip` archive exported from the editor. The
archive must contain:

- `banknotes.db`
- `images/`

## Platforms and window geometry

The viewer targets iOS, macOS, and Windows.

On desktop, the viewer remembers the window's position and size and restores
them on the next launch. First launch opens an iPhone-sized portrait window
(`393x852`) at `(10, 10)`, and the window cannot be shrunk below `320x480`.

The state is a small JSON file under the shared application-support folder:

```text
<application support>/noteharbor_viewer/window_state.json
```

On Windows that resolves to:

```text
%APPDATA%\com.noteHarbor.viewerFlutter\Note Harbor Viewer\noteharbor_viewer\window_state.json
```

There is no in-app reset control. If a window opens somewhere unhelpful,
delete `window_state.json` and the next launch falls back to the defaults.
Saved geometry that points at a disconnected monitor is repaired on load.

On Windows, closing while maximized reopens the window maximized and
un-maximizing returns to the remembered size. On macOS the maximized or
fullscreen state is not remembered; the last normal position and size always
win.

## Development

See the root [README](../../../README.md) for prerequisites and workspace
scripts. From `apps/viewer/flutter`:

```bash
flutter pub get
flutter run
flutter analyze
flutter test
```
