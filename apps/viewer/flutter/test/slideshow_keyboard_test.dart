import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:note_harbor_viewer/features/slideshow/note_slideshow_screen.dart';
import 'package:note_harbor_viewer/models/note_record.dart';

void main() {
  /// Pumps the slideshow, optionally at a given logical surface size.
  ///
  /// The stacked slide tiers are the ones with vertical overflow at phone size;
  /// the pair tiers fit their viewport by design, so scroll tests ask for a
  /// narrow surface explicitly.
  Future<void> pumpSlideshow(
    WidgetTester tester,
    List<NoteRecord> notes, {
    int initialIndex = 0,
    Size? surfaceSize,
  }) async {
    if (surfaceSize != null) {
      tester.view.physicalSize = surfaceSize;
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.reset);
    }
    await tester.pumpWidget(
      MaterialApp(
        home: NoteSlideshowScreen(notes: notes, initialIndex: initialIndex),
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

  testWidgets('enter opens the image popover for the current slide', (
    WidgetTester tester,
  ) async {
    final notes = [
      NoteRecord.fromJson(slideNote(id: 1, denomination: 'A', withImages: true)),
    ];
    await pumpSlideshow(tester, notes);
    expect(find.text('Note 1 of 1'), findsOneWidget);

    await tester.sendKeyEvent(LogicalKeyboardKey.enter);
    await tester.pumpAndSettle();
    expect(find.text('Image 1 of 2'), findsOneWidget);
  });

  testWidgets('a note with no image takes no page and keeps its place', (
    WidgetTester tester,
  ) async {
    final notes = [
      NoteRecord.fromJson(slideNote(id: 1, denomination: 'A', withImages: true)),
      NoteRecord.fromJson(
        slideNote(id: 2, denomination: 'B', withImages: false),
      ),
      NoteRecord.fromJson(slideNote(id: 3, denomination: 'C', withImages: true)),
    ];
    await pumpSlideshow(tester, notes);

    await tester.sendKeyEvent(LogicalKeyboardKey.enter);
    await tester.pumpAndSettle();

    // Note 2 has no face to show, so the sequence holds only Notes 1 and 3.
    expect(find.text('Image 1 of 4'), findsOneWidget);
    expect(find.text('Note 1 of 2'), findsOneWidget);

    await tester.sendKeyEvent(LogicalKeyboardKey.end);
    await tester.pumpAndSettle();
    expect(find.text('Image 4 of 4'), findsOneWidget);
    expect(find.text('Note 2 of 2'), findsOneWidget);
    expect(find.text('C - KB-3'), findsOneWidget);

    // The dropped note never becomes the note the exit returns.
    await tester.tap(find.text('Back to note'));
    await tester.pumpAndSettle();
    expect(find.text('Note 3 of 3'), findsOneWidget);
    expect(find.text('C - KB-3'), findsOneWidget);
  });

  testWidgets('space opens the image popover for the current slide', (
    WidgetTester tester,
  ) async {
    final notes = [
      NoteRecord.fromJson(slideNote(id: 1, denomination: 'A', withImages: true)),
    ];
    await pumpSlideshow(tester, notes);

    await tester.sendKeyEvent(LogicalKeyboardKey.space);
    await tester.pumpAndSettle();
    expect(find.text('Image 1 of 2'), findsOneWidget);
  });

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

  testWidgets('arrow down scrolls the slide instead of opening the popover', (
    WidgetTester tester,
  ) async {
    final notes = [
      NoteRecord.fromJson(slideNote(id: 1, denomination: 'A', withImages: true)),
    ];
    await pumpSlideshow(tester, notes, surfaceSize: const Size(420, 700));

    await tester.sendKeyEvent(LogicalKeyboardKey.arrowDown);
    await tester.pumpAndSettle();
    expect(find.text('Image 1 of 2'), findsNothing);
    expect(maxSlideScroll(tester), greaterThan(0));
  });

  testWidgets('arrow up scrolls the slide back up', (
    WidgetTester tester,
  ) async {
    final notes = [
      NoteRecord.fromJson(slideNote(id: 1, denomination: 'A', withImages: true)),
    ];
    await pumpSlideshow(tester, notes, surfaceSize: const Size(420, 700));

    await tester.sendKeyEvent(LogicalKeyboardKey.arrowDown);
    await tester.pumpAndSettle();
    final scrolled = maxSlideScroll(tester);
    expect(scrolled, greaterThan(0));

    await tester.sendKeyEvent(LogicalKeyboardKey.arrowUp);
    await tester.pumpAndSettle();
    expect(maxSlideScroll(tester), lessThan(scrolled));
  });

  testWidgets('back from the popover returns to the slide', (
    WidgetTester tester,
  ) async {
    final notes = [
      NoteRecord.fromJson(slideNote(id: 1, denomination: 'A', withImages: true)),
    ];
    await pumpSlideshow(tester, notes);

    await tester.sendKeyEvent(LogicalKeyboardKey.enter);
    await tester.pumpAndSettle();
    expect(find.text('Image 1 of 2'), findsOneWidget);

    await tester.tap(find.text('Back to note'));
    await tester.pumpAndSettle();
    expect(find.text('Note 1 of 1'), findsOneWidget);
  });

  testWidgets('arrow left on the first slide wraps to the last', (
    WidgetTester tester,
  ) async {
    final notes = [
      NoteRecord.fromJson(slideNote(id: 1, denomination: 'A', withImages: true)),
      NoteRecord.fromJson(slideNote(id: 2, denomination: 'B', withImages: true)),
    ];
    await pumpSlideshow(tester, notes);
    expect(find.text('Note 1 of 2'), findsOneWidget);

    await tester.sendKeyEvent(LogicalKeyboardKey.arrowLeft);
    await tester.pumpAndSettle();
    expect(find.text('Note 2 of 2'), findsOneWidget);
    expect(find.text('B - KB-2'), findsOneWidget);
  });

  testWidgets('arrow right on the last slide wraps to the first', (
    WidgetTester tester,
  ) async {
    final notes = [
      NoteRecord.fromJson(slideNote(id: 1, denomination: 'A', withImages: true)),
      NoteRecord.fromJson(slideNote(id: 2, denomination: 'B', withImages: true)),
    ];
    await pumpSlideshow(tester, notes, initialIndex: 1);
    expect(find.text('Note 2 of 2'), findsOneWidget);

    await tester.sendKeyEvent(LogicalKeyboardKey.arrowRight);
    await tester.pumpAndSettle();
    expect(find.text('Note 1 of 2'), findsOneWidget);
    expect(find.text('A - KB-1'), findsOneWidget);
  });

  testWidgets('enter opens the empty popover when the collection has no images', (
    WidgetTester tester,
  ) async {
    final notes = [
      NoteRecord.fromJson(
        slideNote(id: 1, denomination: 'A', withImages: false),
      ),
    ];
    await pumpSlideshow(tester, notes);

    await tester.sendKeyEvent(LogicalKeyboardKey.enter);
    await tester.pumpAndSettle();

    // One empty state and the exit, never an empty pager.
    expect(find.text('No image'), findsOneWidget);
    expect(find.text('There are no images to show.'), findsOneWidget);
    expect(find.byType(PageView), findsNothing);

    await tester.tap(find.text('Back to note'));
    await tester.pumpAndSettle();
    expect(find.text('Note 1 of 1'), findsOneWidget);
  });

  testWidgets('enter does nothing on a note with no image when others have one', (
    WidgetTester tester,
  ) async {
    final notes = [
      NoteRecord.fromJson(
        slideNote(id: 1, denomination: 'A', withImages: false),
      ),
      NoteRecord.fromJson(slideNote(id: 2, denomination: 'B', withImages: true)),
    ];
    await pumpSlideshow(tester, notes);

    // The popover pages the notes that do have images, so opening it here
    // would show a different note than the one on screen.
    await tester.sendKeyEvent(LogicalKeyboardKey.enter);
    await tester.pumpAndSettle();
    expect(find.text('Note 1 of 2'), findsOneWidget);
    expect(find.text('Back to note'), findsNothing);
  });

  List<NoteRecord> manyNotes(int count) => [
        for (var i = 1; i <= count; i++)
          NoteRecord.fromJson(
            slideNote(id: i, denomination: 'N$i', withImages: true),
          ),
      ];

  testWidgets('home jumps to the first note', (WidgetTester tester) async {
    await pumpSlideshow(tester, manyNotes(5), initialIndex: 4);
    expect(find.text('Note 5 of 5'), findsOneWidget);

    await tester.sendKeyEvent(LogicalKeyboardKey.home);
    await tester.pumpAndSettle();

    expect(find.text('Note 1 of 5'), findsOneWidget);
    expect(find.text('N1 - KB-1'), findsOneWidget);
  });

  testWidgets('end jumps to the last note', (WidgetTester tester) async {
    await pumpSlideshow(tester, manyNotes(5));
    expect(find.text('Note 1 of 5'), findsOneWidget);

    await tester.sendKeyEvent(LogicalKeyboardKey.end);
    await tester.pumpAndSettle();

    expect(find.text('Note 5 of 5'), findsOneWidget);
    expect(find.text('N5 - KB-5'), findsOneWidget);
  });

  testWidgets('end lands on the last note even when it has no images', (
    WidgetTester tester,
  ) async {
    final notes = [
      NoteRecord.fromJson(
        slideNote(id: 1, denomination: 'N1', withImages: true),
      ),
      NoteRecord.fromJson(
        slideNote(id: 2, denomination: 'N2', withImages: false),
      ),
    ];
    await pumpSlideshow(tester, notes);
    expect(find.text('Note 1 of 2'), findsOneWidget);

    await tester.sendKeyEvent(LogicalKeyboardKey.end);
    await tester.pumpAndSettle();

    expect(find.text('Note 2 of 2'), findsOneWidget);
    expect(find.text('N2 - KB-2'), findsOneWidget);
  });

  testWidgets('end reaches the last note in one frame, not an animation', (
    WidgetTester tester,
  ) async {
    // A collection large enough that animating to the end would be obvious.
    await pumpSlideshow(tester, manyNotes(40));
    expect(find.text('Note 1 of 40'), findsOneWidget);

    await tester.sendKeyEvent(LogicalKeyboardKey.end);
    // A single frame: an animated transition would still be in flight and the
    // index pill would not have moved to the endpoint yet.
    await tester.pump();
    expect(find.text('Note 40 of 40'), findsOneWidget);
  });

  testWidgets('a wrap-around glides across the seam like a swipe', (
    WidgetTester tester,
  ) async {
    await pumpSlideshow(tester, manyNotes(3));
    expect(find.text('Note 1 of 3'), findsOneWidget);

    await tester.sendKeyEvent(LogicalKeyboardKey.arrowLeft);
    // A single frame: the wrap animates across the seam, so the index pill has
    // not reached the wrapped note yet (a jump would have moved it).
    await tester.pump();
    expect(find.text('Note 1 of 3'), findsOneWidget);

    await tester.pumpAndSettle();
    expect(find.text('Note 3 of 3'), findsOneWidget);
    expect(find.text('N3 - KB-3'), findsOneWidget);
  });

  testWidgets('an adjacent arrow step animates rather than jumping', (
    WidgetTester tester,
  ) async {
    await pumpSlideshow(tester, manyNotes(3), initialIndex: 1);
    expect(find.text('Note 2 of 3'), findsOneWidget);

    await tester.sendKeyEvent(LogicalKeyboardKey.arrowRight);
    // A single frame: the animated step is still in flight, so the index pill
    // has not reached the next note yet (a jump would have moved it).
    await tester.pump();
    expect(find.text('Note 2 of 3'), findsOneWidget);

    await tester.pumpAndSettle();
    expect(find.text('Note 3 of 3'), findsOneWidget);
  });

  testWidgets('arrows change nothing in a single-note collection', (
    WidgetTester tester,
  ) async {
    await pumpSlideshow(tester, manyNotes(1));
    expect(find.text('Note 1 of 1'), findsOneWidget);

    await tester.sendKeyEvent(LogicalKeyboardKey.arrowLeft);
    await tester.sendKeyEvent(LogicalKeyboardKey.arrowRight);
    await tester.pumpAndSettle();

    expect(find.text('Note 1 of 1'), findsOneWidget);
  });

  testWidgets('home on the first note changes nothing', (
    WidgetTester tester,
  ) async {
    await pumpSlideshow(tester, manyNotes(5));
    expect(find.text('Note 1 of 5'), findsOneWidget);

    await tester.sendKeyEvent(LogicalKeyboardKey.home);
    await tester.pumpAndSettle();

    expect(find.text('Note 1 of 5'), findsOneWidget);
  });

  testWidgets('end on the last note changes nothing', (
    WidgetTester tester,
  ) async {
    await pumpSlideshow(tester, manyNotes(5), initialIndex: 4);
    expect(find.text('Note 5 of 5'), findsOneWidget);

    await tester.sendKeyEvent(LogicalKeyboardKey.end);
    await tester.pumpAndSettle();

    expect(find.text('Note 5 of 5'), findsOneWidget);
  });

  testWidgets('home and end change nothing in a single-note collection', (
    WidgetTester tester,
  ) async {
    await pumpSlideshow(tester, manyNotes(1));
    expect(find.text('Note 1 of 1'), findsOneWidget);

    await tester.sendKeyEvent(LogicalKeyboardKey.home);
    await tester.sendKeyEvent(LogicalKeyboardKey.end);
    await tester.pumpAndSettle();

    expect(find.text('Note 1 of 1'), findsOneWidget);
  });

  testWidgets('end works while the Back button holds focus', (
    WidgetTester tester,
  ) async {
    await pumpSlideshow(tester, manyNotes(5));
    expect(find.text('Note 1 of 5'), findsOneWidget);

    final backFocusNode = Focus.of(tester.element(find.text('Back')));
    backFocusNode.requestFocus();
    await tester.pump();
    expect(backFocusNode.hasFocus, isTrue);

    await tester.sendKeyEvent(LogicalKeyboardKey.end);
    await tester.pumpAndSettle();

    expect(find.text('Note 5 of 5'), findsOneWidget);
  });

  testWidgets('modified home and end do nothing', (WidgetTester tester) async {
    await pumpSlideshow(tester, manyNotes(5), initialIndex: 2);
    expect(find.text('Note 3 of 5'), findsOneWidget);

    for (final modifier in const [
      LogicalKeyboardKey.controlLeft,
      LogicalKeyboardKey.metaLeft,
      LogicalKeyboardKey.altLeft,
    ]) {
      await tester.sendKeyDownEvent(modifier);
      await tester.sendKeyEvent(LogicalKeyboardKey.home);
      await tester.sendKeyEvent(LogicalKeyboardKey.end);
      await tester.sendKeyUpEvent(modifier);
      await tester.pumpAndSettle();

      expect(find.text('Note 3 of 5'), findsOneWidget);
    }
  });

  testWidgets('h and l move to the previous and next note', (
    WidgetTester tester,
  ) async {
    await pumpSlideshow(tester, manyNotes(3), initialIndex: 1);
    expect(find.text('Note 2 of 3'), findsOneWidget);

    await tester.sendKeyEvent(LogicalKeyboardKey.keyL);
    await tester.pumpAndSettle();
    expect(find.text('Note 3 of 3'), findsOneWidget);
    expect(find.text('N3 - KB-3'), findsOneWidget);

    await tester.sendKeyEvent(LogicalKeyboardKey.keyH);
    await tester.pumpAndSettle();
    expect(find.text('Note 2 of 3'), findsOneWidget);
    expect(find.text('N2 - KB-2'), findsOneWidget);
  });

  testWidgets('h and l wrap at the ends like the arrows', (
    WidgetTester tester,
  ) async {
    await pumpSlideshow(tester, manyNotes(2));
    expect(find.text('Note 1 of 2'), findsOneWidget);

    await tester.sendKeyEvent(LogicalKeyboardKey.keyH);
    await tester.pumpAndSettle();
    expect(find.text('Note 2 of 2'), findsOneWidget);

    await tester.sendKeyEvent(LogicalKeyboardKey.keyL);
    await tester.pumpAndSettle();
    expect(find.text('Note 1 of 2'), findsOneWidget);
  });

  testWidgets('j and k scroll the slide like the arrows', (
    WidgetTester tester,
  ) async {
    final notes = [
      NoteRecord.fromJson(slideNote(id: 1, denomination: 'A', withImages: true)),
    ];
    await pumpSlideshow(tester, notes, surfaceSize: const Size(420, 700));

    await tester.sendKeyEvent(LogicalKeyboardKey.keyJ);
    await tester.pumpAndSettle();
    expect(maxSlideScroll(tester), greaterThan(0));

    final scrolled = maxSlideScroll(tester);
    await tester.sendKeyEvent(LogicalKeyboardKey.keyK);
    await tester.pumpAndSettle();
    expect(maxSlideScroll(tester), lessThan(scrolled));
  });

  testWidgets('shift plus up and down does not scroll the slide', (
    WidgetTester tester,
  ) async {
    final notes = [
      NoteRecord.fromJson(slideNote(id: 1, denomination: 'A', withImages: true)),
    ];
    await pumpSlideshow(tester, notes, surfaceSize: const Size(420, 700));

    for (final key in const [
      LogicalKeyboardKey.arrowUp,
      LogicalKeyboardKey.arrowDown,
    ]) {
      await tester.sendKeyDownEvent(LogicalKeyboardKey.shiftLeft);
      await tester.sendKeyEvent(key);
      await tester.sendKeyUpEvent(LogicalKeyboardKey.shiftLeft);
      await tester.pumpAndSettle();

      expect(maxSlideScroll(tester), 0);
      expect(find.text('Image 1 of 2'), findsNothing);
    }
  });

  testWidgets('modified arrows and letters stay inert', (
    WidgetTester tester,
  ) async {
    await pumpSlideshow(tester, manyNotes(3), initialIndex: 1);
    expect(find.text('Note 2 of 3'), findsOneWidget);

    for (final modifier in const [
      LogicalKeyboardKey.controlLeft,
      LogicalKeyboardKey.metaLeft,
      LogicalKeyboardKey.altLeft,
      LogicalKeyboardKey.shiftLeft,
    ]) {
      for (final key in const [
        LogicalKeyboardKey.arrowLeft,
        LogicalKeyboardKey.arrowRight,
        LogicalKeyboardKey.arrowUp,
        LogicalKeyboardKey.arrowDown,
        LogicalKeyboardKey.keyH,
        LogicalKeyboardKey.keyL,
        LogicalKeyboardKey.keyJ,
        LogicalKeyboardKey.keyK,
      ]) {
        await tester.sendKeyDownEvent(modifier);
        await tester.sendKeyEvent(key);
        await tester.sendKeyUpEvent(modifier);
        await tester.pumpAndSettle();

        expect(find.text('Note 2 of 3'), findsOneWidget);
        expect(maxSlideScroll(tester), 0);
      }
    }
  });
}
