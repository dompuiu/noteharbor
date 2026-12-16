import 'package:flutter/foundation.dart';
import 'package:flutter/gestures.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:note_harbor_viewer/app/viewer_palette.dart';
import 'package:note_harbor_viewer/data/dataset_controller.dart';
import 'package:note_harbor_viewer/data/last_collection_store.dart';
import 'package:note_harbor_viewer/data/viewer_repository.dart';
import 'package:note_harbor_viewer/features/import/import_dataset_screen.dart';
import 'package:note_harbor_viewer/features/table/notes_table_screen.dart';
import 'package:note_harbor_viewer/models/viewer_dataset.dart';

void main() {
  // debugDefaultTargetPlatformOverride must be reset synchronously at the
  // end of the test body: _verifyInvariants runs before addTearDown.
  void keyboardTestWidgets(
    String description,
    Future<void> Function(WidgetTester tester) body, {
    TargetPlatform platform = TargetPlatform.windows,
  }) {
    testWidgets(description, (tester) async {
      debugDefaultTargetPlatformOverride = platform;
      try {
        await body(tester);
      } finally {
        debugDefaultTargetPlatformOverride = null;
      }
    });
  }

  Future<void> pumpKeyboardTable(WidgetTester tester) async {
    final controller = DatasetController(repository: _KeyboardNavRepository());
    await controller.load();

    await tester.pumpWidget(
      MaterialApp(home: NotesTableScreen(controller: controller)),
    );
    await tester.pumpAndSettle();
  }

  Future<void> pumpKeyboardTableWithImports(WidgetTester tester) async {
    final controller = DatasetController(
      repository: _KeyboardNavRepository(manageImports: true),
    );
    await controller.load();

    await tester.pumpWidget(
      MaterialApp(home: NotesTableScreen(controller: controller)),
    );
    await tester.pumpAndSettle();
  }

  /// Pumps the combined table: three notes across two collections, ordered by
  /// collection (Alpha's two, then Zulu's one) rather than by display order
  /// across the archive.
  Future<DatasetController> pumpAllNotesTable(WidgetTester tester) async {
    final controller = DatasetController(
      repository: _AllNotesKeyboardRepository(),
      selectionStore: _MemoryLastCollectionStore(),
    );
    await controller.load();

    await tester.pumpWidget(
      MaterialApp(home: NotesTableScreen(controller: controller)),
    );
    await tester.pumpAndSettle();

    await controller.showAllNotes();
    await tester.pumpAndSettle();
    return controller;
  }

  Finder tableRow(int id) => find.byKey(ValueKey('tableRow-$id'));

  // The keyboard selection ring is a paint-only overlay on the scrolling pane
  // (the pinned pane draws the matching left half). Its right-only radius is
  // unique among the accent-bordered boxes on the screen.
  Finder selectedRing() => find.byWidgetPredicate((widget) {
    if (widget is! DecoratedBox) return false;
    final decoration = widget.decoration;
    if (decoration is! BoxDecoration) return false;
    final border = decoration.border;
    if (border is! Border) return false;
    if (border.top.color != ViewerPalette.accent) return false;
    return decoration.borderRadius ==
        const BorderRadius.horizontal(
          right: Radius.circular(ViewerPalette.radiusMd),
        );
  });

  Finder selectedRow(int id) =>
      find.descendant(of: tableRow(id), matching: selectedRing());

  // The table's horizontal scroller is the only SingleChildScrollView on the
  // screen (the rows use a ListView).
  ScrollController columnsController(WidgetTester tester) => tester
      .widget<SingleChildScrollView>(find.byType(SingleChildScrollView))
      .controller!;

  // A focused header is only "reached" if it is actually on-screen: its
  // rect must sit inside its visible pane. ID is pinned outside the horizontal
  // scroller, so it is checked against the pinned pane; the rest scroll.
  void expectHeaderVisible(WidgetTester tester, String label) {
    final headerRect = tester.getRect(find.text(label));
    final paneRect = label == '#'
        ? tester.getRect(find.byKey(const ValueKey('pinnedTableHeader')))
        : tester.getRect(find.byType(SingleChildScrollView));
    expect(headerRect.left, greaterThanOrEqualTo(paneRect.left - 0.5));
    expect(headerRect.right, lessThanOrEqualTo(paneRect.right + 0.5));
  }

  Future<void> selectFilterScope(WidgetTester tester, String label) async {
    await tester.tap(find.byKey(const ValueKey('filterScope')));
    await tester.pumpAndSettle();
    await tester.tap(find.text(label).last);
    await tester.pumpAndSettle();
  }

  keyboardTestWidgets('arrow keys move keyboard selection between rows', (
    WidgetTester tester,
  ) async {
    await pumpKeyboardTable(tester);
    expect(selectedRing(), findsNothing);

    await tester.sendKeyEvent(LogicalKeyboardKey.arrowDown);
    await tester.pump();
    expect(selectedRing(), findsOneWidget);
    expect(selectedRow(1), findsOneWidget);

    await tester.sendKeyEvent(LogicalKeyboardKey.arrowDown);
    await tester.pump();
    expect(selectedRing(), findsOneWidget);
    expect(selectedRow(2), findsOneWidget);

    await tester.sendKeyEvent(LogicalKeyboardKey.keyK);
    await tester.pump();
    expect(selectedRow(1), findsOneWidget);
  });

  keyboardTestWidgets('home and end jump to first and last rows', (
    WidgetTester tester,
  ) async {
    await pumpKeyboardTable(tester);

    await tester.sendKeyEvent(LogicalKeyboardKey.end);
    await tester.pump();
    expect(selectedRow(5), findsOneWidget);

    await tester.sendKeyEvent(LogicalKeyboardKey.home);
    await tester.pump();
    expect(selectedRow(1), findsOneWidget);
  });

  keyboardTestWidgets('page down and page up jump across rows', (
    WidgetTester tester,
  ) async {
    await pumpKeyboardTable(tester);

    await tester.sendKeyEvent(LogicalKeyboardKey.arrowDown);
    await tester.pump();
    expect(selectedRow(1), findsOneWidget);

    await tester.sendKeyEvent(LogicalKeyboardKey.pageDown);
    await tester.pumpAndSettle();
    expect(selectedRow(5), findsOneWidget);

    await tester.sendKeyEvent(LogicalKeyboardKey.pageUp);
    await tester.pumpAndSettle();
    expect(selectedRow(1), findsOneWidget);
  });

  keyboardTestWidgets('enter opens the slideshow at the selected row', (
    WidgetTester tester,
  ) async {
    await pumpKeyboardTable(tester);

    await tester.sendKeyEvent(LogicalKeyboardKey.arrowDown);
    await tester.sendKeyEvent(LogicalKeyboardKey.arrowDown);
    await tester.pump();
    expect(selectedRow(2), findsOneWidget);

    await tester.sendKeyEvent(LogicalKeyboardKey.enter);
    await tester.pumpAndSettle();
    expect(find.text('Back'), findsOneWidget);
    expect(find.text('Note 2 of 5'), findsOneWidget);

    await tester.tap(find.text('Back'));
    await tester.pumpAndSettle();
    expect(selectedRow(2), findsOneWidget);
  });

  keyboardTestWidgets('tap opens the note and returns with the row selected', (
    WidgetTester tester,
  ) async {
    await pumpKeyboardTable(tester);
    expect(selectedRing(), findsNothing);

    await tester.tap(find.text('Cello Note'));
    await tester.pumpAndSettle();
    expect(find.text('Back'), findsOneWidget);
    expect(find.text('Note 3 of 5'), findsOneWidget);

    // A mouse-opened note returns with the row selected, matching the Editor.
    await tester.tap(find.text('Back'));
    await tester.pumpAndSettle();
    expect(selectedRow(3), findsOneWidget);
  });

  keyboardTestWidgets('clicking a row returns with the clicked row selected', (
    WidgetTester tester,
  ) async {
    await pumpKeyboardTable(tester);

    await tester.sendKeyEvent(LogicalKeyboardKey.arrowDown);
    await tester.pump();
    expect(selectedRow(1), findsOneWidget);

    await tester.tap(find.text('Cello Note'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Back'));
    await tester.pumpAndSettle();

    expect(selectedRow(3), findsOneWidget);
  });

  keyboardTestWidgets('escape clears the keyboard selection', (
    WidgetTester tester,
  ) async {
    await pumpKeyboardTable(tester);

    await tester.sendKeyEvent(LogicalKeyboardKey.arrowDown);
    await tester.pump();
    expect(selectedRing(), findsOneWidget);

    await tester.sendKeyEvent(LogicalKeyboardKey.escape);
    await tester.pump();
    expect(selectedRing(), findsNothing);
  });

  keyboardTestWidgets('up arrow with no selection selects the first row', (
    WidgetTester tester,
  ) async {
    await pumpKeyboardTable(tester);
    expect(selectedRing(), findsNothing);

    // Up with nothing selected starts at the first row (matching the Editor),
    // not the last row.
    await tester.sendKeyEvent(LogicalKeyboardKey.arrowUp);
    await tester.pump();
    expect(selectedRow(1), findsOneWidget);

    // A second Up hands off from the first row to the filter.
    await tester.sendKeyEvent(LogicalKeyboardKey.arrowUp);
    await tester.pump();
    expect(selectedRing(), findsNothing);
    expect(
      tester.widget<TextField>(find.byType(TextField)).focusNode?.hasFocus,
      isTrue,
    );
  });

  keyboardTestWidgets('up arrow from the first row focuses the filter', (
    WidgetTester tester,
  ) async {
    await pumpKeyboardTable(tester);

    await tester.sendKeyEvent(LogicalKeyboardKey.arrowDown);
    await tester.pump();
    expect(selectedRow(1), findsOneWidget);

    await tester.sendKeyEvent(LogicalKeyboardKey.arrowUp);
    await tester.pump();
    expect(selectedRing(), findsNothing);
    expect(
      tester.widget<TextField>(find.byType(TextField)).focusNode?.hasFocus,
      isTrue,
    );
  });

  keyboardTestWidgets('home still lands on the first row', (
    WidgetTester tester,
  ) async {
    await pumpKeyboardTable(tester);

    await tester.sendKeyEvent(LogicalKeyboardKey.end);
    await tester.pump();
    expect(selectedRow(5), findsOneWidget);

    await tester.sendKeyEvent(LogicalKeyboardKey.home);
    await tester.pump();
    expect(selectedRow(1), findsOneWidget);
    expect(
      tester.widget<TextField>(find.byType(TextField)).focusNode?.hasFocus,
      isFalse,
    );
  });

  keyboardTestWidgets('tapping the filter clears the row selection', (
    WidgetTester tester,
  ) async {
    await pumpKeyboardTable(tester);

    await tester.sendKeyEvent(LogicalKeyboardKey.arrowDown);
    await tester.pump();
    expect(selectedRow(1), findsOneWidget);

    await tester.tap(find.byType(TextField));
    await tester.pump();
    expect(selectedRing(), findsNothing);
    expect(
      tester.widget<TextField>(find.byType(TextField)).focusNode?.hasFocus,
      isTrue,
    );
  });

  keyboardTestWidgets('escape from the filter selects the first row', (
    WidgetTester tester,
  ) async {
    await pumpKeyboardTable(tester);
    expect(selectedRing(), findsNothing);

    await tester.sendKeyEvent(LogicalKeyboardKey.slash);
    await tester.pump();
    expect(
      tester.widget<TextField>(find.byType(TextField)).focusNode?.hasFocus,
      isTrue,
    );

    await tester.sendKeyEvent(LogicalKeyboardKey.escape);
    await tester.pump();
    expect(selectedRow(1), findsOneWidget);
    expect(FocusManager.instance.primaryFocus?.debugLabel, 'notesTable');
  });

  keyboardTestWidgets(
    'escape from the filter with no matches returns to table',
    (WidgetTester tester) async {
      await pumpKeyboardTable(tester);

      await tester.enterText(find.byType(TextField), 'zzz');
      await tester.pumpAndSettle();
      expect(find.text('No notes match this filter'), findsOneWidget);
      expect(find.text('0 of 5 · Sorted by ID ↑'), findsOneWidget);

      await tester.sendKeyEvent(LogicalKeyboardKey.escape);
      await tester.pump();
      expect(selectedRing(), findsNothing);
      expect(FocusManager.instance.primaryFocus?.debugLabel, 'notesTable');
    },
  );

  keyboardTestWidgets('escape on the table clears active filters', (
    WidgetTester tester,
  ) async {
    await pumpKeyboardTable(tester);

    await selectFilterScope(tester, 'All fields');
    await tester.enterText(find.byType(TextField), 'Cello');
    await tester.pumpAndSettle();
    expect(find.text('Alpha Note'), findsNothing);
    expect(find.text('Cello Note'), findsOneWidget);

    // Filter -> first row.
    await tester.sendKeyEvent(LogicalKeyboardKey.escape);
    await tester.pump();
    expect(selectedRow(3), findsOneWidget);

    // Focused row -> deselect.
    await tester.sendKeyEvent(LogicalKeyboardKey.escape);
    await tester.pump();
    expect(selectedRing(), findsNothing);

    // Deselected table -> clear the filters.
    await tester.sendKeyEvent(LogicalKeyboardKey.escape);
    await tester.pump();
    expect(
      tester.widget<TextField>(find.byType(TextField)).controller?.text,
      isEmpty,
    );
    expect(find.text('Alpha Note'), findsOneWidget);
    expect(find.text('Echo Note'), findsOneWidget);
  });

  keyboardTestWidgets('enter in the filter selects the first row', (
    WidgetTester tester,
  ) async {
    await pumpKeyboardTable(tester);

    await tester.sendKeyEvent(LogicalKeyboardKey.slash);
    await tester.pump();
    await tester.sendKeyEvent(LogicalKeyboardKey.enter);
    await tester.pump();
    expect(selectedRow(1), findsOneWidget);
  });

  keyboardTestWidgets('search keeps keys for typing instead of selection', (
    WidgetTester tester,
  ) async {
    await pumpKeyboardTable(tester);

    await tester.sendKeyEvent(LogicalKeyboardKey.arrowDown);
    await tester.pump();
    expect(selectedRing(), findsOneWidget);

    // Focusing the filter drops the row selection.
    await tester.sendKeyEvent(LogicalKeyboardKey.slash);
    await tester.pump();
    expect(selectedRing(), findsNothing);
    expect(
      tester.widget<TextField>(find.byType(TextField)).focusNode?.hasFocus,
      isTrue,
    );

    // j/k/space/home are table shortcuts when the table has focus. While
    // typing they must reach the field instead: selection stays empty, focus
    // stays in search, and no note opens. (Character insertion itself comes
    // from the OS/engine text path, which widget tests cannot simulate, so
    // this guards the focus scoping rather than the inserted text.)
    await tester.sendKeyEvent(LogicalKeyboardKey.keyJ);
    await tester.sendKeyEvent(LogicalKeyboardKey.keyK);
    await tester.sendKeyEvent(LogicalKeyboardKey.space);
    await tester.sendKeyEvent(LogicalKeyboardKey.home);
    await tester.pump();
    expect(selectedRing(), findsNothing);
    expect(
      tester.widget<TextField>(find.byType(TextField)).focusNode?.hasFocus,
      isTrue,
    );
    expect(find.text('Back'), findsNothing);
  });

  keyboardTestWidgets('clear button resets the filter', (
    WidgetTester tester,
  ) async {
    await pumpKeyboardTable(tester);

    await selectFilterScope(tester, 'All fields');
    await tester.enterText(find.byType(TextField), 'Cello');
    await tester.pumpAndSettle();
    expect(find.text('Alpha Note'), findsNothing);

    await tester.tap(find.byIcon(Icons.close_rounded));
    await tester.pumpAndSettle();
    expect(
      tester.widget<TextField>(find.byType(TextField)).controller?.text,
      isEmpty,
    );
    expect(find.text('Alpha Note'), findsOneWidget);
    expect(find.text('Echo Note'), findsOneWidget);
  });

  keyboardTestWidgets('filter changes reset the keyboard selection', (
    WidgetTester tester,
  ) async {
    await pumpKeyboardTable(tester);

    await tester.sendKeyEvent(LogicalKeyboardKey.arrowDown);
    await tester.pump();
    expect(selectedRing(), findsOneWidget);

    await selectFilterScope(tester, 'All fields');
    await tester.enterText(find.byType(TextField), 'Cello');
    await tester.pumpAndSettle();
    expect(selectedRing(), findsNothing);
    expect(find.text('Cello Note'), findsOneWidget);
    expect(find.text('Alpha Note'), findsNothing);
  });

  keyboardTestWidgets('left and right arrows scroll the columns', (
    WidgetTester tester,
  ) async {
    await pumpKeyboardTable(tester);
    final controller = columnsController(tester);
    expect(controller.position.maxScrollExtent, greaterThan(0));
    expect(controller.offset, 0);

    await tester.sendKeyEvent(LogicalKeyboardKey.arrowRight);
    await tester.pumpAndSettle();
    expect(controller.offset, greaterThan(0));

    final afterRight = controller.offset;
    await tester.sendKeyEvent(LogicalKeyboardKey.arrowLeft);
    await tester.pumpAndSettle();
    expect(controller.offset, lessThan(afterRight));
  });

  keyboardTestWidgets('ctrl plus left and right jump to the column edges', (
    WidgetTester tester,
  ) async {
    await pumpKeyboardTable(tester);
    final controller = columnsController(tester);
    final maxExtent = controller.position.maxScrollExtent;

    Future<void> ctrlArrow(LogicalKeyboardKey key) async {
      await tester.sendKeyDownEvent(LogicalKeyboardKey.controlLeft);
      await tester.sendKeyEvent(key);
      await tester.sendKeyUpEvent(LogicalKeyboardKey.controlLeft);
      await tester.pumpAndSettle();
    }

    await ctrlArrow(LogicalKeyboardKey.arrowRight);
    expect(controller.offset, maxExtent);

    await ctrlArrow(LogicalKeyboardKey.arrowLeft);
    expect(controller.offset, 0);
  });

  keyboardTestWidgets('shift plus left and right jump to the column edges', (
    WidgetTester tester,
  ) async {
    await pumpKeyboardTable(tester);
    final controller = columnsController(tester);
    final maxExtent = controller.position.maxScrollExtent;

    Future<void> shiftArrow(LogicalKeyboardKey key) async {
      await tester.sendKeyDownEvent(LogicalKeyboardKey.shiftLeft);
      await tester.sendKeyEvent(key);
      await tester.sendKeyUpEvent(LogicalKeyboardKey.shiftLeft);
      await tester.pumpAndSettle();
    }

    await shiftArrow(LogicalKeyboardKey.arrowRight);
    expect(controller.offset, maxExtent);

    await shiftArrow(LogicalKeyboardKey.arrowLeft);
    expect(controller.offset, 0);
  });

  keyboardTestWidgets('cmd plus left and right jump to the column edges', (
    WidgetTester tester,
  ) async {
    await pumpKeyboardTable(tester);
    final controller = columnsController(tester);
    final maxExtent = controller.position.maxScrollExtent;

    Future<void> cmdArrow(LogicalKeyboardKey key) async {
      await tester.sendKeyDownEvent(LogicalKeyboardKey.metaLeft);
      await tester.sendKeyEvent(key);
      await tester.sendKeyUpEvent(LogicalKeyboardKey.metaLeft);
      await tester.pumpAndSettle();
    }

    await cmdArrow(LogicalKeyboardKey.arrowRight);
    expect(controller.offset, maxExtent);

    await cmdArrow(LogicalKeyboardKey.arrowLeft);
    expect(controller.offset, 0);
  }, platform: TargetPlatform.macOS);

  keyboardTestWidgets('h and l pan the columns one step', (
    WidgetTester tester,
  ) async {
    await pumpKeyboardTable(tester);
    final controller = columnsController(tester);
    expect(controller.offset, 0);

    await tester.sendKeyEvent(LogicalKeyboardKey.keyL);
    await tester.pumpAndSettle();
    expect(controller.offset, greaterThan(0));

    final afterL = controller.offset;
    await tester.sendKeyEvent(LogicalKeyboardKey.keyH);
    await tester.pumpAndSettle();
    expect(controller.offset, lessThan(afterL));
  });

  keyboardTestWidgets('shift plus h and l jump to the column edges', (
    WidgetTester tester,
  ) async {
    await pumpKeyboardTable(tester);
    final controller = columnsController(tester);
    final maxExtent = controller.position.maxScrollExtent;

    Future<void> shiftKey(LogicalKeyboardKey key) async {
      await tester.sendKeyDownEvent(LogicalKeyboardKey.shiftLeft);
      await tester.sendKeyEvent(key);
      await tester.sendKeyUpEvent(LogicalKeyboardKey.shiftLeft);
      await tester.pumpAndSettle();
    }

    await shiftKey(LogicalKeyboardKey.keyL);
    expect(controller.offset, maxExtent);

    await shiftKey(LogicalKeyboardKey.keyH);
    expect(controller.offset, 0);
  });

  keyboardTestWidgets('column pan clamps at the ends', (
    WidgetTester tester,
  ) async {
    await pumpKeyboardTable(tester);
    final controller = columnsController(tester);
    final maxExtent = controller.position.maxScrollExtent;
    expect(maxExtent, greaterThan(0));

    // Each pan is an animation, so settle between presses: dispatching them
    // back to back would interrupt every animation before it moves.
    Future<void> press(LogicalKeyboardKey key, int times) async {
      for (var step = 0; step < times; step++) {
        await tester.sendKeyEvent(key);
        await tester.pumpAndSettle();
      }
    }

    await press(LogicalKeyboardKey.arrowLeft, 6);
    expect(controller.offset, 0);

    await press(LogicalKeyboardKey.arrowRight, 12);
    expect(controller.offset, maxExtent);
  });

  keyboardTestWidgets('column keys are a no-op when the columns fit', (
    WidgetTester tester,
  ) async {
    tester.view.physicalSize = const Size(4000, 800);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);

    await pumpKeyboardTable(tester);
    final controller = columnsController(tester);
    expect(controller.position.maxScrollExtent, 0);

    await tester.sendKeyEvent(LogicalKeyboardKey.arrowRight);
    await tester.sendKeyEvent(LogicalKeyboardKey.keyL);
    await tester.pumpAndSettle();
    expect(controller.offset, 0);
    expect(selectedRing(), findsNothing);
  });

  keyboardTestWidgets('ID and Front stay pinned while the columns pan', (
    WidgetTester tester,
  ) async {
    await pumpKeyboardTable(tester);
    final columns = columnsController(tester);
    final pinnedPane = find.byKey(const ValueKey('tablePinnedColumns'));
    final pins = [find.text('#'), find.text('FRONT')];

    void expectInsidePinned(Finder finder) {
      final paneRect = tester.getRect(pinnedPane);
      final rect = tester.getRect(finder);
      expect(rect.left, greaterThanOrEqualTo(paneRect.left - 0.5));
      expect(rect.right, lessThanOrEqualTo(paneRect.right + 0.5));
    }

    for (final pin in pins) {
      expectInsidePinned(pin);
    }
    final pinnedRect = tester.getRect(pinnedPane);
    expect(
      find.descendant(
        of: pinnedPane,
        matching: find.byIcon(Icons.image_outlined),
      ),
      findsWidgets,
    );

    // Pan to the far end with the keyboard.
    await tester.sendKeyDownEvent(LogicalKeyboardKey.shiftLeft);
    await tester.sendKeyEvent(LogicalKeyboardKey.arrowRight);
    await tester.sendKeyUpEvent(LogicalKeyboardKey.shiftLeft);
    await tester.pumpAndSettle();
    expect(columns.offset, columns.position.maxScrollExtent);

    // The identity columns have not moved, and the thumbnails are still here.
    expect(tester.getRect(pinnedPane), pinnedRect);
    for (final pin in pins) {
      expectInsidePinned(pin);
    }
    expect(
      find.descendant(
        of: pinnedPane,
        matching: find.byIcon(Icons.image_outlined),
      ),
      findsWidgets,
    );

    // The vertical scrollbar lives outside the horizontal child, so panning
    // cannot carry it off-screen.
    expect(
      find.descendant(
        of: find.byType(SingleChildScrollView),
        matching: find.byKey(const ValueKey('tableVerticalScrollbar')),
      ),
      findsNothing,
    );
    expect(
      find.byKey(const ValueKey('tableVerticalScrollbar')),
      findsOneWidget,
    );
  });

  keyboardTestWidgets('dragging the pinned header pans the columns', (
    WidgetTester tester,
  ) async {
    await pumpKeyboardTable(tester);
    final columns = columnsController(tester);
    expect(columns.offset, 0);

    final gesture = await tester.startGesture(
      tester.getCenter(find.text('#')),
      kind: PointerDeviceKind.mouse,
    );
    for (var step = 0; step < 4; step++) {
      await gesture.moveBy(const Offset(-50, 0));
      await tester.pump();
    }
    await gesture.up();
    await tester.pumpAndSettle();

    expect(columns.offset, greaterThan(0));
    final pinnedRect = tester.getRect(
      find.byKey(const ValueKey('tablePinnedColumns')),
    );
    final idRect = tester.getRect(find.text('#'));
    expect(idRect.left, greaterThanOrEqualTo(pinnedRect.left - 0.5));
    expect(idRect.right, lessThanOrEqualTo(pinnedRect.right + 0.5));
  });

  keyboardTestWidgets('pinned rows follow the scrolling pane vertically', (
    WidgetTester tester,
  ) async {
    // A short window keeps the rows taller than the viewport once the header
    // and filter chrome are laid out, so the wheel has somewhere to scroll.
    tester.view.physicalSize = const Size(800, 400);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);

    await pumpKeyboardTable(tester);
    final pinnedRow = find.byKey(const ValueKey('pinnedTableRow-3'));
    final scrollingRow = tableRow(3);
    final startTop = tester.getTopLeft(scrollingRow).dy;
    expect(tester.getTopLeft(pinnedRow).dy, startTop);

    final pointer = TestPointer(1, PointerDeviceKind.mouse);
    pointer.hover(tester.getCenter(scrollingRow));
    await tester.sendEventToBinding(pointer.scroll(const Offset(0, 160)));
    await tester.pumpAndSettle();

    final scrolledTop = tester.getTopLeft(scrollingRow).dy;
    expect(scrolledTop, lessThan(startTop));
    expect(tester.getTopLeft(pinnedRow).dy, scrolledTop);
  });

  keyboardTestWidgets('footer reports the count and sort, with a pan hint', (
    WidgetTester tester,
  ) async {
    await pumpKeyboardTable(tester);
    expect(find.byKey(const ValueKey('tableFooter')), findsOneWidget);
    expect(find.text('5 notes · Sorted by ID ↑'), findsOneWidget);
    expect(find.byKey(const ValueKey('tablePanHint')), findsOneWidget);

    // Sorting by a showing column updates the summary and flips its arrow.
    await tester.tap(find.text('DENOMINATION'));
    await tester.pumpAndSettle();
    expect(find.text('5 notes · Sorted by Denomination ↑'), findsOneWidget);

    await tester.tap(find.text('DENOMINATION'));
    await tester.pumpAndSettle();
    expect(find.text('5 notes · Sorted by Denomination ↓'), findsOneWidget);
  });

  keyboardTestWidgets('footer drops the pan hint when the columns fit', (
    WidgetTester tester,
  ) async {
    tester.view.physicalSize = const Size(4000, 800);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);

    await pumpKeyboardTable(tester);
    expect(find.text('5 notes · Sorted by ID ↑'), findsOneWidget);
    expect(find.byKey(const ValueKey('tablePanHint')), findsNothing);
    expect(find.byKey(const ValueKey('tableColumnsFade')), findsNothing);
  });

  keyboardTestWidgets('the right-edge fade clears at the end of the pan', (
    WidgetTester tester,
  ) async {
    await pumpKeyboardTable(tester);
    final columns = columnsController(tester);
    expect(find.byKey(const ValueKey('tableColumnsFade')), findsOneWidget);

    await tester.sendKeyDownEvent(LogicalKeyboardKey.controlLeft);
    await tester.sendKeyEvent(LogicalKeyboardKey.arrowRight);
    await tester.sendKeyUpEvent(LogicalKeyboardKey.controlLeft);
    await tester.pumpAndSettle();
    expect(columns.offset, columns.position.maxScrollExtent);
    expect(find.byKey(const ValueKey('tableColumnsFade')), findsNothing);

    // Panning back reveals columns again, so the cue comes back.
    await tester.sendKeyEvent(LogicalKeyboardKey.arrowLeft);
    await tester.pumpAndSettle();
    expect(find.byKey(const ValueKey('tableColumnsFade')), findsOneWidget);
  });

  keyboardTestWidgets('shift up, down, j and k leave row focus alone', (
    WidgetTester tester,
  ) async {
    await pumpKeyboardTable(tester);
    await tester.sendKeyEvent(LogicalKeyboardKey.arrowDown);
    await tester.pump();
    expect(selectedRow(1), findsOneWidget);

    Future<void> shiftKey(LogicalKeyboardKey key) async {
      await tester.sendKeyDownEvent(LogicalKeyboardKey.shiftLeft);
      await tester.sendKeyEvent(key);
      await tester.sendKeyUpEvent(LogicalKeyboardKey.shiftLeft);
      await tester.pump();
    }

    for (final key in const [
      LogicalKeyboardKey.arrowDown,
      LogicalKeyboardKey.keyJ,
      LogicalKeyboardKey.arrowUp,
      LogicalKeyboardKey.keyK,
    ]) {
      await shiftKey(key);
      expect(selectedRow(1), findsOneWidget);
      expect(FocusManager.instance.primaryFocus?.debugLabel, 'notesTable');
    }

    // The plain keys still move the selection.
    await tester.sendKeyEvent(LogicalKeyboardKey.arrowDown);
    await tester.pump();
    expect(selectedRow(2), findsOneWidget);

    await tester.sendKeyEvent(LogicalKeyboardKey.keyK);
    await tester.pump();
    expect(selectedRow(1), findsOneWidget);
  });

  keyboardTestWidgets('ctrl, meta and alt up and down leave row focus alone', (
    WidgetTester tester,
  ) async {
    await pumpKeyboardTable(tester);

    for (final modifier in const [
      LogicalKeyboardKey.controlLeft,
      LogicalKeyboardKey.metaLeft,
      LogicalKeyboardKey.altLeft,
    ]) {
      await tester.sendKeyDownEvent(modifier);
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowDown);
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowUp);
      await tester.sendKeyUpEvent(modifier);
      await tester.pump();
      expect(selectedRing(), findsNothing);
      expect(FocusManager.instance.primaryFocus?.debugLabel, 'notesTable');
    }
  });

  keyboardTestWidgets('shift down in the filter keeps focus in the filter', (
    WidgetTester tester,
  ) async {
    await pumpKeyboardTable(tester);
    await tester.sendKeyEvent(LogicalKeyboardKey.slash);
    await tester.pump();
    bool filterHasFocus() =>
        tester.widget<TextField>(find.byType(TextField)).focusNode?.hasFocus ??
        false;
    expect(filterHasFocus(), isTrue);

    await tester.sendKeyDownEvent(LogicalKeyboardKey.shiftLeft);
    await tester.sendKeyEvent(LogicalKeyboardKey.arrowDown);
    await tester.sendKeyUpEvent(LogicalKeyboardKey.shiftLeft);
    await tester.pump();
    expect(filterHasFocus(), isTrue);
    expect(selectedRing(), findsNothing);

    // Plain Down still hands focus to the table's first row.
    await tester.sendKeyEvent(LogicalKeyboardKey.arrowDown);
    await tester.pump();
    expect(selectedRow(1), findsOneWidget);
  });

  keyboardTestWidgets('alt plus shift and arrow leaves the columns alone', (
    WidgetTester tester,
  ) async {
    await pumpKeyboardTable(tester);
    final controller = columnsController(tester);
    expect(controller.offset, 0);

    // Alt is never an interchangeable modifier, so Alt+Shift+arrow must stay
    // inert rather than borrowing Shift's jump-to-edge.
    for (final key in const [
      LogicalKeyboardKey.arrowRight,
      LogicalKeyboardKey.keyL,
      LogicalKeyboardKey.arrowLeft,
      LogicalKeyboardKey.keyH,
    ]) {
      await tester.sendKeyDownEvent(LogicalKeyboardKey.altLeft);
      await tester.sendKeyDownEvent(LogicalKeyboardKey.shiftLeft);
      await tester.sendKeyEvent(key);
      await tester.sendKeyUpEvent(LogicalKeyboardKey.shiftLeft);
      await tester.sendKeyUpEvent(LogicalKeyboardKey.altLeft);
      await tester.pumpAndSettle();
      expect(controller.offset, 0);
    }
  });

  keyboardTestWidgets('ctrl plus h and l jump to the column edges', (
    WidgetTester tester,
  ) async {
    await pumpKeyboardTable(tester);
    final controller = columnsController(tester);
    final maxExtent = controller.position.maxScrollExtent;

    Future<void> ctrlKey(LogicalKeyboardKey key) async {
      await tester.sendKeyDownEvent(LogicalKeyboardKey.controlLeft);
      await tester.sendKeyEvent(key);
      await tester.sendKeyUpEvent(LogicalKeyboardKey.controlLeft);
      await tester.pumpAndSettle();
    }

    await ctrlKey(LogicalKeyboardKey.keyL);
    expect(controller.offset, maxExtent);

    await ctrlKey(LogicalKeyboardKey.keyH);
    expect(controller.offset, 0);
  });

  keyboardTestWidgets('dragging with the mouse pans the columns', (
    WidgetTester tester,
  ) async {
    await pumpKeyboardTable(tester);
    final controller = columnsController(tester);
    expect(controller.offset, 0);

    final gesture = await tester.startGesture(
      tester.getCenter(tableRow(3)),
      kind: PointerDeviceKind.mouse,
    );
    for (var step = 0; step < 4; step++) {
      await gesture.moveBy(const Offset(-50, 0));
      await tester.pump();
    }
    await gesture.up();
    await tester.pumpAndSettle();

    expect(controller.offset, greaterThan(0));
    // A drag must not be mistaken for a tap that opens the slideshow.
    expect(find.text('Back'), findsNothing);
    // The table keeps primary focus so its shortcuts stay live.
    expect(FocusManager.instance.primaryFocus?.debugLabel, 'notesTable');
  });

  keyboardTestWidgets(
    'dragging a row while the filter has focus keeps keyboard control on the '
    'table',
    (WidgetTester tester) async {
      await pumpKeyboardTable(tester);

      // Put focus in the filter.
      await tester.sendKeyEvent(LogicalKeyboardKey.slash);
      await tester.pump();
      expect(
        tester.widget<TextField>(find.byType(TextField)).focusNode?.hasFocus,
        isTrue,
      );

      // Grab a row with the mouse and pan the columns.
      final gesture = await tester.startGesture(
        tester.getCenter(tableRow(3)),
        kind: PointerDeviceKind.mouse,
      );
      for (var step = 0; step < 4; step++) {
        await gesture.moveBy(const Offset(-50, 0));
        await tester.pump();
      }
      await gesture.up();
      await tester.pumpAndSettle();

      // A drag has no onTap to fall back on: the table must own the keyboard
      // again, or the filter's tap-outside would leave focus on the route scope
      // and send the arrow keys to the import button instead.
      expect(FocusManager.instance.primaryFocus?.debugLabel, 'notesTable');
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowDown);
      await tester.pump();
      expect(selectedRow(1), findsOneWidget);

      await tester.sendKeyEvent(LogicalKeyboardKey.slash);
      await tester.pump();
      expect(
        tester.widget<TextField>(find.byType(TextField)).focusNode?.hasFocus,
        isTrue,
      );
    },
  );

  keyboardTestWidgets('mouse drag keeps the keyboard selection ring', (
    WidgetTester tester,
  ) async {
    await pumpKeyboardTable(tester);

    await tester.sendKeyEvent(LogicalKeyboardKey.arrowDown);
    await tester.pump();
    expect(selectedRow(1), findsOneWidget);

    // Grabbing a row with the mouse is a pointer interaction, but the row
    // cursor survives it, matching the Editor.
    final gesture = await tester.startGesture(
      tester.getCenter(tableRow(3)),
      kind: PointerDeviceKind.mouse,
    );
    for (var step = 0; step < 4; step++) {
      await gesture.moveBy(const Offset(-50, 0));
      await tester.pump();
    }
    await gesture.up();
    await tester.pumpAndSettle();

    expect(selectedRow(1), findsOneWidget);
    expect(FocusManager.instance.primaryFocus?.debugLabel, 'notesTable');
  });

  keyboardTestWidgets('dragging the selected row keeps the ring on that row', (
    WidgetTester tester,
  ) async {
    await pumpKeyboardTable(tester);

    await tester.sendKeyEvent(LogicalKeyboardKey.arrowDown);
    await tester.sendKeyEvent(LogicalKeyboardKey.arrowDown);
    await tester.sendKeyEvent(LogicalKeyboardKey.arrowDown);
    await tester.pump();
    expect(selectedRow(3), findsOneWidget);

    // Grab the selected row itself and pan the columns: the ring stays put.
    final gesture = await tester.startGesture(
      tester.getCenter(tableRow(3)),
      kind: PointerDeviceKind.mouse,
    );
    for (var step = 0; step < 4; step++) {
      await gesture.moveBy(const Offset(-50, 0));
      await tester.pump();
    }
    await gesture.up();
    await tester.pumpAndSettle();

    expect(selectedRow(3), findsOneWidget);
    expect(FocusManager.instance.primaryFocus?.debugLabel, 'notesTable');
  });

  keyboardTestWidgets('rows show a hand cursor at rest and while panning', (
    WidgetTester tester,
  ) async {
    await pumpKeyboardTable(tester);

    InkWell rowInk() => tester.widget<InkWell>(
      find.ancestor(of: tableRow(3), matching: find.byType(InkWell)),
    );
    expect(rowInk().mouseCursor, SystemMouseCursors.click);

    final gesture = await tester.startGesture(
      tester.getCenter(tableRow(3)),
      kind: PointerDeviceKind.mouse,
    );
    for (var step = 0; step < 4; step++) {
      await gesture.moveBy(const Offset(-50, 0));
      await tester.pump();
    }
    // Windows has no closed-hand cursor, so the pointing hand stands in.
    expect(rowInk().mouseCursor, SystemMouseCursors.click);

    await gesture.up();
    await tester.pumpAndSettle();
    expect(rowInk().mouseCursor, SystemMouseCursors.click);
  });

  keyboardTestWidgets('rows show a closed hand while panning off Windows', (
    WidgetTester tester,
  ) async {
    await pumpKeyboardTable(tester);

    InkWell rowInk() => tester.widget<InkWell>(
      find.ancestor(of: tableRow(3), matching: find.byType(InkWell)),
    );
    expect(rowInk().mouseCursor, SystemMouseCursors.click);

    final gesture = await tester.startGesture(
      tester.getCenter(tableRow(3)),
      kind: PointerDeviceKind.mouse,
    );
    for (var step = 0; step < 4; step++) {
      await gesture.moveBy(const Offset(-50, 0));
      await tester.pump();
    }
    expect(rowInk().mouseCursor, SystemMouseCursors.grabbing);

    await gesture.up();
    await tester.pumpAndSettle();
    expect(rowInk().mouseCursor, SystemMouseCursors.click);
  }, platform: TargetPlatform.macOS);

  keyboardTestWidgets('the header keeps a normal cursor until panning', (
    WidgetTester tester,
  ) async {
    await pumpKeyboardTable(tester);

    MouseRegion headerRegion() =>
        tester.widget<MouseRegion>(find.byKey(const ValueKey('tableHeader')));
    expect(headerRegion().cursor, MouseCursor.defer);

    final gesture = await tester.startGesture(
      tester.getCenter(find.text('#')),
      kind: PointerDeviceKind.mouse,
    );
    for (var step = 0; step < 4; step++) {
      await gesture.moveBy(const Offset(-50, 0));
      await tester.pump();
    }
    expect(headerRegion().cursor, SystemMouseCursors.click);

    await gesture.up();
    await tester.pumpAndSettle();
    expect(headerRegion().cursor, MouseCursor.defer);
  });

  keyboardTestWidgets(
    'the header shows a closed hand while panning off Windows',
    (WidgetTester tester) async {
      await pumpKeyboardTable(tester);

      MouseRegion headerRegion() =>
          tester.widget<MouseRegion>(find.byKey(const ValueKey('tableHeader')));
      expect(headerRegion().cursor, MouseCursor.defer);

      final gesture = await tester.startGesture(
        tester.getCenter(find.text('#')),
        kind: PointerDeviceKind.mouse,
      );
      for (var step = 0; step < 4; step++) {
        await gesture.moveBy(const Offset(-50, 0));
        await tester.pump();
      }
      expect(headerRegion().cursor, SystemMouseCursors.grabbing);

      await gesture.up();
      await tester.pumpAndSettle();
      expect(headerRegion().cursor, MouseCursor.defer);
    },
    platform: TargetPlatform.macOS,
  );

  keyboardTestWidgets('keyboard selection stays inert on iOS', (tester) async {
    await pumpKeyboardTable(tester);

    await tester.tap(find.byType(TextField));
    await tester.pump();
    await tester.sendKeyEvent(LogicalKeyboardKey.arrowDown);
    await tester.pump();
    expect(selectedRing(), findsNothing);
  }, platform: TargetPlatform.iOS);

  keyboardTestWidgets('mouse wheel scroll keeps the keyboard selection ring', (
    tester,
  ) async {
    await pumpKeyboardTable(tester);

    await tester.sendKeyEvent(LogicalKeyboardKey.arrowDown);
    await tester.pump();
    expect(selectedRing(), findsOneWidget);

    final pointer = TestPointer(1, PointerDeviceKind.mouse);
    pointer.hover(tester.getCenter(tableRow(1)));
    await tester.sendEventToBinding(pointer.scroll(const Offset(0, 120)));
    await tester.pumpAndSettle();

    expect(selectedRow(1), findsOneWidget);
  });

  keyboardTestWidgets(
    'table takes keyboard focus after the import-to-table swap',
    (tester) async {
      final controller = DatasetController(
        repository: _KeyboardNavRepository(),
      );
      await controller.load();

      Widget buildHome(Widget child) {
        return MaterialApp(
          home: AnimatedSwitcher(
            duration: const Duration(milliseconds: 220),
            transitionBuilder: (widget, animation) =>
                FadeTransition(opacity: animation, child: widget),
            child: child,
          ),
        );
      }

      await tester.pumpWidget(
        buildHome(ImportDatasetScreen(controller: controller)),
      );
      await tester.pumpAndSettle();
      expect(find.byType(ImportDatasetScreen), findsOneWidget);

      await tester.pumpWidget(
        buildHome(NotesTableScreen(controller: controller)),
      );
      await tester.pumpAndSettle();

      await tester.sendKeyEvent(LogicalKeyboardKey.arrowDown);
      await tester.pump();
      expect(selectedRing(), findsOneWidget);
    },
  );

  keyboardTestWidgets('tab walks filter, headers, and rows in order', (
    WidgetTester tester,
  ) async {
    await pumpKeyboardTable(tester);

    await tester.sendKeyEvent(LogicalKeyboardKey.slash);
    await tester.pump();
    expect(
      tester.widget<TextField>(find.byType(TextField)).focusNode?.hasFocus,
      isTrue,
    );

    const expectedHeaders = [
      'tableHeader-displayOrder',
      'tableHeader-denomination',
      'tableHeader-issueDate',
      'tableHeader-catalogNumber',
      'tableHeader-gradingCompany',
      'tableHeader-grade',
      'tableHeader-serial',
      'tableHeader-tags',
    ];
    for (final label in expectedHeaders) {
      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      await tester.pump();
      expect(FocusManager.instance.primaryFocus?.debugLabel, label);
    }
    expect(selectedRing(), findsNothing);

    // The last header behaves like ArrowDown: Tab lands on the first row.
    await tester.sendKeyEvent(LogicalKeyboardKey.tab);
    await tester.pump();
    expect(selectedRow(1), findsOneWidget);

    // Tab keeps walking rows like the down arrow.
    for (final id in [2, 3, 4, 5]) {
      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      await tester.pump();
      expect(selectedRow(id), findsOneWidget);
    }

    // Tab stops on the last row instead of wrapping.
    await tester.sendKeyEvent(LogicalKeyboardKey.tab);
    await tester.pump();
    expect(selectedRow(5), findsOneWidget);
    expect(FocusManager.instance.primaryFocus?.debugLabel, 'notesTable');
  });

  keyboardTestWidgets('shift+tab walks rows and headers in reverse', (
    WidgetTester tester,
  ) async {
    await pumpKeyboardTable(tester);

    await tester.sendKeyEvent(LogicalKeyboardKey.arrowDown);
    await tester.sendKeyEvent(LogicalKeyboardKey.arrowDown);
    await tester.pump();
    expect(selectedRow(2), findsOneWidget);

    Future<void> shiftTab() async {
      await tester.sendKeyDownEvent(LogicalKeyboardKey.shiftLeft);
      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      await tester.sendKeyUpEvent(LogicalKeyboardKey.shiftLeft);
      await tester.pump();
    }

    bool filterHasFocus() =>
        tester.widget<TextField>(find.byType(TextField)).focusNode?.hasFocus ??
        false;

    // Second row -> first row, like the up arrow.
    await shiftTab();
    expect(selectedRow(1), findsOneWidget);

    // First row steps out to the last header, which must be scrolled into
    // view even though the rows sit at the left edge.
    await shiftTab();
    await tester.pumpAndSettle();
    expect(selectedRing(), findsNothing);
    expect(FocusManager.instance.primaryFocus?.debugLabel, 'tableHeader-tags');
    expectHeaderVisible(tester, 'TAGS');

    // Back through the remaining headers in reverse visual order: every
    // focused header must be on-screen, whichever way the columns had to
    // move to show it.
    const reversedHeaders = [
      ('tableHeader-serial', 'SERIAL'),
      ('tableHeader-grade', 'GRADE'),
      ('tableHeader-gradingCompany', 'COMPANY'),
      ('tableHeader-catalogNumber', 'CATALOG #'),
      ('tableHeader-issueDate', 'DATE'),
      ('tableHeader-denomination', 'DENOMINATION'),
      ('tableHeader-displayOrder', '#'),
    ];
    for (final (debugLabel, visibleLabel) in reversedHeaders) {
      await shiftTab();
      await tester.pumpAndSettle();
      expect(FocusManager.instance.primaryFocus?.debugLabel, debugLabel);
      expectHeaderVisible(tester, visibleLabel);
    }

    // The first header steps back into the filter field.
    await shiftTab();
    expect(filterHasFocus(), isTrue);

    // Shift+Tab from the field steps back to the scope select, then stops
    // there when imports are unavailable.
    await shiftTab();
    expect(filterHasFocus(), isFalse);
    expect(FocusManager.instance.primaryFocus?.debugLabel, 'notesFilterScope');
    await shiftTab();
    expect(FocusManager.instance.primaryFocus?.debugLabel, 'notesFilterScope');
    expect(selectedRing(), findsNothing);
  });

  keyboardTestWidgets('shift+tab from a row scrolls right to the header', (
    WidgetTester tester,
  ) async {
    await pumpKeyboardTable(tester);

    // Enter the rows from the headers: Tab-driven row selection resets the
    // columns to the left edge.
    await tester.sendKeyEvent(LogicalKeyboardKey.slash);
    await tester.pump();
    for (var step = 0; step < 8; step++) {
      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      await tester.pump();
    }
    await tester.sendKeyEvent(LogicalKeyboardKey.tab);
    await tester.pumpAndSettle();
    expect(selectedRow(1), findsOneWidget);
    expect(columnsController(tester).offset, 0);

    // Stepping back out to Tags must scroll right to reveal it instead of
    // leaving the first columns showing.
    await tester.sendKeyDownEvent(LogicalKeyboardKey.shiftLeft);
    await tester.sendKeyEvent(LogicalKeyboardKey.tab);
    await tester.sendKeyUpEvent(LogicalKeyboardKey.shiftLeft);
    await tester.pumpAndSettle();
    expect(FocusManager.instance.primaryFocus?.debugLabel, 'tableHeader-tags');
    expect(columnsController(tester).offset, greaterThan(0));
    expectHeaderVisible(tester, 'TAGS');
  });

  keyboardTestWidgets('tab reveals headers panned off-screen both ways', (
    WidgetTester tester,
  ) async {
    await pumpKeyboardTable(tester);
    final columns = columnsController(tester);
    expect(columns.position.maxScrollExtent, greaterThan(0));
    expect(columns.offset, 0);

    await tester.sendKeyEvent(LogicalKeyboardKey.slash);
    await tester.pump();

    // Forward through all eight headers: reaching Tags pulls the columns
    // to the far end.
    for (var step = 0; step < 8; step++) {
      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      await tester.pump();
    }
    expect(FocusManager.instance.primaryFocus?.debugLabel, 'tableHeader-tags');
    await tester.pumpAndSettle();
    final forwardOffset = columnsController(tester).offset;
    expect(forwardOffset, greaterThan(0));
    expect(tester.getCenter(find.text('TAGS')).dx, lessThanOrEqualTo(800));

    // Reverse back to ID: every header is revealed on the way, ending where
    // the forward flow started.
    for (var step = 0; step < 7; step++) {
      await tester.sendKeyDownEvent(LogicalKeyboardKey.shiftLeft);
      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      await tester.sendKeyUpEvent(LogicalKeyboardKey.shiftLeft);
      await tester.pump();
    }
    expect(
      FocusManager.instance.primaryFocus?.debugLabel,
      'tableHeader-displayOrder',
    );
    await tester.pumpAndSettle();
    expect(columnsController(tester).offset, lessThan(forwardOffset));
    expect(tester.getTopLeft(find.text('#')).dx, greaterThanOrEqualTo(0));
  });

  keyboardTestWidgets('enter on a focused header sorts the column', (
    WidgetTester tester,
  ) async {
    await pumpKeyboardTable(tester);

    await tester.sendKeyEvent(LogicalKeyboardKey.slash);
    await tester.pump();
    await tester.sendKeyEvent(LogicalKeyboardKey.tab);
    await tester.pump();
    expect(
      FocusManager.instance.primaryFocus?.debugLabel,
      'tableHeader-displayOrder',
    );
    expect(
      tester.getTopLeft(tableRow(1)).dy,
      lessThan(tester.getTopLeft(tableRow(5)).dy),
    );

    await tester.sendKeyEvent(LogicalKeyboardKey.enter);
    await tester.pumpAndSettle();
    expect(find.text('Back'), findsNothing);
    expect(
      FocusManager.instance.primaryFocus?.debugLabel,
      'tableHeader-displayOrder',
    );
    expect(
      tester.getTopLeft(tableRow(5)).dy,
      lessThan(tester.getTopLeft(tableRow(1)).dy),
    );
  });

  keyboardTestWidgets('tab onto a row resets panned columns to the start', (
    WidgetTester tester,
  ) async {
    await pumpKeyboardTable(tester);

    // Walk the headers to the far end: Tags sits off-screen to the right.
    await tester.sendKeyEvent(LogicalKeyboardKey.slash);
    await tester.pump();
    for (var step = 0; step < 8; step++) {
      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      await tester.pump();
    }
    await tester.pumpAndSettle();
    expect(FocusManager.instance.primaryFocus?.debugLabel, 'tableHeader-tags');
    expect(columnsController(tester).offset, greaterThan(0));

    // Tabbing onto the row presents it from the left, not still on Tags.
    await tester.sendKeyEvent(LogicalKeyboardKey.tab);
    await tester.pumpAndSettle();
    expect(selectedRow(1), findsOneWidget);
    expect(columnsController(tester).offset, 0);

    // Stepping between rows with Tab / Shift+Tab keeps the left position.
    Future<void> shiftTab() async {
      await tester.sendKeyDownEvent(LogicalKeyboardKey.shiftLeft);
      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      await tester.sendKeyUpEvent(LogicalKeyboardKey.shiftLeft);
      await tester.pump();
    }

    await tester.sendKeyEvent(LogicalKeyboardKey.tab);
    await tester.pumpAndSettle();
    expect(selectedRow(2), findsOneWidget);
    expect(columnsController(tester).offset, 0);

    await shiftTab();
    await tester.pumpAndSettle();
    expect(selectedRow(1), findsOneWidget);
    expect(columnsController(tester).offset, 0);
  });

  keyboardTestWidgets('tab reveals a header only when it is off-screen', (
    WidgetTester tester,
  ) async {
    await pumpKeyboardTable(tester);
    expect(columnsController(tester).offset, 0);

    await tester.sendKeyEvent(LogicalKeyboardKey.slash);
    await tester.pump();

    Future<void> shiftTab() async {
      await tester.sendKeyDownEvent(LogicalKeyboardKey.shiftLeft);
      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      await tester.sendKeyUpEvent(LogicalKeyboardKey.shiftLeft);
      await tester.pump();
    }

    // ID and Denomination are already fully visible: stepping to them
    // must not scroll.
    await tester.sendKeyEvent(LogicalKeyboardKey.tab);
    await tester.pumpAndSettle();
    expect(
      FocusManager.instance.primaryFocus?.debugLabel,
      'tableHeader-displayOrder',
    );
    expect(columnsController(tester).offset, 0);

    await tester.sendKeyEvent(LogicalKeyboardKey.tab);
    await tester.pumpAndSettle();
    expect(
      FocusManager.instance.primaryFocus?.debugLabel,
      'tableHeader-denomination',
    );
    expect(columnsController(tester).offset, 0);

    // Walk on to Tags at the far end: that scroll is necessary.
    for (var step = 0; step < 6; step++) {
      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      await tester.pump();
    }
    expect(FocusManager.instance.primaryFocus?.debugLabel, 'tableHeader-tags');
    await tester.pumpAndSettle();
    final atTags = columnsController(tester).offset;
    expect(atTags, greaterThan(0));

    // Serial is already visible at the far end: stepping back to it
    // must not scroll.
    await shiftTab();
    await tester.pumpAndSettle();
    expect(
      FocusManager.instance.primaryFocus?.debugLabel,
      'tableHeader-serial',
    );
    expect(columnsController(tester).offset, atTags);
  });

  keyboardTestWidgets('shift+tab from the filter focuses the import button', (
    WidgetTester tester,
  ) async {
    await pumpKeyboardTableWithImports(tester);
    expect(find.byTooltip('Import or remove the archive'), findsOneWidget);

    await tester.sendKeyEvent(LogicalKeyboardKey.slash);
    await tester.pump();
    expect(
      tester.widget<TextField>(find.byType(TextField)).focusNode?.hasFocus,
      isTrue,
    );

    // The filter field steps back to the scope select first.
    await tester.sendKeyDownEvent(LogicalKeyboardKey.shiftLeft);
    await tester.sendKeyEvent(LogicalKeyboardKey.tab);
    await tester.sendKeyUpEvent(LogicalKeyboardKey.shiftLeft);
    await tester.pump();
    expect(FocusManager.instance.primaryFocus?.debugLabel, 'notesFilterScope');

    // The scope select steps out to the import action above.
    await tester.sendKeyDownEvent(LogicalKeyboardKey.shiftLeft);
    await tester.sendKeyEvent(LogicalKeyboardKey.tab);
    await tester.sendKeyUpEvent(LogicalKeyboardKey.shiftLeft);
    await tester.pump();
    expect(FocusManager.instance.primaryFocus?.debugLabel, 'tableImport');

    // Tab from the import button returns to the scope select.
    await tester.sendKeyEvent(LogicalKeyboardKey.tab);
    await tester.pump();
    expect(FocusManager.instance.primaryFocus?.debugLabel, 'notesFilterScope');

    // Tab from the scope select returns to the filter field.
    await tester.sendKeyEvent(LogicalKeyboardKey.tab);
    await tester.pump();
    expect(
      tester.widget<TextField>(find.byType(TextField)).focusNode?.hasFocus,
      isTrue,
    );
  });

  keyboardTestWidgets(
    'All notes walks, copies, and presents the combined list',
    (WidgetTester tester) async {
      final clipboard = _clipboardRecorder(tester);
      final controller = await pumpAllNotesTable(tester);

      expect(controller.showingAllNotes, isTrue);
      expect(find.text('ALL NOTES'), findsOneWidget);
      expect(find.text('3 notes · Sorted by Date ↑'), findsOneWidget);

      // The dates are blank, so the tie-breaker's collection order below the
      // switcher wins and the combined list runs Alpha One, Alpha Two, then
      // the other collection.
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowDown);
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowDown);
      await tester.pump();
      expect(selectedRow(11), findsOneWidget);

      await tester.sendKeyDownEvent(LogicalKeyboardKey.controlLeft);
      await tester.sendKeyEvent(LogicalKeyboardKey.keyC);
      await tester.sendKeyUpEvent(LogicalKeyboardKey.controlLeft);
      await tester.pump();
      expect(clipboard, ['900011']);

      // Enter opens the combined list at the selected row, not just its
      // collection.
      await tester.sendKeyEvent(LogicalKeyboardKey.enter);
      await tester.pumpAndSettle();
      expect(find.text('Note 2 of 3'), findsOneWidget);
      expect(find.text('ALPHA TWO - P-11'), findsOneWidget);

      // Esc returns to the same row in the same All notes scope.
      await tester.sendKeyEvent(LogicalKeyboardKey.escape);
      await tester.pumpAndSettle();
      expect(find.text('Back'), findsNothing);
      expect(selectedRow(11), findsOneWidget);
      expect(controller.showingAllNotes, isTrue);
      expect(find.text('ALL NOTES'), findsOneWidget);
    },
  );

  keyboardTestWidgets(
    'All notes presents the filtered list and returns to the same row',
    (WidgetTester tester) async {
      final controller = await pumpAllNotesTable(tester);

      await selectFilterScope(tester, 'All fields');
      await tester.enterText(find.byType(TextField), 'alpha');
      await tester.pumpAndSettle();
      expect(find.text('2 of 3'), findsOneWidget);

      await tester.sendKeyEvent(LogicalKeyboardKey.arrowDown);
      await tester.pump();
      expect(selectedRow(12), findsOneWidget);

      await tester.sendKeyEvent(LogicalKeyboardKey.enter);
      await tester.pumpAndSettle();
      // The slideshow walks only the two visible notes, in the table's order.
      expect(find.text('Note 1 of 2'), findsOneWidget);
      expect(find.text('ALPHA ONE - P-12'), findsOneWidget);

      await tester.sendKeyEvent(LogicalKeyboardKey.escape);
      await tester.pumpAndSettle();
      expect(find.text('Back'), findsNothing);
      expect(selectedRow(12), findsOneWidget);
      // The scope and the narrowing filter both survive the round trip.
      expect(controller.showingAllNotes, isTrue);
      expect(find.text('2 of 3'), findsOneWidget);
      expect(
        tester.widget<TextField>(find.byType(TextField)).controller?.text,
        'alpha',
      );
    },
  );
}

