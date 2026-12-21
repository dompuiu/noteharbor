import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:note_harbor_viewer/data/dataset_controller.dart';
import 'package:note_harbor_viewer/data/last_collection_store.dart';
import 'package:note_harbor_viewer/data/viewer_repository.dart';
import 'package:note_harbor_viewer/features/table/notes_table_screen.dart';
import 'package:note_harbor_viewer/models/dataset_source.dart';
import 'package:note_harbor_viewer/models/note_record.dart';
import 'package:note_harbor_viewer/models/viewer_collection.dart';
import 'package:note_harbor_viewer/models/viewer_dataset.dart';

const List<ViewerCollection> _collections = [
  ViewerCollection(id: 1, name: 'Alpha', noteCount: 2),
  ViewerCollection(id: 2, name: 'Beta', noteCount: 2),
];

void main() {
  testWidgets('All notes defaults to Date and remembers its chosen column', (
    WidgetTester tester,
  ) async {
    await _pumpTable(tester, _MemoryLastCollectionStore());

    await _chooseScope(tester, 'All notes');
    expect(find.text('4 notes · Sorted by Date ↑'), findsOneWidget);

    // Oldest issue date leads across collections, not collection order.
    double top(int id) =>
        tester.getTopLeft(find.byKey(ValueKey('tableRow-$id'))).dy;
    expect(top(4), lessThan(top(2)));
    expect(top(2), lessThan(top(3)));
    expect(top(3), lessThan(top(1)));

    await tester.tap(find.text('DENOMINATION'));
    await tester.pumpAndSettle();
    expect(find.text('4 notes · Sorted by Denomination ↑'), findsOneWidget);

    await _chooseScope(tester, 'Alpha');
    expect(find.text('2 notes · Sorted by ID ↑'), findsOneWidget);

    await _chooseScope(tester, 'All notes');
    expect(find.text('4 notes · Sorted by Denomination ↑'), findsOneWidget);
  });

  testWidgets('each collection remembers its sort column across a restart', (
    WidgetTester tester,
  ) async {
    final store = _MemoryLastCollectionStore();
    final controller = await _pumpTable(
      tester,
      store,
      controller: _controllerFor(store),
    );

    await tester.tap(find.text('DENOMINATION'));
    await tester.pumpAndSettle();
    expect(find.text('2 notes · Sorted by Denomination ↑'), findsOneWidget);

    await _chooseScope(tester, 'Beta');
    expect(find.text('2 notes · Sorted by ID ↑'), findsOneWidget);
    await tester.tap(find.text('GRADE'));
    await tester.pumpAndSettle();
    expect(find.text('2 notes · Sorted by Grade ↑'), findsOneWidget);

    await _chooseScope(tester, 'Alpha');
    expect(find.text('2 notes · Sorted by Denomination ↑'), findsOneWidget);
    expect(controller.activeCollectionId, 1);

    // A fresh controller against the same store restores the last scope, with
    // each collection's own column still in place.
    final restored = _controllerFor(store);
    await tester.pumpWidget(
      MaterialApp(home: NotesTableScreen(controller: restored)),
    );
    await restored.load();
    await tester.pumpAndSettle();

    expect(find.text('2 notes · Sorted by Denomination ↑'), findsOneWidget);
    await _chooseScope(tester, 'Beta');
    expect(find.text('2 notes · Sorted by Grade ↑'), findsOneWidget);
  });
}

DatasetController _controllerFor(LastCollectionStore store) {
  return DatasetController(
    repository: _FakeRepository(),
    selectionStore: store,
  );
}

Future<DatasetController> _pumpTable(
  WidgetTester tester,
  LastCollectionStore store, {
  DatasetController? controller,
}) async {
  tester.view.devicePixelRatio = 1.0;
  tester.view.physicalSize = const Size(1400, 900);
  addTearDown(tester.view.reset);

  final active = controller ?? _controllerFor(store);
  await active.load();

  await tester.pumpWidget(
    MaterialApp(home: NotesTableScreen(controller: active)),
  );
  await tester.pumpAndSettle();
  return active;
}

Future<void> _chooseScope(WidgetTester tester, String label) async {
  await tester.tap(find.byKey(const ValueKey('collectionTitle')));
  await tester.pumpAndSettle();
  await tester.tap(
    find.descendant(
      of: find.byKey(const ValueKey('collectionMenu')),
      matching: find.text(label),
    ),
  );
  await tester.pumpAndSettle();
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

class _FakeRepository extends ViewerRepository {
  @override
  bool get canManageImportedDatasets => true;

  @override
  Future<ViewerDataset> loadDataset() async {
    final notes = _notes;
    return ViewerDataset(
      generatedAt: '2026-03-28T12:00:00Z',
      noteCount: notes.length,
      notes: List.of(notes),
      collections: List.of(_collections),
      source: DatasetSource.imported,
    );
  }
}

final List<NoteRecord> _notes = [
  _note(id: 1, collectionId: 1, issueDate: '1950', denomination: 'Alpha 1950'),
  _note(id: 2, collectionId: 1, issueDate: '1930', denomination: 'Alpha 1930'),
  _note(id: 3, collectionId: 2, issueDate: '1940', denomination: 'Beta 1940'),
  _note(id: 4, collectionId: 2, issueDate: '1910', denomination: 'Beta 1910'),
];

NoteRecord _note({
  required int id,
  required int collectionId,
  required String issueDate,
  required String denomination,
}) {
  return NoteRecord(
    id: id,
    collectionId: collectionId,
    displayOrder: id,
    denomination: denomination,
    issueDate: issueDate,
    catalogNumber: 'P-$id',
    gradingCompany: 'PMG',
    grade: '66',
    watermark: '',
    serial: '1234$id',
    url: '',
    notes: '',
    scrapeStatus: 'done',
    scrapeError: '',
    tags: const [],
    images: const [],
    scrapedData: null,
  );
}
