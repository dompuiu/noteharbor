# The table's filters are part of its card

The collection table's filter field, chips, column picker, `Reset view` and
`Add note` sit in a `.table-rail` inside `.table-shell`, above the scrollport
and outside `.table-scroll-x`, rather than in a toolbar band above the card.
This reverses the rule in `styles/components.css` that "only the table
itself is a surface": the surface now includes the table's own chrome, because
these controls describe nothing but the table. The card's top edge rises to
~14px under the page head, and the old 30px hint row disappears.

`Add note` later moved from the page head into the head of the rail's trailing
cluster. The page head keeps only the title and the collection menu; creation
now sits with the table it affects.

## Considered Options

- **Merge the filter field into the table header.** Rejected: the field would
  share the header's width budget and pan horizontally with the columns, so it
  would scroll away from the rows it filters.
- **Keep the chips row above the card and collapse overflow into a `+N` menu.**
  Rejected: the rail already wraps, and a popover would hide the active filters
  behind another click before there are enough filters to need it.
- **Move `Add note` into a table toolbar.** Initially rejected to leave the
  page-head convention alone. Adopted later: the head's hover shortcut badge was
  clipped by the screen's top edge, and the create action reads as table chrome.
  The button leads the rail's trailing cluster, so it is reached before
  `Reset view` and `Columns` while `Columns` keeps the card's right edge.

## Consequences

- The card keeps its `flex: 1 1 auto` height, so the rail's 48px (plus ~32px per
  wrapped chip line) comes out of the rows region.
- `.table-shell` now holds more than the table: the focus anchor, the rail, the
  scrollport and the floating bulk bar. The footer hint stays outside it, below
  the card.
- The rail is ordinary flow content: no sticky positioning and no scroll
  listeners, because being a sibling of the scroller is enough to keep it
  visible and still while columns pan.
- Drag autoscroll measures the scrollport's top edge rather than the shell's, so
  dragging across the rail does not scroll the rows.
- `Add note` leads the trailing cluster, then `Reset view` sits to the left of
  `Columns` and no slot reserves its width. The group grows leftwards, so
  `Columns` keeps the card's right edge and a default view shows no empty gutter
  where a control might appear.
- `Add note` uses the shared `data-shortcut` hover badge, but it opens downward.
  The rail is inside the shell's `overflow: hidden`, so the default badge above
  the button would be cropped.
- The OR/AND rule is prose in the rail while the rail has no chips, in the
  chips' own slot; the first chip replaces it. T66 superseded the earlier `?`
  popover, which sat at the rail's far edge and still claimed "No filters yet"
  over active filters.
- A card narrower than 1120px stops sharing one line between the field, the
  chips and the trailing controls: `.table-shell` is an `inline-size` query
  container and the narrow query puts the chips on a row of their own
  (`order: 2`, `flex: 1 1 100%`) while the field and the controls keep the first
  row. Without it the three competed for width, so the same six filters wrapped
  into a different, ragged shape at every width. Chips stay before the controls
  in the DOM, so `order` moves them only visually and Tab still walks chips
  first; the one cost is that focus steps down to the chip row and back up to
  `Add note`. The idle OR/AND hint takes that same row (same `order`/`flex`) and
  the field is a fixed 400px, so the rail has one narrow shape at every width
  and in both filter states: the hint's length never sets the primary control's
  width, the trailing cluster never floats alone beside a half-empty line, and
  the rail is 49px above the breakpoint and 81px below it, whether or not a chip
  exists (the hint's 24px row is the chip line's own height).
- A connector and its field label travel with the chip they introduce: one
  `.table-filter-unit` per chip, so a wrapped line may start with
  `and Company PM` or `or 29` but never ends on a bare connector. One chip per
  unit is also what lets a long run of ORed values wrap between chips; as a
  single nowrap facet it ran past the chip block and under the trailing controls
  at ~1400px.
- The rail is part of the table's keyboard contract, not a separate key scope.
  `isScreenChromeTarget` treats focus inside `.table-rail` as table chrome, so
  Escape on `Add note`, `Columns`, `Reset view`, a chip or the filter field
  still clears the selection or filters, and the arrow keys still walk the rows.
  This preserves the behaviour those controls had in the toolbar band above the
  card.

## Superseded in part (T135)

The horizontal-query bullet above no longer holds. The rail does not switch the
chips to a row of their own at a container breakpoint: the chips start on the
filter field's line and stay there for as long as every condition fits whole.
The first condition that would need a `+N` beside the field sends them to a
full-width row of their own, where the count is only used if that row cannot
hold them either — the count belongs where there is room to name what it hides.
A lone condition never needs a count, so it stays inline and truncates. The
verdict comes from the measured budget in `lib/table-filter-chips.ts` (the
field's 400px basis plus the measured trailing cluster and the two gaps) and
the same `filterChipUnits` list the rail renders. The rail is a grid —
`field chips actions` — so that verdict switches the template to `field
actions` over `chips chips` and the view controls keep the field's line; a
flex wrap would have pushed the controls down first. The one-line rule stands
in either placement, with `+N` carrying the rest, so the rail is 49px with the
chips inline and 81px when they take their own row. The 1120px shape rule and
its
`order`-based pairing with the idle hint are gone; the hint itself is back in
the chips' cell, one line, truncating instead of growing the rail. The page head
is the collection's title and menu again, outside the card; the rail carries the
view's controls.
