export 'last_collection_store_stub.dart'
    if (dart.library.io) 'last_collection_store_io.dart';

/// The last collection the user had selected, for restoring it on startup,
/// together with the sort columns remembered for each scope.
///
/// Both parts of the collection are persisted because archive re-imports
/// churn collection IDs (collections are deleted and re-inserted by name): the
/// ID wins when it still exists, otherwise the name is matched
/// case-insensitively.
///
/// [allCollections] records whether the Viewer was showing All notes, stored
/// beside the collection so the scope survives a restart. It defaults to
/// false, so files written before the flag existed still load.
///
/// [collectionSortKeys] maps a collection name to the sort column last picked
/// for it, and [allNotesSortKey] holds the column for All notes. Names keep
/// the preferences across archive re-imports that churn IDs; missing entries
/// mean a scope still opens on its default sort.
class LastCollectionSelection {
  const LastCollectionSelection({
    this.collectionId,
    this.collectionName,
    this.allCollections = false,
    this.collectionSortKeys = const <String, String>{},
    this.allNotesSortKey,
  });

  final int? collectionId;
  final String? collectionName;
  final bool allCollections;
  final Map<String, String> collectionSortKeys;
  final String? allNotesSortKey;

  bool get isEmpty =>
      !allCollections &&
      collectionId == null &&
      (collectionName == null || collectionName!.trim().isEmpty) &&
      collectionSortKeys.isEmpty &&
      allNotesSortKey == null;

  /// Reads the stored shape. A missing or non-boolean [allCollections] means
  /// off, so state files written before the flag existed keep working.
  /// Malformed sort preferences are dropped instead of failing the load.
  factory LastCollectionSelection.fromJson(Map<String, dynamic> json) {
    final rawId = json['lastCollectionId'];
    final rawName = json['lastCollectionName'];
    final id = rawId is num ? rawId.toInt() : null;
    final name = rawName == null ? null : '$rawName'.trim();

    final sortKeys = <String, String>{};
    final rawSortKeys = json['collectionSortKeys'];
    if (rawSortKeys is Map) {
      for (final entry in rawSortKeys.entries) {
        final key = '${entry.key}'.trim();
        final value = entry.value;
        if (key.isEmpty || value is! String) {
          continue;
        }
        final sortKey = value.trim();
        if (sortKey.isNotEmpty) {
          sortKeys[key] = sortKey;
        }
      }
    }

    final rawAllNotesSortKey = json['allNotesSortKey'];
    final allNotesSortKey = rawAllNotesSortKey is String
        ? rawAllNotesSortKey.trim()
        : null;

    return LastCollectionSelection(
      collectionId: id != null && id > 0 ? id : null,
      collectionName: name == null || name.isEmpty ? null : name,
      allCollections: json['allCollections'] == true,
      collectionSortKeys: Map.unmodifiable(sortKeys),
      allNotesSortKey: allNotesSortKey == null || allNotesSortKey.isEmpty
          ? null
          : allNotesSortKey,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'lastCollectionId': collectionId,
      'lastCollectionName': collectionName,
      'allCollections': allCollections,
      'collectionSortKeys': collectionSortKeys,
      'allNotesSortKey': allNotesSortKey,
    };
  }
}

/// Reads and writes the last selected collection.
///
/// The io implementation stores a small JSON file; the web stub is a no-op.
abstract class LastCollectionStore {
  Future<LastCollectionSelection?> load();

  Future<void> save(LastCollectionSelection selection);

  Future<void> clear();
}
