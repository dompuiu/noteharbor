import 'package:flutter/gestures.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:note_harbor_viewer/features/slideshow/note_slideshow_screen.dart';
import 'package:note_harbor_viewer/features/slideshow/slideshow_room_style.dart';
import 'package:note_harbor_viewer/models/note_record.dart';

void main() {
  Future<void> pumpSlideshow(
    WidgetTester tester,
    List<NoteRecord> notes, {
    int initialIndex = 0,
    Map<int, String> collectionNames = const {},
  }) async {
    await tester.pumpWidget(
      MaterialApp(
        home: NoteSlideshowScreen(
          notes: notes,
          initialIndex: initialIndex,
          collectionNames: collectionNames,
        ),
      ),
    );
    await tester.pumpAndSettle();
  }

  Map<String, dynamic> slideNote({
    required int id,
    required String denomination,
    required bool withImages,
  }) {
    return {
      'id': id,
      'collectionId': id,
      'displayOrder': id,
      'denomination': denomination,
      'issueDate': '',
      'catalogNumber': 'KB-$id',
      'gradingCompany': '',
      'grade': '',
      'watermark': '',
      'serial': '',
      'url': '',
      'notes': '',
      'scrapeStatus': 'done',
      'scrapeError': '',
      'tags': [],
      'images': withImages
          ? [
              {
                'type': 'front',
                'variant': 'full',
                'assetPath': 'web/icons/Icon-192.png',
              },
              {
                'type': 'back',
                'variant': 'full',
                'assetPath': 'web/icons/Icon-192.png',
              },
            ]
          : [],
      'scrapedData': null,
    };
  }

  List<NoteRecord> manyNotes(int count) => [
        for (var i = 1; i <= count; i++)
          NoteRecord.fromJson(
            slideNote(id: i, denomination: 'N$i', withImages: true),
          ),
      ];

  double maxSlideScroll(WidgetTester tester) {
    var max = 0.0;
    for (final element in find.byType(SingleChildScrollView).evaluate()) {
      final controller = (element.widget as SingleChildScrollView).controller;
      if (controller != null && controller.hasClients) {
        final pixels = controller.position.pixels;
        if (pixels > max) {
          max = pixels;
        }
      }
    }
    return max;
  }

  // Drags a mouse across the front image, the largest drag surface on a slide.
  // [tester.drag] splits the movement into a slop-crossing move plus the
  // remainder. A single move would be swallowed as the drag's start
  // ([DragStartBehavior.start]) and never page.
  Future<void> mouseDrag(WidgetTester tester, Offset delta) async {
    await tester.drag(
      find.byType(Image).first,
      delta,
      kind: PointerDeviceKind.mouse,
    );
    await tester.pumpAndSettle();
  }

  testWidgets('a mouse drag left and right pages between notes', (
    WidgetTester tester,
  ) async {
    await pumpSlideshow(tester, manyNotes(3), initialIndex: 1);
    expect(find.text('Note 2 of 3'), findsOneWidget);

    await mouseDrag(tester, const Offset(-600, 0));
    expect(find.text('Note 3 of 3'), findsOneWidget);
    expect(find.text('N3 - KB-3'), findsOneWidget);

    await mouseDrag(tester, const Offset(600, 0));
    expect(find.text('Note 2 of 3'), findsOneWidget);
    expect(find.text('N2 - KB-2'), findsOneWidget);
  });

  testWidgets('a rightward mouse drag wraps from the first note to the last', (
    WidgetTester tester,
  ) async {
    await pumpSlideshow(tester, manyNotes(3));
    expect(find.text('Note 1 of 3'), findsOneWidget);

    await mouseDrag(tester, const Offset(600, 0));

    expect(find.text('Note 3 of 3'), findsOneWidget);
    expect(find.text('N3 - KB-3'), findsOneWidget);
  });

  testWidgets('a leftward mouse drag wraps from the last note to the first', (
    WidgetTester tester,
  ) async {
    await pumpSlideshow(tester, manyNotes(3), initialIndex: 2);
    expect(find.text('Note 3 of 3'), findsOneWidget);

    await mouseDrag(tester, const Offset(-600, 0));

    expect(find.text('Note 1 of 3'), findsOneWidget);
    expect(find.text('N1 - KB-1'), findsOneWidget);
  });

  testWidgets('a touch swipe wraps at both ends', (WidgetTester tester) async {
    await pumpSlideshow(tester, manyNotes(3));
    expect(find.text('Note 1 of 3'), findsOneWidget);

    await tester.drag(find.byType(Image).first, const Offset(600, 0));
    await tester.pumpAndSettle();
    expect(find.text('Note 3 of 3'), findsOneWidget);

    await tester.drag(find.byType(Image).first, const Offset(-600, 0));
    await tester.pumpAndSettle();
    expect(find.text('Note 1 of 3'), findsOneWidget);
  });

  testWidgets('a vertical mouse drag does not scroll the note card', (
    WidgetTester tester,
  ) async {
    await pumpSlideshow(tester, manyNotes(1));
    expect(maxSlideScroll(tester), 0);
    expect(find.text('Note 1 of 1'), findsOneWidget);

    await mouseDrag(tester, const Offset(0, -300));

    expect(maxSlideScroll(tester), 0);
    expect(find.text('Note 1 of 1'), findsOneWidget);
  });

  testWidgets('a click on a slide image still opens the popover', (
    WidgetTester tester,
  ) async {
    await pumpSlideshow(tester, manyNotes(1));

    await tester.tap(find.byType(Image).first);
    await tester.pumpAndSettle();

    expect(find.text('Image 1 of 2'), findsOneWidget);
  });

  testWidgets('the collection label follows the note on screen', (
    WidgetTester tester,
  ) async {
    await pumpSlideshow(
      tester,
      manyNotes(2),
      collectionNames: {1: 'Romania', 2: 'Bulgaria'},
    );

    expect(find.text('Romania'), findsOneWidget);

    await tester.sendKeyEvent(LogicalKeyboardKey.arrowRight);
    await tester.pumpAndSettle();

    expect(find.text('Bulgaria'), findsOneWidget);
    expect(find.text('Romania'), findsNothing);
  });

  testWidgets('the image popover carries the note collection name', (
    WidgetTester tester,
  ) async {
    await pumpSlideshow(
      tester,
      manyNotes(1),
      collectionNames: {1: 'Romania'},
    );

    // The slideshow names the collection as the collector wrote it.
    final slideshowCollection = tester.widget<Text>(find.text('Romania'));
    expect(slideshowCollection.style, kRoomSubtitleStyle);

    await tester.tap(find.byType(Image).first);
    await tester.pumpAndSettle();

    // The popover spells it the same way, in the same voice.
    final popoverCollection = tester.widget<Text>(find.text('Romania'));
    expect(popoverCollection.style, kRoomSubtitleStyle);
  });
}
