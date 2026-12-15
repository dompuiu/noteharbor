import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';

import '../../app/viewer_palette.dart';
import '../../utils/reveal_in_folder.dart';
import 'slideshow_room_style.dart';

/// Enter, numpad Enter and Space activate a custom button like a real one; a
/// held key must not fire again on every repeat.
KeyEventResult activateOnEnterOrSpace(KeyEvent event, VoidCallback onActivate) {
  if (event is! KeyDownEvent) return KeyEventResult.ignored;
  final key = event.logicalKey;
  if (key == LogicalKeyboardKey.enter ||
      key == LogicalKeyboardKey.numpadEnter ||
      key == LogicalKeyboardKey.space) {
    onActivate();
    return KeyEventResult.handled;
  }
  return KeyEventResult.ignored;
}

/// A tappable control that tracks hover and focus, handles Enter and Space,
/// and paints [AccentFocusRing] when focused.
class HoverFocusControl extends StatefulWidget {
  const HoverFocusControl({
    required this.semanticsLabel,
    required this.onTap,
    required this.debugLabel,
    required this.padding,
    required this.decoration,
    required this.ringRadius,
    required this.ringKey,
    required this.child,
    super.key,
  });

  final String semanticsLabel;
  final VoidCallback onTap;
  final String debugLabel;
  final EdgeInsetsGeometry padding;
  final Decoration Function(bool focused, bool hovered) decoration;
  final double ringRadius;
  final Key ringKey;
  final Widget child;

  @override
  State<HoverFocusControl> createState() => _HoverFocusControlState();
}

class _HoverFocusControlState extends State<HoverFocusControl> {
  late final FocusNode _focusNode;
  bool _hovered = false;

  @override
  void initState() {
    super.initState();
    _focusNode = FocusNode(debugLabel: widget.debugLabel);
  }

  KeyEventResult _handleKey(FocusNode _, KeyEvent event) =>
      activateOnEnterOrSpace(event, widget.onTap);

  void _activate() {
    _focusNode.requestFocus();
    widget.onTap();
  }

  @override
  void dispose() {
    _focusNode.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final focused = _focusNode.hasPrimaryFocus;
    return Semantics(
      container: true,
      button: true,
      label: widget.semanticsLabel,
      onTap: widget.onTap,
      excludeSemantics: true,
      child: Focus(
        focusNode: _focusNode,
        onFocusChange: (_) {
          if (mounted) setState(() {});
        },
        onKeyEvent: _handleKey,
        child: MouseRegion(
          cursor: SystemMouseCursors.click,
          onEnter: (_) => setState(() => _hovered = true),
          onExit: (_) => setState(() => _hovered = false),
          child: GestureDetector(
            behavior: HitTestBehavior.opaque,
            onTap: _activate,
            child: Stack(
              clipBehavior: Clip.none,
              children: [
                AnimatedContainer(
                  duration: const Duration(milliseconds: 150),
                  curve: Curves.easeOut,
                  padding: widget.padding,
                  decoration: widget.decoration(focused, _hovered),
                  child: widget.child,
                ),
                if (focused)
                  AccentFocusRing(
                    key: widget.ringKey,
                    radius: widget.ringRadius,
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// Opens [path] with [revealFolder] and reports a refusal instead of leaving
/// the tap doing nothing.
void revealInFolderWithFeedback(
  BuildContext context,
  RevealFolder revealFolder,
  String path,
) {
  revealFolder(path).then((revealed) {
    if (!revealed && context.mounted) {
      ScaffoldMessenger.maybeOf(context)?.showSnackBar(
        const SnackBar(content: Text('Could not open the image folder.')),
      );
    }
  });
}

/// The failed plate's and the Image popover's one action. It is its own focus
/// stop and button so Tab reaches it and Enter or Space work even though it
/// sits over a mat.
class RevealInFolderButton extends StatelessWidget {
  const RevealInFolderButton({required this.onPressed, super.key});

  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    // Hover and focus share one state: the action wears the red wash and edge
    // so it reads as a button rather than a static chip.
    return HoverFocusControl(
      semanticsLabel: 'Reveal in folder',
      onTap: onPressed,
      debugLabel: 'revealInFolder',
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
      decoration: (focused, hovered) {
        final highlighted = hovered || focused;
        return plateOverlayDecoration(
          borderColor: highlighted
              ? ViewerPalette.accent
              : ViewerPalette.borderSoft,
          color: highlighted
              ? Color.alphaBlend(
                  ViewerPalette.accentSoft,
                  ViewerPalette.roomSurface.withValues(alpha: 0.94),
                )
              : null,
        );
      },
      ringRadius: ViewerPalette.radiusSm,
      ringKey: const ValueKey('revealFocusRing'),
      child: const Text(
        'Reveal in folder',
        style: TextStyle(
          fontFamily: 'Inter',
          color: ViewerPalette.roomAccent,
          fontSize: 12,
          fontWeight: FontWeight.w600,
        ),
      ),
    );
  }
}

/// A 2px accent ring sitting 4px outside a control; paint only, so focusing
/// never changes the control's size.
class AccentFocusRing extends StatelessWidget {
  const AccentFocusRing({required this.radius, super.key});

  final double radius;

  @override
  Widget build(BuildContext context) {
    return Positioned.fill(
      left: -4,
      top: -4,
      right: -4,
      bottom: -4,
      child: IgnorePointer(
        child: DecoratedBox(
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(radius + 4),
            border: Border.all(color: ViewerPalette.accent, width: 2),
          ),
        ),
      ),
    );
  }
}