class _KeyboardNavRepository extends ViewerRepository {
  _KeyboardNavRepository({this.manageImports = false});

  final bool manageImports;

  @override
  bool get canManageImportedDatasets => manageImports;

  @override
  Future<ViewerDataset> loadDataset() async {
    const names = [
      'Alpha Note',
      'Bravo Note',
      'Cello Note',
      'Delta Note',
      'Echo Note',
    ];
    return ViewerDataset.fromJson({
      'generatedAt': '2026-03-28T12:00:00Z',
      'noteCount': names.length,
      'source': 'imported',
      'notes': [
        for (var i = 0; i < names.length; i++)
          {
            'id': i + 1,
            'displayOrder': i + 1,
            'denomination': names[i],
            'issueDate': '',
            'catalogNumber': 'KB-${i + 1}',
            'gradingCompany': '',
            'grade': '',
            'watermark': '',
            'serial': '',
            'url': '',
            'notes': '',
            'scrapeStatus': 'done',
            'scrapeError': '',
            'tags': [],
            'images': [],
            'scrapedData': null,
          },
      ],
    });
  }
}

class _AllNotesKeyboardRepository extends ViewerRepository {
  @override
  bool get canManageImportedDatasets => true;

  @override
  Future<ViewerDataset> loadDataset() async {
    return ViewerDataset.fromJson({
      'generatedAt': '2026-03-28T12:00:00Z',
      'noteCount': 3,
      'source': 'imported',
      'collections': [
        {'id': 1, 'name': 'Alpha Collection', 'noteCount': 2},
        {'id': 2, 'name': 'Zulu Collection', 'noteCount': 1},
      ],
      'notes': [
        {
          'id': 10,
          'collectionId': 2,
          'displayOrder': 1,
          'denomination': 'Zulu Note',
          'issueDate': '',
          'catalogNumber': 'P-10',
          'gradingCompany': '',
          'grade': '',
          'watermark': '',
          'serial': '900010',
          'url': '',
          'notes': '',
          'scrapeStatus': 'done',
          'scrapeError': '',
          'tags': [],
          'images': [],
          'scrapedData': null,
        },
        {
          'id': 11,
          'collectionId': 1,
          'displayOrder': 2,
          'denomination': 'Alpha Two',
          'issueDate': '',
          'catalogNumber': 'P-11',
          'gradingCompany': '',
          'grade': '',
          'watermark': '',
          'serial': '900011',
          'url': '',
          'notes': '',
          'scrapeStatus': 'done',
          'scrapeError': '',
          'tags': [],
          'images': [],
          'scrapedData': null,
        },
        {
          'id': 12,
          'collectionId': 1,
          'displayOrder': 1,
          'denomination': 'Alpha One',
          'issueDate': '',
          'catalogNumber': 'P-12',
          'gradingCompany': '',
          'grade': '',
          'watermark': '',
          'serial': '900012',
          'url': '',
          'notes': '',
          'scrapeStatus': 'done',
          'scrapeError': '',
          'tags': [],
          'images': [],
          'scrapedData': null,
        },
      ],
    });
  }
}

class _MemoryLastCollectionStore implements LastCollectionStore {
  LastCollectionSelection? saved;

  @override
  Future<LastCollectionSelection?> load() async => saved;

  @override
  Future<void> save(LastCollectionSelection selection) async {
    saved = selection;
  }

  @override
  Future<void> clear() async {
    saved = null;
  }
}

List<String> _clipboardRecorder(WidgetTester tester) {
  final texts = <String>[];
  tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
    SystemChannels.platform,
    (call) async {
      if (call.method == 'Clipboard.setData') {
        texts.add((call.arguments as Map<Object?, Object?>)['text']! as String);
      }
      return null;
    },
  );
  addTearDown(
    () => tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
      SystemChannels.platform,
      null,
    ),
  );
  return texts;
}
