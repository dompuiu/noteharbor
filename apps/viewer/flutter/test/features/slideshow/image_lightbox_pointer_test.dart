import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/gestures.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:note_harbor_viewer/features/slideshow/image_lightbox.dart';
import 'package:note_harbor_viewer/models/note_record.dart';

void main() {
  const imagePath = 'noteharbor-pointer-test.png';

  NoteRecord pointerNote({required int id, String issueDate = ''}) {
    return NoteRecord.fromJson(<String, dynamic>{
      'id': id,
      'displayOrder': id,
      'denomination': 'Test',
      'issueDate': issueDate,
      'catalogNumber': 'KB-$id',
      'gradingCompany': '',
      'grade': '',
      'watermark': '',
      'serial': '',
      'url': '',
      'notes': '',
      'scrapeStatus': 'done',
      'scrapeError': '',
      'tags': <dynamic>[],
      'images': <dynamic>[
        <String, dynamic>{
          'type': 'front',
          'variant': 'full',
          'filePath': imagePath,
        },
      ],
      'scrapedData': null,
    });
  }

  /// Seeds the image cache with a large in-memory image so the zoomable page
  /// resolves without touching disk (mirrors the zoom tests).
  Future<void> seedLargeImage(WidgetTester tester) async {
    final image = await tester.runAsync(() => _solidImage(1600, 1000));
    PaintingBinding.instance.imageCache.putIfAbsent(
      FileImage(File(imagePath)),
      () => OneFrameImageStreamCompleter(
        Future<ImageInfo>.value(ImageInfo(image: image!)),
      ),
    );
  }

  Future<void> pumpLightbox(
    WidgetTester tester, {
    required int count,
    int initialIndex = 0,
    String issueDate = '',
  }) async {
    tester.view.physicalSize = const Size(800, 600);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);

    await seedLargeImage(tester);

    final notes = [
      for (var id = 1; id <= count; id++)
        pointerNote(id: id, issueDate: issueDate),
    ];
    final items = <ImageSequenceItem>[
      for (var index = 0; index < notes.length; index++)
        ImageSequenceItem(
          note: notes[index],
          image: notes[index].fullFor('front'),
          face: 'front',
          notePosition: index + 1,
          noteTotal: notes.length,
        ),
    ];

    await tester.pumpWidget(
      MaterialApp(
        home: _LightboxLauncher(items: items, initialIndex: initialIndex),
      ),
    );
    await tester.tap(find.text('open'));
    await tester.pumpAndSettle();
  }

  Future<void> mouseDrag(WidgetTester tester, Offset delta) async {
    // [tester.drag] splits the movement into a slop-crossing move plus the
    // remainder. A single move would be swallowed as the drag's start
    // ([DragStartBehavior.start]) and never page.
    await tester.drag(
      find.byType(PageView),
      delta,
      kind: PointerDeviceKind.mouse,
    );
    await tester.pumpAndSettle();
  }

  testWidgets('a mouse drag left and right pages between images', (
    WidgetTester tester,
  ) async {
    await pumpLightbox(tester, count: 3, initialIndex: 1);
    expect(find.text('Image 2 of 3'), findsOneWidget);

    await mouseDrag(tester, const Offset(-600, 0));
    expect(find.text('Image 3 of 3'), findsOneWidget);
    expect(find.text('TEST - KB-3'), findsOneWidget);

    await mouseDrag(tester, const Offset(600, 0));
    expect(find.text('Image 2 of 3'), findsOneWidget);
    expect(find.text('TEST - KB-2'), findsOneWidget);
  });

  testWidgets('a rightward mouse drag wraps from the first to the last image', (
    WidgetTester tester,
  ) async {
    await pumpLightbox(tester, count: 3);
    expect(find.text('Image 1 of 3'), findsOneWidget);

    await mouseDrag(tester, const Offset(600, 0));

    expect(find.text('Image 3 of 3'), findsOneWidget);
    expect(find.text('TEST - KB-3'), findsOneWidget);
  });

  testWidgets('a leftward mouse drag wraps from the last to the first image', (
    WidgetTester tester,
  ) async {
    await pumpLightbox(tester, count: 3, initialIndex: 2);
    expect(find.text('Image 3 of 3'), findsOneWidget);

    await mouseDrag(tester, const Offset(-600, 0));

    expect(find.text('Image 1 of 3'), findsOneWidget);
    expect(find.text('TEST - KB-1'), findsOneWidget);
  });

  testWidgets('a touch swipe wraps at both ends', (WidgetTester tester) async {
    await pumpLightbox(tester, count: 3);
    expect(find.text('Image 1 of 3'), findsOneWidget);

    await tester.drag(find.byType(PageView), const Offset(600, 0));
    await tester.pumpAndSettle();
    expect(find.text('Image 3 of 3'), findsOneWidget);

    await tester.drag(find.byType(PageView), const Offset(-600, 0));
    await tester.pumpAndSettle();
    expect(find.text('Image 1 of 3'), findsOneWidget);
  });

  testWidgets('the header shows the note date beneath the title', (
    WidgetTester tester,
  ) async {
    await pumpLightbox(tester, count: 1, issueDate: '1966');

    expect(find.text('TEST - KB-1'), findsOneWidget);
    expect(find.text('1966'), findsOneWidget);
  });

  testWidgets('the header omits the date line when the note has no date', (
    WidgetTester tester,
  ) async {
    await pumpLightbox(tester, count: 1);

    expect(find.text('TEST - KB-1'), findsOneWidget);
    expect(find.text('1966'), findsNothing);
  });
}

Future<ui.Image> _solidImage(int width, int height) async {
  final recorder = ui.PictureRecorder();
  final canvas = ui.Canvas(recorder);
  canvas.drawRect(
    ui.Rect.fromLTWH(0, 0, width.toDouble(), height.toDouble()),
    ui.Paint()..color = const ui.Color(0xFF3366AA),
  );
  final picture = recorder.endRecording();
  return picture.toImage(width, height);
}

class _LightboxLauncher extends StatelessWidget {
  const _LightboxLauncher({required this.items, this.initialIndex = 0});

  final List<ImageSequenceItem> items;
  final int initialIndex;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: Center(
        child: ElevatedButton(
          onPressed: () => Navigator.of(context).push(
            MaterialPageRoute<int>(
              builder: (_) =>
                  ImageLightbox(items: items, initialIndex: initialIndex),
            ),
          ),
          child: const Text('open'),
        ),
      ),
    );
  }
}
