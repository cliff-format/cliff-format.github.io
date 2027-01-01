# CLIFF website style guide

CLIFF uses [Lens Glass](#lens-glass) for controls and panels.
Use one shared glass surface for each group of controls. Keep reading surfaces
quiet, and use a visible focus indicator for interactive elements. The surface
hierarchy draws on [Meet Liquid Glass](https://developer.apple.com/videos/play/wwdc2025/219/)
and [Material 3 elevation](https://developer.android.com/develop/ui/compose/designsystems/material3#elevation).

## Preview and reuse controls

Run `pnpm dev` and open [the UI reference](http://localhost:4321/ui/) or
[its English version](http://localhost:4321/en/ui/). Use the theme control
or press T. Test keyboard focus, hover, press, disabled and selected states.
On narrow screens, use the buttons for the chapter list and page outline.
Open **View code** and copy a complete example. The `@/` alias resolves to
`src/` from any page.

Group basic controls by component. Show size, tone, orientation and state
as variants. Put complete workflows and page-specific layouts in
[composite examples](http://localhost:4321/en/ui/#patterns). The final
sections cover design tokens, typography and glass optics.

The examples in [src/dev/examples](../src/dev/examples/) import production
components. Each preview reads the same file as text to show its source.
Register new examples in [Reference.astro](../src/dev/Reference.astro).
Keep specimen layout in `reference.css`. Put control geometry, interaction
states and accessibility rules in the shared stylesheets. For example,
use [CopyButton](../src/components/ui/CopyButton.astro) for both a command
and an icon tile. Pass a label and value. An optional slot adds a caption.
Use the shared clipboard feedback and keep the caption visible after copying.

The development server omits inspector annotations by default. Set
`CLIFF_TOOLBAR=1` before starting it to use the Astro inspector. Benchmark
with the same toolbar setting across runs. Run `pnpm test:ui` with the
development server running. The production checks verify that both
catalog paths are absent.

### Additional controls

Use the following examples to try the controls with a keyboard, pointer or
touchscreen. Open **View code** for the Astro imports and markup.

| Section | Controls and behavior |
| --- | --- |
| [Input and selection](http://localhost:4321/en/ui/#inputs) | Use `NumberField` with `stepper` for bounded numeric input. `PasswordField` toggles visibility. `FileUpload` exposes a native file input for selection and drag and drop. The preview keeps files local. |
| [Input and selection](http://localhost:4321/en/ui/#inputs) | `Segmented` and `Rating` use radio groups. Give each group a unique name. `RangeSlider` submits two values in lower and upper order. `ComboBox` filters editable text or submits one value per selection with `multiple`. |
| [Date, time and color](http://localhost:4321/en/ui/#pickers) | `Calendar` and `DatePicker` use local dates in `YYYY-MM-DD` format. Move by day or week with the arrow keys. Use Page Up or Page Down to change months and hold Shift to change years. `TimePicker` uses 24-hour `HH:mm`. `ColorPicker` accepts six-digit hex colors with a leading `#`. |
| [Navigation and layout](http://localhost:4321/en/ui/#structure) | Use `<Steps standalone />` for individual glass markers on the page and `<Steps />` for inset markers inside a card. Listen for `page-change` on `Pagination` (one-based page), `step-change` on `Steps` (zero-based index) and `split-change` on `SplitPane` (percentage). Read the new number from `event.detail`. Use `TreeMenu` for nested links, `Accordion` for collapsible content and `Divider` for visual groups. |
| [Menus and drawers](http://localhost:4321/en/ui/#overlays) | Give each `Popover` a unique ID. Set the trigger's `popovertarget` to that ID. Open `ContextMenu` by right-clicking, tapping or activating its button. Listen for `menu-select` to read the selected value. Open `Drawer` with `command="show-modal"` and `commandfor`. |
| [Data display](http://localhost:4321/en/ui/#display-kit) | Use `Badge` for counts or states, `Tag` for categories, `Avatar` for a person, and `Keycap` for a key. Replace `Skeleton` with the loaded content or an `EmptyState`. |
| [Control states](http://localhost:4321/en/ui/#variants) | Use `ButtonGroup` to group actions, `ToggleButton` for a persistent on/off choice and `SplitButton` for a primary link with secondary destinations. Set `mixed` on a checkbox for partial selection and `showValue` on a slider to display its current value. |

Place popovers, drawers and controls that open their own popovers outside
glass cards. `ControlSurface` uses a pane on the page and a recessed surface
inside a card. Keep controls that share a surface in the same slot.

## Color roles

Choose the role before choosing the hue. The shared palette in
`src/styles/graphite.css` pairs foreground colors with their surfaces in both
themes. Start with [Material 3 color roles](https://developer.android.com/design/ui/mobile/guides/styles/color).
Use the [Material Web button demo](https://material-web.dev/components/button/)
to compare the emphasis of filled, tonal, and text actions.

| User task | Color treatment | Other cues |
| --- | --- | --- |
| Read or use a utility | Keep the canvas, glass, toolbar, and inactive tabs neutral. Use `--text` for labels and `--muted` for supporting text. | Use clear labels and consistent button shapes. Reserve disabled behavior for unavailable actions. |
| Start using CLIFF | Pair the green fill on **Quick start** with `--on-brand` text. Use neutral glass with `--accent-text` for **Try CLIFF** and its replay state. | Keep the directional arrow on the primary action and the green download icon on the sample link. |
| Find the current location | Use `--accent-text` for the current page and `--focus` for keyboard focus. | Set `aria-current`. Use a raised clear lens with a highlight and cast shadow. Keep the focus ring independent of the lens. |
| Answer a question | Give all choices the same neutral surface and label color. Highlight the current field in sky blue. Keep later placeholders muted. | Mark the field with a dashed outline and a line marker. Show the step number. |
| Check an answer | Use green for confirmation and `--error` for a mistake. | Announce feedback through the status region. Strike through the incorrect value and give a hint. |
| Read a code example | Use blue for keys, orange for quoted strings, violet for the header, sections, and identifiers, and green for translation status. | Keep punctuation and plain values neutral. Preserve quotation marks, brackets, and field names. |
| Compare measurements | Give peer metrics the same color. Highlight the CLIFF series with a solid green bar. | Include the format and value on each row. Use numbers to show the order of workflow steps. |
| Read documentation or a post | Use neutral headings and body text, sky blue for links, and teal for inline code and tags. | Underline prose links. Give tags a leading `#` and keep code in a monospaced font. |
| Choose a library | Keep the original SVG colors in both themes. Use neutral glass for all cards. | Label each card with its library and show an arrow. |
| Recognize an aside | Use the theme accent for quotes, blue for notes, lime for tips, purple for important information, orange for warnings, and red for cautions. | Tint the left edge of the glass. Include an icon and a title for each callout. |
| Search | Keep magnifiers neutral until focus turns them green. Use the same green for the field and result focus rings. Show matches in teal and errors in the error color. | Underline matches, preserve high-contrast focus outlines, and announce search status. |

Use neutral glass by default. Reserve brand-colored glass for the primary
action on a landing page. Keep the footer,
article cards, code panes, and search dialog neutral. Give raised controls
a bright upper edge, a short contact shadow, and a softer shadow below.
Keep keyboard focus and high-contrast outlines visible.

Use the native 400 weight of Smiley Sans in both themes.
Synthesized bold can close the spaces between strokes in small Chinese labels.

| Theme | Target green and solid fallback | Text and icons |
| --- | --- | --- |
| Light | Deep green `#007536` | White `#FFFFFF` |
| Dark | CLIFF green `#00C853` | Near black `#101112` |

Follow the [Fluent button guidance](https://fluent2.microsoft.design/components/web/react/core/button/usage)
for groups of equally important actions. A colored answer before selection
can suggest that it's correct. In the player illustration, tint the key only
when the translated label appears.

### Gradients and contrast

Use the green, teal, and sky blue transition from the CLIFF Localization Suite
artwork for display words, code dividers, reading progress, and illustrations.
Use the same syntax roles for the homepage editor and Shiki code samples.
In the localized hero titles, surround the words to emphasize
with paired asterisks, as in `is the *format*.`. Keep punctuation outside
the markers.
Keep state indicators, button labels, code, and data bars solid.

Check the rendered text against the backdrop at both ends and along each
gradient. Target [4.5:1 for normal text and 3:1 for large text](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html).
Check [essential control and state cues at 3:1](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)
against adjacent colors. Test with the keyboard, increased contrast, and
forced colors. Verify that the titles remain readable and that users can
[identify each state without color](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html).

## Component selection

| Use case | Component | Guidance |
| --- | --- | --- |
| Content and examples | `ui/Card.astro` | Give the group one glass surface. |
| Heading | `ui/Heading.astro` | Set the semantic level with `as`. Use `display`, `heading`, or `title` for size. Keep one `h1` per page. |
| Button | `ui/Button.astro` | Choose `size="md"` (44 px, R20) or `size="lg"` (48 px, R24). Set `tone="brand"` for emphasis. The default tone is neutral. |
| Button content | `ui/Button.astro` and `ui/Action.astro` | Pass `href` for a link. Otherwise, Button renders a native button. Supply `aria-label` with `iconOnly`. Action presets the large size for calls to action. |
| Copy and share | `ui/CopyButton.astro`, `ui/Command.astro` and `ui/CopyLink.astro` | Use a copy button for arbitrary text, a command for a shell example or a copy link for the current URL. |
| Fields | `ui/Field.astro` and `ui/FieldChip.astro` | Put a native input or textarea in a labeled field. Use chips for read-only values. |
| Single selection | `ui/SelectField.astro` | Pass `label` and `options`. Use strings or objects with a `value`, localized `label` and optional `disabled` flag. The field owns the native select, arrow and check marks. |
| Choices | `ui/Choice.astro` | Give radio buttons a shared `name`. Use `kind="checkbox"` for independent selections and `kind="switch"` for an on/off setting. |
| Slider | `ui/Slider.astro` | Supply a label and pass `min`, `max`, `step`, and `value` to the native range input. |
| Reading controls | `ui/Pager.astro` and `ui/ReadingProgress.astro` | Supply the adjacent destinations. Place one progress indicator above the article. |
| Tooltip | `ui/Tooltip.astro` | Give the trigger an accessible name. Set its `aria-describedby` to the tooltip ID. Keep the text short and noninteractive. |
| Notification | `ui/Toast.astro` | Connect a button with `popovertarget`. Set `duration` in milliseconds or use zero for manual dismissal. |
| Dialog | `ui/Dialog.astro` | Use `commandfor` with `command="show-modal"`. Handle the dialog's `close` event and proceed only when `returnValue` is `confirm`. |
| Loading indicator | `ui/Spinner.astro` | Supply a localized label. Use `hideLabel` when nearby text already describes the action. |
| Task progress | `ui/Progress.astro` | Pass `value` and a positive `max` (default 100). Omit `value` when the amount of work is unknown. |
| SDK link | `content/SdkCard.astro` | Pass the documentation entry to resolve the label, logo and versioned URL. |
| Navigation card | `GlassCardLink.astro` | Set `href` on the card and keep the content to text and icons. |
| Menu | `ui/Dropdown.astro` | Supply a unique `id`, an accessible `label`, the `current` value, and `options`. |
| Version switcher | `content/DocsNavigation.astro` | Place one `TrackLens` over the scale and use native links for version choices. |
| Tab bars | `ui/Tabs.astro` | Pass links in `items` and the active URL in `current`. Use the horizontal default or set `orientation="vertical"`. Use `VerticalTabs` for directories with custom lists. |
| Mobile documentation drawer | `ui/DocsDrawer.astro` | Reuse the live documentation navigation and outline in native dialogs. |
| Search | `SearchDialog.astro`, `ui/SearchTrigger.astro`, and `ui/SearchField.astro` | Use one dialog per page and open it with `data-search-open`. Scope documentation search to the active version. |
| Markdown | `content/prose.ts` and `content/Callout.astro` | Share code blocks, tables, and quotes across guides and articles. Choose `note`, `tip`, `important`, `warning`, or `caution` for callouts. |

The SDK cards use the [JSConf community mark](https://github.com/voodootikigod/logo.js),
the [Python Software Foundation logo](https://www.python.org/community/logos/),
and the [.NET logo](https://github.com/dotnet/brand/tree/main/logo).
Keep the SVGs in `public/logos` and preserve their aspect ratios.

### One glass surface per control group

Use the same control on the page or inside a `Card`. Astro renders a
standalone glass control with its own lens. Inside a pane, the control
keeps its tint and highlights and shares the outer lens. When building a
reusable glass control, set `control` on its `LensGlass` wrapper.
Keep full panes separate.

Alternate finishes once. Put a recessed button directly on glass. Inside
a recessed field, give the button a glass finish and share the outer
pane's optics. Stop at glass → recess → glass. Keep neighboring controls
on separate surfaces. `ControlSurface` passes its placement to `Button`
through the slot, including the stepper and password visibility controls.

In light mode, use the page color beneath the neutral glass tint for
buttons and thumbs inside a recess. This keeps a green rail from showing
through the thumb. Use the standalone reflection and shadow with a soft
contact shadow to keep the edge visible. Leave color picker lenses clear
so the underlying color remains visible. Use a rounded square for the
two-dimensional picker and rectangular thumbs for the individual axes.

Inside a card, `Button` uses a translucent fill. Run a soft reflection around
the inner edge, including the corners. In dark mode, shade the reflection
along the top and left so the upper lip looks darker than the center.
Keep the brightest reflection on the lower right. Give brand buttons a
stronger highlight and a distinct green edge without a border.
On hover, keep the brand color, fade out the recess, and fade in a soft
tint. On press, remove the hover tint and deepen the recess with a wider
inner shadow and a brighter lower curve. Lower the label and icon together
by 1.5 px over 120 ms. Ease them back over 210 ms on release. Keep the hit
area and card filter fixed. Skip the movement when the user prefers reduced
motion.

Give standalone disabled buttons and fields a translucent frosted finish
with fine grain. Inside a card, draw a thin etched outline around disabled
controls. Leave the center clear so the card's glass shows through.

Standalone fields, search fields, field chips, and command controls use
their own Lens Glass surfaces. Inside a card, give these controls a
recessed finish and share the card's optics.
To compare the two placements in the UI reference, add `placement="both"` to
`Example` and give each instance its own element IDs and radio group names.

### Selection and adjustment

Keep the label outside the glass tile and make the whole label clickable.
Scale the tool button’s continuous corners (20 px radius at 44 px high)
to each tile, thumb, track, recess, and skeleton bar. Use each bar's own
height to calculate its radius. Keep straight sides. On hover,
use the shared pointer highlight. Keep the glass at its original size on
hover, press, drag, and release. Let the thumb follow small vertical pulls
and resist horizontal pulls past either end, as on the version scale.
Release the thumb to settle it back onto the track. Only horizontal
movement changes the value. Use `transform` for the thumb's position along
the rail and `translate` for the temporary pull. This keeps the rail geometry
stable throughout the gesture.

For `SplitPane`, keep the column resize cursor while the separator holds
pointer capture, including when the pointer leaves the handle. Clear
`data-split-resize` on `lostpointercapture` so cancellation also restores the
cursor. Check the [cursor examples](http://localhost:4321/en/ui/#cursors)
and drag a real separator in [Navigation and layout](http://localhost:4321/en/ui/#structure).

Give each standalone radio a flat outline. Leave the center empty until
selection, then show a green glass tile inside the outline. Use a single
clear glass tile for a standalone checkbox and tint the whole tile when
selected. Inside a card, leave the radio recess empty until selection and
keep a clear tile in each checkbox recess. Tint the inner tile on selection.
Use the brand glass filter and leave the tiles free of icons.

Use the horizontal tab lens for `Segmented`. Hover moves the lens without
changing the submitted value. Inside a recess, keep the lens centered
vertically and stop at the first and last segments. Keep the full glass
inside the recess throughout the drag and release animation.
Use a sliding recess for single-select lists, split button links,
and context menus. For multiple selections, keep the recesses in place
and join adjacent selections. Give each standalone rating star a clear
glass face and tint selected stars green. Inside a card, replace each
selected star's recess with a flat green star of the same size.

Give hours and minutes separate recessed tracks. Click a number or drag
the lens to select it. Hold the lens near an edge to scroll through the
numbers. Center the selected number on release.

Keep the moving glass thumb neutral. On the page, use the same acrylic as
the tab bar. Inside a card, enclose the thumb in a button recess. A switch
tints the entire rail or recess when on. A slider fills the rail up to the
thumb. When a slider has an explicit numeric step, mark only the interior
stops on its acrylic rail. Inside a card, use a flat two-color line without
shadows or gradients in the recess. For disabled controls, frost only the standalone glass tile
or thumb. Keep the acrylic rail and its fill unchanged. Inside cards, use
the etched outline of disabled buttons. Keep the thumb in place to show
the value.

### Standalone controls

Place the following controls directly on the page. The UI reference marks
each example with `placement="standalone"` and a warning. Rendering these
controls inside a glass card raises a build error.

| Example | Components |
| --- | --- |
| Horizontal and vertical tab bars | `Tabs` |
| Glass card | `Card` |
| Language menu | `Dropdown` |
| Blog tags and search | `BlogTools`, `Tabs` with `wrap`, and `SearchTrigger` |
| Documentation navigation and version switcher | `DocsNavigation` |
| Breadcrumbs and pagination | `Breadcrumbs` and `Pager` |
| SDK links | `SdkCard` |
| Floating feedback | `Tooltip`, `Toast` and `Dialog`. Render these outside cards so each overlay has its own glass. |

The site header, section navigation and blog tags share horizontal `Tabs`.
Use `variant="header"` for the site header. Enable `wrap` for tag lists
that can span multiple rows. The editable
`SearchField` supports both placements, including the search dialog. Use
the same placeholder colors for search and text fields. Switch from
`--muted` to `--text-2` on focus to keep text legible over the tinted fill.

### Card content

| Card content | Treatment |
| --- | --- |
| Text, icons, step numbers, and validation | Place them directly on the surface. Use the icon and text from `ValidationStatus` for feedback. |
| Examples, fields, and inputs | Use `data-surface="inset"` for a neutral fill, continuous corners, a 1 px stroke, and a soft inner edge. |
| Navigation within the card | Use native links with visible focus rings. Distinguish them with text, icons, dividers, or a localized tint. |
| Illustrated player key | Use `data-surface="solid"` for an opaque key with a darker lower edge. |

Code blocks, tables, quotes, and callouts use a 24 px glass radius. Use the
theme's `--accent-text` green for quotes. Paint the 4 px accent on the glass
surface and taper it halfway around the two left corners. If a quote
or callout already contains a glass component, use a left border and spacing
for the outer treatment. Keep inline code and list markers flat. Use the
compact recessed style for keyboard hints inside glass. On the page, give
each key its own glass surface. Apply the same placement rule to badges
and tags. Keep the remove icon flat and turn it red on hover.

Use `--panel-head` for code toolbars, file headers, table headers, and scrollbar backgrounds.
Use `--well` for code, file trees, and data rows. Keep the body darker than
the header in both themes, including when syntax highlighting sets an
inline background. Give the first table column 2 rem of start padding and the
header 1.5 rem of top padding to keep text clear of the rim.

The homepage's final call to action groups the documentation and repository
links on one brand-green card. On wide screens, place the links beside the
copy. At 680 px and below, put the links side by side across the card's
bottom. Darken the deep green on hover and lighten the bright green.
Underline the active link and move its arrow when motion is enabled.

```astro
<Card>
  <div class="cta-links">
    <a href={docsUrl}>{docsLabel}</a>
    <a href={repoUrl}>{repoLabel}</a>
  </div>
</Card>
```

The footer's install command uses an opaque recess. Render the footer backdrop
and its contents as siblings so the copy button in the command well has no
glass ancestor.

`LensGlass` checks rendered slot content for nested glass during development
and builds. Run `pnpm test:browser` against the preview and check hover,
press, and keyboard focus in both themes.

## Navigation and reading

The homepage and blog place the main navigation at the center of a split
header. The documentation header puts search in the same position. Share
`--head-bar` and `--head-pad` across headers. Standalone tools use `GlassTool`.

The language button uses a globe icon. When space permits, its shared glass
expands down and left from the upper-right corner. The documentation search
field can give up width while the menu is open. On narrow screens, the same
popover and options open below the button in a detached pane.

Outside a header, the dropdown measures the space from the left edge of
its container to the right edge of the trigger. Reserve 13 rem for the
expanding glass. The [navigation examples](http://localhost:4321/en/ui/#navigation)
show both layouts. Hover over a globe or press Enter to open the menu.

Keep one glass surface behind the options. In the expanding layout,
`.dropdown-pane` paints the glass. Hide the glass layers on `.lang-sheet`,
including its `::before` lens. In the detached layout, let `.lang-sheet`
paint its own glass and keep the trigger at its original size.

Move the recessed highlight directly between options. When the pointer
leaves the list, return the highlight to the focused or selected option.
Use [the shared menu handlers](../src/scripts/language-menu.ts) for
pointer and keyboard alignment. Measure the trigger before opening and
update its position when the viewport or container changes.

Use the shared [Dialog](../src/components/ui/Dialog.astro) for language
suggestions. Set its language and text direction to the suggested locale.
Keep the current language selected by default. Distinguish an explicit
choice from dismissing the dialog with the close button or Esc.

The documentation version switcher sits above the chapter list. Drag it left
for the archive or right for the current version. The lens follows the
pointer, pulls the scale along, and resists dragging past either end. Release
to snap to the selected version. You can also click a version or move focus
with the arrow keys and press Enter. The link keeps the chapter slug when
available and opens the target version's landing page otherwise.

Header navigation, tabs, blog tags, and chapter lists share the acrylic
`[data-track]` surface. The track uses a highlight, inset shadow, and soft
outer shadow. The moving lens can extend beyond the track. It refracts the
track in both orientations. Horizontal labels sit beneath the lens. Vertical
labels sit above it at rest. Give each chapter group its own track and place its
heading above the track. Use the accent text color for the current item.
The article outline selects the current section as the article scrolls.

In a [tree menu](http://localhost:4321/en/ui/#tree), give each parent a
separate glass disclosure button. Show the number of direct children at
the end of the row. Indent each branch and group consecutive links on
one directory track. Set `open` on a branch to choose its initial state.
When a parent has its own page, set both `href` and `children`. The label
opens the page and the chevron toggles its descendants. Keep the directory
search field outside the scrolling list.

For API references, use `TreeMenu` for the directory and `ProseTable` for
each module's name and description columns. Link each function, type and
method to its own article. Use `ProseCode` for declarations and examples.
Group the snippet and its setup with the standard code tabs so both variants
use the shared copy button.

### Markdown in docs and posts

Use standard Markdown for lists and quotations. Every ordered list renders
as connected steps with a shared `LensGlass` marker for each number.
Indent each step's paragraphs and fences to align with
the first letter after the number. Use `>` for a block quote and `Callout`
for a named notice.

Set `title` on a code fence to show the file name. Give adjacent alternatives
the same `group` and a different `tab`. The group name labels the selector
for screen readers. If you omit `tab`, the selector uses the title. A new
paragraph or list item starts a separate group.

Size equal-width tabs to the longest translated label. Keep the selector
within the code block and let labels wrap only when space runs out. Check
long labels at mobile widths and keep each hit area as tall as the row.

````markdown
1. Install the parser.

   ```bash group="Package manager" tab="pnpm"
   pnpm add @cliff-format/core
   ```

   ```bash group="Package manager" tab="npm"
   npm install @cliff-format/core
   ```

2. Import the parser.

   ```js title="check.mjs"
   import { parse } from "@cliff-format/core";
   ```
````

Use a `filetree` fence for a directory listing. End folder names with `/`.
Indent each level by two spaces. Add an optional note after ` # `.
Readers can expand or collapse folders with a pointer or the keyboard.

````markdown
```filetree title="Project files"
locales/
  zh-CN/  # Simplified Chinese
    player.cliff
check.mjs
```
````

Try the [Markdown examples](http://localhost:4321/en/ui/#reading) in both
themes. **View code** shows the Markdown that produced each example.

### Responsive layout

| Width | Behavior |
| --- | --- |
| Wide documentation layout | Use a 15 rem chapter sidebar, a prose column up to 48 rem, and a 13 rem article outline. |
| 901–1120 px | Place the outline in a collapsible section within the article. |
| 900 px and below | Swipe right to open the chapter drawer or left to open the article outline when available. Gestures can start across the page. Swipe in the opposite direction, use the close button, tap the backdrop, or press Escape to dismiss the drawer. An outline link also closes the drawer. |
| 820 px and below | Stack the tour code and SVG. Keep film controls clear of the captions. Allow short pages to scroll. |
| 601–720 px | Collapse the documentation search field to an icon. |
| 600 px and below, or touch screens up to 900 × 500 px | Use the bottom navigation bar. Center the brand, social links, and copyright above four expanded link groups in a single glass footer card. |

On phones, `MobileNav` moves the desktop header's primary control above
the bottom safe area. Use the three site tabs on the homepage, blog, and
UI reference. Use the version search field on documentation pages.
Anchor the **More** button at the bottom right. As it grows up and to the
left, let its width push the tabs or search field left. Keep the gap
constant during expansion and collapse. Center the **Toolbar** label along
the bottom edge. Tap the label or outside the actions to collapse the menu.
Move one recess between the labeled actions. Include language, theme, and GitHub,
plus search on the homepage or site links in the documentation. Show the
scrollable language list in a modal dialog above the menu.
Keep the chapter and outline gestures separate from tab dragging.
Reserve `--dock-clearance` for the last link, focus targets, and toasts.

Center the links within each footer group. Use two columns when the group
is at least 15 rem wide and three at 22.5 rem. Center incomplete rows.

Use `--wrap` and `--gutter` for the header, page content, and footer. The
shared content container is capped at 75 rem. Standard header controls are
2.75 rem high, and primary actions are 3 rem high. Use G2 continuous corners
with a 20 px radius for tool buttons, 24 px for primary actions, 34 px for
content cards, 22 px for inset panels, and 18 px for compact inset labels.

The documentation background and mobile drawers share a smooth fade.
Keep the desktop reading area solid and fade the moving letters in toward
both edges. On mobile, mirror the fade for the right drawer. Use a faint
static texture over the drawer backdrop to break up color bands.
Keep pinch zoom and vertical scrolling
available, and leave horizontal interactions with code, tables, and the
version selector to those controls.

### Search, scrolling, and focus

- Press Ctrl+K or Command+K to open search, use the arrow keys to select a
  result, press Enter to open it, and press Escape to close search. Keep native
  tab order and restore focus on dismissal. The shortcut hint uses plain text.
  The search input uses a recessed surface and shows links for an empty query.
- The blog lists search alongside the category navigation. The article
  places its search trigger next to the link back to the blog.
- Let wide Markdown code blocks and tables scroll horizontally inside their
  cards. Keep the copy control above the scrolling code. Code and line numbers
  scroll together under the glass, while the themed scrollbar stays on the
  front face below a divider. Show the bar only when the content overflows.
  The UI reference uses a long context field to demonstrate both scrollbars.
- Hide vertical scrollbars on pages and inside controls. Keep scrolling
  operable by wheel, touch, and keyboard. For chapter lists and article
  outlines, show the edge fade and ticks until the reader reaches the end.
  Dragging a lens to an edge scrolls only within its current group.
- Reserve space below sticky navigation when jumping to an article heading.
  Move `TrackLens` with the pointer or keyboard focus and return it to the
  current item when interaction ends. On wrapping tag lists, follow the row
  containing the active target. Use the same overhang as the header tabs
  on each row. Keep `aria-current` tied to navigation state.
- Honor reduced motion by moving the lens directly and disabling rebound
  motion, pointer-following highlights, and background drift. Honor reduced
  transparency with solid surfaces. Browsers without continuous corners use
  circular corners. Browsers without SVG backdrop filters use the blur fallback.

### Page not found

Center the [404 content](../src/views/NotFound.astro) in the available
viewport. Leave room for the mobile dock. Use the heading gradient for the
status code and the shared `Action` and `SearchTrigger` components for navigation.
Translate the explanation and next step separately in the `site` catalog
as `error-description` and `error-recovery`. Start each in its own paragraph
so long translations can wrap independently.

### Homepage film

Play the 60-second film on the first unanchored visit to a homepage.
Resolve any language suggestion before opening the film. When visitors
keep the current language or click the close button, request audio during
that gesture. After a language switch, the destination page requests playback.

Record `cliff-film-v1` when the dialog opens. Respect reduced motion, forced
colors and `?static=1`. Keep chapter links at their destinations. Use
`#intro` or **Watch film** to replay the film.

Render the opening frame and the native skip form in
[IntroFilm.astro](../src/components/IntroFilm.astro) so that Escape and
**Skip** work while scripts load. Return focus to **Watch film** on close.
Pause the animation when the tab is hidden. Preserve a manual pause
when the tab becomes visible.

Set keyframes in [film.ts](../src/scripts/film.ts) in seconds from the
start of the original score [In Context](../public/audio/in-context.mp3).
The film runs for 60 seconds. During playback,
correct drift on the animation timeline. Seek the audio only when starting
or resuming sound. If the browser blocks audio, keep the picture moving
and display the muted speaker icon. Stop audio on close.

Use the entries in [play.cliff](../public/examples/play.cliff) for the
context and review shots. Keep the token comparison scoped to the 392
entries with context. The editor switches from the MF2 inbox to the width check. The SDK
measures the translated label against the four-cell limit.

Use the [SDK export workflow](../README.md#localize-the-interface) for film text.
The `film` clan groups the player controls in `[controls]`, captions in
`[captions]`, and the accessible summary in `[accessibility]`. Keep pending
entries at `status: initial` without a `target` so they fall back to English.
The four status labels use the `[lifecycle]` group in the `home` clan.

Keep punctuation in the translated strings. For Chinese film captions,
use commas to separate phrases and omit the final period on screen.
Keep each phrase together and check both portrait and landscape layouts.

Use plain speaker, pause or play, and skip icons with localized accessible
names. Keep the 44 px targets transparent. The timing-only animation on
the dialog drives playback without a visible progress bar.

Place the complete white CLIFF wordmark above the lens. Align it with the
header wordmark so the glass appears behind the letters as the sky fades.
Move only the navigation and tools during the transition. On phones with
bottom navigation, fade the wordmark out with the sky.

Keep the same `LensGlass` pane from the Git diff through the SDK logos.
Keep its camera ancestors free of opacity animations. Even a keyframe
with opacity set to 1 can isolate the lens from the moving background.
[FilmLens.astro](../src/lib/lens-glass/FilmLens.astro) displaces the
background across the pane. Keep the code and cursor above the filter.
Cap only the blurred backdrop at two samples per CSS pixel on each axis.
Adjust the blur and displacement to preserve their size on screen. Render
text, icons, and highlights separately at the display's resolution.

Keep the first editor ready when playback starts. Show each incoming
page half a second before it slides into view. Hide outgoing pages with
`visibility` so the camera can still measure them after a rotation.
Crop the moving background bands to the visible part of each gradient.

Keep the entrance and exit of each editor page on one transform track.
At 19.44–20.56 seconds, the inbox and width example share a moving edge.
Check the transition before perspective is applied. A second animation
with backwards fill can replace the entrance transform and overlay the text.

The Translation Kit sequence runs from 32 to 52 seconds. Give each of the
five steps four seconds. Hide the editor during the agent diagram and
bring it back for the SDKs.

Use [the inbox example](../src/lib/film-inbox.ts) for the MF2 branches,
inherited context and width checks. The SDK renders the counts and measures
the Chinese text. Keep the ID visible as the status changes from `initial`
to `final`. An initial translation can omit `target`.

Use perspective for the opening, editor and final file. Keep the backing
size fixed during zooms. On devices with a coarse primary pointer, keep
all three planes at their CSS dimensions. Enlarging the layers and scaling
them back down can leave rectangular gaps in text and backgrounds on Android.
Keep the backdrop sampling limit independent of the text scale.

On desktop, size the planes at the display's pixel density and apply
the inverse scale. Oversample the editor up to 2,048 pixels wide,
preserving native resolution on wider displays.
Match the space below the command pair to the side insets. Limit camera
pushes in portrait orientation.

Preload Smiley Sans for the opening. If the first four frames of a cold
autoplay take over 125 ms, allow an extra 125 ms to rasterize the opening
before starting the clock. Start immediately on a user gesture.

During autoplay, load [chapter styles](../src/styles/chapters.css) without
blocking the film. Apply them immediately on direct links or early skips.
Use the browser's font and image caches to prepare Field Sans and the
logos while the main thread is idle. The build rasterizes the Python logo
for the SDK shot to keep gradient rendering off the playback path.

Keep the file in [FileShowcase.astro](../src/components/FileShowcase.astro)
mounted while the camera pulls back into the overview. Fade the film lens
before revealing the file. Project the wordmark and code with the rest
of the face. Keep them above the refracting rim so the first and last
lines remain straight. Check the transition in both themes and in portrait
orientation. Leave the SDK links as the last actions before the footer.

Disable the film refraction at 55.37 seconds so it cannot bend the live
wordmark or code. The editor leaves at 56.24 seconds. Prepare the hero
buttons before the sky fades at 56.91 seconds. On touch screens, keep the file
lens active throughout the transition. Leave the tint, frost, highlights
and labels on the controls while they move. Fade in only their refracting
layers over 360 ms, starting at 59.04 seconds for the hero and 59.4 seconds
for the dock. Use the live navigation lens with rim smoothing until the
film closes. Restore the resting lens on both completion and skip.

### Homepage chapters

Keep the chapter dock immediately after the hero so the browser can
lay out the file and headline together while the HTML streams. The context
tour reuses the same SVG devices. Keep manual scene selection available
when reduced motion disables scroll effects. Visitors without JavaScript
can read the overview and download the example.

Use scroll progress only for pinned chapters. Delivery uses its own slide
controls. Keep timed examples out of the scroll measurement loop and
use the play button’s glass edge to show time remaining. Pause timers
when the example leaves view, the tab is hidden or the film is playing.
Manual selection stops autoplay until the visitor chooses to resume it.

At 375 × 667 CSS pixels, check that the compact playback control sits
beside the options or heading and clears the bottom dock. Use standalone
Steps for the five Translation Kit stages. Test both variants in the UI
reference and check that changing one leaves the other unchanged.

On narrow screens, keep navigation, chapter tabs, segmented controls and
action labels at least 1 rem. Reduce horizontal spacing first. Allow long
mobile navigation labels and rows of action buttons to wrap. Check all
ten languages at 320 CSS pixels with `pnpm test:browser`.

At 600 CSS pixels and below, center each pinned chapter between the
navigation bars. Keep the scroll distance per step tied to the small
viewport (`svh`). Let the card grow with the visible viewport (`dvh`) when
the browser toolbar retracts. Scroll long examples inside the card.

- In **Structure**, use the segmented control to select a file block.
  Keep the selected block visible when the toolbar returns. Preserve a
  manual scroll if the reader has moved away from that block.
- In **Compare**, keep the translucent file bar above the scrolling code.
  Draw the bottom fade separately. A mask on the scroll container can
  prevent Edge from blurring the text behind the bar.
- Balance short Chinese paragraphs at phrase boundaries. Check for
  punctuation at the start of a line and very short final lines.

Run `pnpm test:browser` against the production preview. On a phone,
expand and collapse the browser toolbar while a chapter is pinned.
Check that its title stays visible and the selected step stays the same.

## Lens Glass

Each pane resembles a thick glass lens. Its nearly flat center curves
smoothly into a rounded rim. The tint lets the background show through,
and refraction bends it most strongly just inside the rim. Highlights
follow the pointer. Adjacent panes keep their own contours even when
they touch.

Buttons, menu panes, navigation lenses, and cards use one material in
[src/styles/glass.css](../src/styles/glass.css). Set geometry on the component
and use `--lg-tint` for semantic color. Keep optics, the rim, and reflections
in the shared stylesheet. Astro renders the material with the page.
Only the outer pane refracts. Descendant controls inherit the inset finish.

### Text and refraction

Treat a card's own text as lettering engraved on its surface. Paint headings,
field labels, and controls above the reflections. Text on the
page background, version scale, or acrylic track refracts only where a lens
covers it.

Two components need special treatment.

- In vertical menus and page outlines, wrap each link's text in
  `<span class="track-label">`. Keep icons and focus rings outside this span.
  The text follows the lens throughout the slide and returns to its original
  shape over 100 ms after the lens stops. Keep the acrylic at full refraction.
- Embed code, line numbers, file tree entries, table headers, and cells beneath
  the glass. Keep the lens at full opacity for terminal commands and narrow
  screens so the original text doesn't show through the refracted text.
  Paint pane titles, dividers, recess edges, toolbar controls, status labels,
  and scrollbars on the surface. Keep horizontal dividers straight and
  leave space above and to the left of the first visible characters at
  the scroll origin. Use `pre` for a code block or mark a custom code region
  with `data-glass-code`.
  Place the surface controls beside that region. Inline code follows its
  surrounding text.

On right-to-left pages, the format comparison places its code pane on the
right. Keep the code left-to-right and above the refraction layer so the
lens near the center of the card leaves the first characters legible.

### Paint order

| Layer | Role |
| --- | --- |
| `.lg-overlay-bg` | Tints the background. Applies the brand color matrix to primary actions and softens the background behind standalone disabled controls. |
| `pre`, `[data-glass-code]`, `.prose-table` | Paints code, file trees, and tables over the tint and under the lens. |
| `.lens-glass::before` | Applies the shared displacement field to the live backdrop, code, and tables. |
| `.lg-frost` | Adds reflections, edge highlights, and the colored edge of quotes and callouts above refraction. |
| `.lg-highlight` | Reflects a pointer light on the same curved surface as the lens. |
| `.lg-content` | Paints surface lettering and controls above the highlights, including the siblings of an embedded code block or table. |

### Material and optics

Use the same material for every standalone pane, including buttons, cards,
and slider thumbs. Only the dimensions, corner radius, and tint vary.
Keep the three shadow layers in `--glass-pane-lift` and the shared rim,
reflection, and optics in [glass.css](../src/styles/glass.css).

Use the shared popup glass for menus, popovers, tooltips, toasts, pickers,
dialogs, and search. Keep the trigger's neutral glass tint in both themes.
Blur the backdrop and use a translucent layer of the page color beneath
the tint to keep text legible over strong colors. Let light dialogs and
search sample a softened scrim. Reinforce the outer rim and contact shadow
so the glass stays distinct against the dimmed page. In dark mode, keep
the scrim outside the pane. Keep nested controls recessed.

In light mode, center the inner shadow and the two contact shadows around
the pane. Offset only the diffuse shadow by 3 px downward. Keep the lower
reflection faint so the bottom edge looks level.
For standalone tinted glass in light mode, follow the pane's corner shape
with a continuous reflection. Keep the strongest highlights at opposite
corners. Use a colorless reflection on pale tints to preserve their hue.

Choose a named radius such as `tool`, `action` or `card` on `LensGlass`.
The CSS tokens in `tokens.css` set the shape. Choose a shared lens with
`--lg-lens`. Keep surface lettering above the filter.

The primary actions use the
[SVG color matrices](../src/lib/lens-glass/BrandFilters.astro). Each matrix
attenuates red and blue more than green. In light mode, a gamma curve
preserves differences between near-white tones before tinting. The dark theme adds ambient green
light to keep dark labels readable. Tune the matrix against the moving
character field and check the contrast under the highlights. Enable this
effect in Chromium when the browser identifies its engine. Keep the solid
fallback for first paint, reduced transparency, and other browsers.

For cards that move into view on scroll, animate the transform only.
An opacity animation on a wrapper can isolate the glass from the page
backdrop and brighten the pane even after the animation ends. Compare the
two feature cards with the workflow card with motion enabled and reduced.

### Pointer reflections

Use the same [surface](../src/lib/lens-glass/surface.ts) for displacement,
the normal map and the [pointer reflection](../src/lib/lens-glass/highlight.ts).
The normal follows the height gradient. Its rate of change contributes
to the curvature mask. The mask controls antialiasing and the strength of
the reflection. A black mask can still cover a tilted part of the surface.

Set `--lg-profile` alongside the two lens filters. Choose `small`, `button`,
`wide` or `panel` and use the same nine-slice rim width as the lens. Treat the
pointer as a single area light reflected toward the viewer. Aim its
half-vector along the normal beneath the pointer. Compress the reflection
across the curved shoulder and use Schlick's approximation for the increase
in reflectance at grazing angles. Keep the halo and the bright core centered
on the same reflection. Scale the extra rim light by `1 - nz ** 16`, where
`nz` is the z component of the unit normal under the pointer. This brings
the rim contribution to zero on the flat face and avoids a second peak.

Use pure white (`#fff`) for the pointer light in both themes, including on
tinted buttons. Vary only the alpha. The same light appears subtler on a
pale surface. Keep the fallback gradient white as well.

Check a solid background in both themes. Sweep the pointer from the center
to each straight edge and around a corner. Look for a soft center, a narrower
highlight parallel to the edge and a smooth turn through the corner.
Check for a single peak across the edge as the pointer moves from the
outer 2 px toward the center, including on short buttons. Keep labels
above the reflection and preserve their contrast on tinted controls.

Create the 128 CSS px patch on first use. Reuse at most two buffers for
the active and fading controls, cache the surface samples and cap the
raster scale at 2×. Skip the pointer effect on touch, in static mode and
when users request reduced motion, reduced transparency or forced colors.

### Refraction and edge antialiasing

The [reference surface](../src/lib/lens-glass/surface.ts) has a nearly
flat crown and progressively steeper shoulders. Its height has continuous
first and second derivatives across the face and corners. The exponent
along each axis controls the width of the crown. Use 3.35 on controls and
4.7 on panels. The vertical exponent of 1.4 concentrates the change in
curvature at the outer lip. The glass thins there, so displacement peaks
just inside the rim.

The [field generator](../src/lib/lens-glass/optics.ts) evaluates the analytic
normal and applies Snell's law to a ray perpendicular to the backdrop.
It intersects the ray with the backdrop and stores the horizontal and
vertical offsets in the red and green channels of a PNG. The two refractive
indices (1.50 and 1.58) control dispersion. The four lens families share
seven full-resolution displacement maps. Panels also use one half-resolution
map for the moving background.

[Optics.astro](../src/lib/lens-glass/Optics.astro) embeds these fields in
the page. Each pane uses one CSS backdrop filter. A nine-slice SVG keeps
the corners square and repeats the same cross section on all four sides.
The rim spans 12 px on small controls, 24 px on buttons, 20 px on wide
controls and 54 px on panels. All four sides shrink together when the
shorter dimension cannot fit two rims. Only the flat middle stretches.
Extend the side strips to the full height and the horizontal strips to the
full width. Clip the horizontal strips against the SVG viewport with 2 px
of overlap under each corner. A calculated strip width can leave a gap
when moving lenses of different widths share a field. The overlap keeps
displacement continuous when a corner ends between device pixels. The
normal and SDF previews share the same layout. Blue travels slightly
farther than red. Small controls use one optical path.

Keep the red and green displacement channels independent of antialiasing.
Apply filtering to the live backdrop. Avoid preprocessing the artwork or
adding a second copy of embedded text.

At full quality, rotated grid supersampling (RGSS) takes four samples per
optical path. The second path mirrors the grid. The generator estimates
the Jacobian J of the refracted backdrop coordinates before quantization.
It uses the inverse of J Jᵀ + I to measure distance in the elliptical
footprint. This
[elliptically weighted average (EWA)](https://www.pbr-book.org/4ed/Textures_and_Materials/Image_Texture)
approximates the integral over the ellipse with those four samples.
Opposite points have equal weights.

One texture stores the first pair's share in red for the first path and
in green for the second. The other pair receives the remaining weight.
The blue displacement channel stores the grid width. The grid collapses
to a single point on the flat face. Use the
larger of the Gaussian weight and the displacement magnitude normalized
to 0.75 pixels for full-size panels and 1.5 pixels elsewhere. Cap the
result at one and use it to scale the squared width. At rest, full-size
panels spread samples by a factor of 1.16 to resolve fine lines.

Blend the refracted image with a Gaussian-filtered copy of that same image.
Use the signed distance field (SDF) and the height field's mean curvature
to set the blend weight. Calculate curvature from the divergence of the
unit normal. Include the mixed derivative at corners and check the result
against finite differences of the normals. Combine the axes smoothly so neither the
corners nor the joins between slices show a crease. Keep the weight at zero
on the flat center. At full size, the panel mask is below 10% at 12 CSS px
from any straight edge and reaches zero at 16 px. Buttons reach zero at
10 px, wide controls at about 8.3 px and small controls at 5 px. Shrink
these distances with the rim on short controls. The Gaussian standard
deviation is 0.72 device pixels at full resolution and 0.36 before the
half-resolution rim is scaled up.

### Sampling during motion

Drifting text changes the backdrop every frame. Reuse the first optical
path and average two opposite samples on panels to smooth fine lines.
Apply the matching curvature mask and Gaussian filter to the refracted
rim throughout the animation, including while scrolling. Horizontal
track lenses and slider thumbs also refract labels and fills, so they
keep separate sampling settings.

| Surface | At rest | During interaction |
| --- | --- | --- |
| Cards, footer and large reading panes over drifting text | Two samples on the half-resolution rim | Same as at rest |
| Other panels over drifting text | Two full-resolution samples | Same as at rest |
| Controls and vertical navigation over drifting text | One full-resolution sample | Same as at rest |
| Horizontal track lenses, slider thumbs and controls over a static background | Four samples per optical path | One sample per path with the same displacement and Gaussian mask |
| Panels over a static background and native select popups | Four samples per path with elliptical weights | Average two opposite samples per path. Mirror the second pair across the horizontal axis. |
| **Compare AA only** | A uses one unfiltered sample per path. B uses four samples and weighted edge smoothing. | Both filters stay fixed while the pattern moves. |

Keep the center, lettering and highlights at native resolution. Fade the
half-resolution rim into the original pixels between 12 and 24 CSS pixels
from the edge. Apply it to embedded reading panes when the shorter
side is at least 112 CSS pixels and the area is at least 56,000 square CSS
pixels. Reduced motion and `?static=1` disable drift and the half-resolution rim.

[The motion handler](../src/lib/lens-glass/motion.ts) suspends refraction on
large panels more than 800 px above or below the viewport. Keep their
content in place and leave dialogs, popovers and static previews alone.
For controls that switch filters, prepare them within 100 px of the viewport
for dragging, scrolling, transitions and menu expansion. Restore full
sampling 160 ms after scrolling stops. A single jump to an anchor keeps
the still filter.

The article outline follows the current heading with a sliding lens.
Keep the labels sharp during automatic updates. When the reader interacts
with a vertical menu, [labels.ts](../src/lib/lens-glass/labels.ts)
reuses the wide field and smooths the displaced glyph edges with four
neighbouring pixels. Their combined weight falls from 1/6 to zero as
the text returns to its original shape. The filter then detaches.

Browsers without SVG backdrop support use CSS tint, blur and reflections.
Reduced transparency and forced colors use opaque surfaces. Check keyboard
focus and non-color state cues in both themes.

### Inspect the glass

Open the [glass comparison](http://localhost:4321/en/ui/#optics). A starts
with the basic material. B keeps live refraction throughout the comparison.

1. Choose **Grid** and enable **2×**. Move the background past the right
   edge. Check that grid lines bend continuously where the corners join the
   straight side.
2. Turn off **2×**. Choose **Ribbons** and enable **Compare AA only**.
   Watch the lower edge
   for stair steps and color separation as you move the slider. Choose
   **Solid** to inspect the highlights and shadow without a pattern.
3. Select **View glass normals**. On A, red, green and blue encode the
   right, up and outward components of the surface normal.
4. Select **View SDF weights**. A now shows the Gaussian blend mask used
   on B. Black preserves detail, gray applies partial smoothing and white
   applies the full blur. Select the active button again to restore the
   previous comparison.
5. In [the reading examples](http://localhost:4321/en/ui/#reading), scroll
   a code token from the flat center to the rim. Check that the token starts
   sharp and bends near the edge while the toolbar and divider stay fixed.

### Lens size and movement

A horizontal tab lens extends 10 px above and below its track, or 8 px on
mobile. Set its width to the active link width plus 4 px. During a horizontal
slide, translate and scale the lens from its left edge. Set the final width
and clear the temporary scale when the slide ends.
Allow 20 px of padding on each side of the label and icon as a group.
The curved edge can distort lettering. On narrow screens, shorten the label
or hide the icon before reducing this space.
A vertical lens extends 10 px to each side.

**Keep draggable glass fully visible.** Reserve space for the overhang,
elastic travel, and shadow on all four sides during drag and rebound.
If a scroll container clips the lens, anchor the moving glass to its track
outside the clipping area. Keep the labels, hit targets, and scroll range
in place. Check both ends of the track and pull across its axis.

Check the filter during
movement and after the lens settles. Fade its painted layers separately and
keep the outer lens opaque so the filter can sample the track throughout an
animation.

Draw focus rings outside the glass. Keep the filter and highlight layers
pointer-transparent.

Use the two recesses defined in `src/styles/wells.css`. Both use `--well` for
the neutral fill in each theme. Keep the center slightly darker than the
surrounding glass.

- Use the button recess for actions, menu options, choices, and interactive
  tracks. Use `--button-shadow` at rest. On press, hide the hover highlight
  and add `--button-press-shadow`. Brand colors can tint the same layers.
- Use the ordinary recess for input, search, and select bodies, field chips,
  keycaps, commands, and content panels. Keep focus feedback on fields.
  Use `--well-shadow` with a border or divider, or `--recessed` to draw the
  same stroke without shifting content. Keep the install command's opaque
  backing beneath the shared fill to isolate the copy lens.

## Fonts

| Role | Family | Weight |
| --- | --- | --- |
| Body, interface and text input | Smiley Sans (得意黑), unmodified release | 400 |
| Additional Japanese kanji, punctuation and Korean syllables | CLIFF Japanese and CLIFF Hangul | 400 |
| Code and installation commands | JetBrains Mono | 400 |
| Decorative background | Field Sans, derived from Noto Sans and Noto Sans KR | 400, synthesized to 600 |

Use size and color for hierarchy in Smiley Sans. `font-synthesis: none`
keeps `strong` and `b` at the family's available weight. Chinese characters
inside code fall back to Smiley Sans. Both the interface and code use
CLIFF Japanese and CLIFF Hangul for missing glyphs. Each supplement uses
the same 0.8 em advance and vertical metrics as Smiley Sans. Preload the
matching supplement on Japanese and Korean pages only. Keep the Noto
and local fallbacks for characters outside these fonts.

Use the complete `assets/fonts/SmileySans-Oblique.ttf.woff2` from the
[upstream release](https://github.com/atelier-anchor/smiley-sans/releases).
Serve the same file for site copy and user input. Do not generate a
Smiley Sans subset. Preload the WOFF2 with the same URL and CORS mode as
the font face. Keep the content hash stable across copy and style changes.
Embed the small JetBrains Mono and Field Sans faces in the shared
stylesheet. Start decoding the three faces before the first layout.

Use `font-display: swap` to keep the page readable on slow connections.
Match the local fallback faces to Smiley Sans with `size-adjust` and
vertical metric overrides. Its CJK advance is 0.8 em. Latin widths vary
by glyph, so check wrapping at narrow widths in both languages. Leave
the font stack intact so a late download can replace the fallback on
the same visit. A hard reload can bypass the HTTP cache.

To upgrade, replace the file with the unmodified WOFF2 from the new release.
Review [the notices](../public/fonts/NOTICE.md) and [OFL](../public/fonts/OFL.txt),
then run `pnpm build` and `pnpm test`. The new font bytes produce a new URL.

| Script | Generated asset | Run after |
| --- | --- | --- |
| `python scripts/subset-field-font.py` | `FieldSans.woff2` | Changing the background character pool |
| `python scripts/subset-code-font.py` | `JetBrainsMono-400.woff2` | Adding characters such as box-drawing symbols to code examples |
| `python scripts/build-cjk-fonts.py NotoSansJP-VF.ttf SmileySans-HangulPlus.ttf` | `CliffJapanese.woff2` and `CliffHangul.woff2` | Updating Smiley Sans, the Japanese source or the Hangul extension |
| `python scripts/noto-unicode-range.py` | CSS coverage for the Noto Sans SC subset | Replacing `NotoSansSC-subset.woff2` |

For the Japanese and Korean supplements, download the two source files
linked in the [font notices](../public/fonts/NOTICE.md). Pass their paths
in the order shown above. The script uses fontTools with Brotli support.
The Japanese face adds the missing level 1 and 2 kanji from JIS X 0208,
plus punctuation. The Korean face contains 2,353 precomposed syllables.
Run `node scripts/check-overview.mjs` against the preview to verify that
the browser renders translated characters with the bundled fonts.

Commit generated subsets. Keep the Noto Sans SC `unicode-range` aligned with
the subset's glyph coverage so the browser can request the font only when it
can supply a matching character. Fonts are self-hosted. See the
[font notices](../public/fonts/NOTICE.md).

### Type scale

Sizes are defined in rem. The pixel equivalents below assume a 16 px root.
Use 1 rem for the main menu, body text, and controls at every viewport
width. On narrower screens, reduce the space
around the labels first. Reserve the metadata size for secondary details.

The scale follows [USWDS guidance on reading size](https://designsystem.digital.gov/components/typography/)
and [GOV.UK guidance on small screens](https://design-system.service.gov.uk/get-started/new-type-scale/).
Check both themes at [200% zoom](https://www.w3.org/WAI/WCAG22/Understanding/resize-text.html)
and verify [reflow at 320 CSS pixels](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html).

| Role | Token | Equivalent size | Line height |
| --- | --- | --- | --- |
| Display | `--fs-display` | 40–72 px | 1.06 |
| Heading | `--fs-heading` | 32–40 px | 1.18 |
| Metric | `--fs-stat` | 32–40 px | 1 |
| Title | `--fs-title` | 22 px | 1.4 |
| Lead | `--fs-lead` | 20 px | 1.7 |
| Main navigation | `--fs-nav` | 16 px | 1.5 |
| Body | `--fs-body` | 16 px | 1.75 |
| UI | `--fs-ui` | 16 px | 1.5 |
| Chapter and outline headings and links | `--fs-toc` | 15 px | 1.5 |
| Metadata | `--fs-meta` | 15 px | 1.5 |
| Article section | `--fs-prose-h2` | 24–30 px | 1.3 |
| Article subsection | `--fs-prose-h3` | 20 px | 1.5 |

## Background text

`BackgroundText.astro` generates 80 rows of multilingual text. The field rotates
by −20°. Each row stores one run of 44–62 characters. CSS repeats it to cover
the projected width of the viewport and scrolls by exactly one run per cycle.
Use one grid item per row and size queries to omit offscreen rows and
extra repeats. Keep the track width equal to one run. Clip the repeated
text to one field width beyond the initial run, the most that can enter
the viewport during a cycle. Adjust the repetition counts if you change the
minimum run length, font size or spacing. Check the corners of portrait
and 4K viewports for gaps in both directions of motion.

The field uses a 1.375 rem font size, a 1.15 line height, a 0.5 rem row gap
and 0.636 em letter spacing. Drift uses a linear transform animation. Reduced
motion and `?static=1` stop the drift.

## Check first paint and control rendering

Set the theme in the head before rendering content. Follow the system color
scheme until the user chooses a theme with the toggle or the T key. Save
only manual choices. Use `?t=light` or `?t=dark` to preview a theme for one
page without changing the saved choice.

Keep the stylesheet
render-blocking and include the opening frame, range values, navigation
selection and glass in the initial markup. On the catalog, preserve the raw
example source in each disclosure. Build its toolbar on first expansion.

When the catalog opens at the top, defer layout of offscreen examples
with `content-visibility: auto` and restore each section during idle time.
Skip the estimate for a fragment link or a page with a saved scroll
offset. On a link click, finish layout before the browser follows the
fragment. Avoid a catalog-wide `:has(:target)` selector during scrolling.
Check that the section heading lands 1.75 rem below the top edge and
that refreshing a scrolled page keeps its position.

In development, inline the current Vite compilation with `?inline`.
Refresh that style element on CSS edits. When no tab is connected, skip
queued reloads so the next page opens once with the latest markup. In
production, link the same stylesheet from the head with `?url` so repeat
visits reuse the content-hashed asset. Keep the page readable if modules
or fonts are delayed. Never hide the document while waiting for
initialization. Use CSS anchors to place the
selection lens on the current item before the first resize measurement.
Measure the item relative to its track with `getBoundingClientRect()` so
fractional row sizes survive initialization, hover and drag.
Keep the selected-link fallback for browsers without anchor positioning.
Keep static reflections in CSS. Mount the pointer effect on demand.

- Run `pnpm test:browser` against the production preview. The first-paint
  check delays scripts on desktop and mobile. On the first visit it also
  stalls the font request and checks that the text remains readable.
  After the request completes, check that the browser uses Smiley Sans.
  Compare the title, theme, glass, selection and layout before and after
  initialization.
  Test both homepage locales with motion enabled on first visits, reloads
  and return visits that skip the film. Check the actual glyphs in the
  title, description, captions and code after a cache-bypassing reload. At mobile
  widths, keep the hero margin inside `.reference` and reserve the tools
  slot and all three tab columns before the navigation finishes parsing.
- On the blog, move the header lens while the narrower tag lens is visible.
  Check the lower edge during motion and after it settles. Refraction must
  extend continuously between the two corners.
- Run `pnpm test:ui` against the development server. The contrast check
  samples rendered backgrounds under text and beside keyboard focus rings in both themes.
  Review gradients, moving backgrounds and interaction states manually too.
- Run `pnpm measure:ui` against the same development server before and after
  a change. Compare the medians of three fresh browser contexts at 1440 × 900.
  Add HTML and linked CSS sizes when comparing first visits. The report
  includes first contentful paint for a fresh visit (`fcp`) and a reload
  at the top of the page (`reloadFcp`). It also tracks DOMContentLoaded,
  long tasks, layout changes, aggregate idle CPU use and CPU time for
  60 scroll steps.
  Idle CPU is measured in cores. Durations are in milliseconds.
  For a paired comparison, set `PORT=4339,4321` with one version on each
  port. The script reverses the order on alternate runs. Set `RUNS=4` to
  give both versions two turns going first.

## Measure film playback

Run `pnpm build`, then start `pnpm preview --port 4173`. In another
terminal, run `pnpm measure:film`. Each of the three runs starts a fresh
browser. Set `RUNS` to change the sample count or `MOBILE=1` to emulate
a 400 × 690 CSS pixel viewport at 3× density.

The first frame time starts when the playback clock starts. It excludes
page loading and preparation. Compare the 95th percentile and longest
frame interval for the opening, pullback and Git edit on the same machine.
Run `pnpm test:browser` to check text visibility, alignment and refraction
during the pullback and after the camera settles.

### Test on a phone

1. Connect the computer and phone to the same trusted private network.
   Run `pnpm build` after source changes. If you only need the film,
   `pnpm build:astro` skips search indexing and packing.
2. Run `pnpm preview:phone`. It serves the built homepage and its assets
   on port 4176. If the computer has multiple network adapters, select
   the address the phone can reach with `--host 192.168.1.10`. Substitute
   the computer's LAN address. Use `--port` to change the port.
3. Scan the terminal QR code or `shots/phone-preview.png` in the browser
   you want to test. Watch the opening text, Git diff and chart for missing
   regions. Let the film finish to include the transition to the homepage.
   Skip to send a partial report. Closing the tab can lose the samples.
4. Read the summary in the terminal. Each run writes a separate
   `shots/phone-film-<timestamp>.json`. If the connection drops, use the
   download link on the phone. Stop the server with Ctrl+C.

The probe records viewport size, pixel density, browser versions, animation
callback times, playback events and long tasks when supported. It records
no screen or audio. Only the local preview injects the probe.

Compare the mean and 95th percentile of animation callback intervals on
the same device. The landing starts at 49.8 seconds. The `fade` row isolates
the busiest part of the landing, from 56.91 to 59.36 seconds. The summary
excludes gaps after a pause or a switch to another tab. Regular callbacks
can coincide with missing pixels. Use a separate screen recording to
confirm visual defects on the device.

## Measure glass and menu motion

Start `pnpm dev` and use the same Edge and Playwright setup as
`pnpm test:ui`. Set `PORT` if the server uses a port other than 4321.
Keep the viewport, browser and background load consistent across runs.

- Run `node scripts/measure-glass.mjs` to compare the weighted and
  two-sample panel filters with the Gaussian blend on and off. The script
  downsamples a separate 6× render of the same pattern. Compare `rmse`
  across the pane and `lowerRim` along the lower ribbons. `stepError`
  compares horizontal second differences along those ribbons. A lower
  step error can accompany a loss of detail. Check the center text too.
- Run `node scripts/measure-drag.mjs` with motion enabled. The script
  measures dropdown expansion, movement between options and slider drags
  at 1360 × 920. It checks that the background text changes position.
  Set `RUNS` to change the default of three trials.
- Compare **First open** with **Repeat**. Inspect the median,
  95th percentile and longest interval in milliseconds. A long first
  frame can disappear in the median. These intervals measure animation
  callbacks. Verify visible motion on the target device.

## Measure scrolling

Build and preview the site, then run `pnpm measure:scroll` with the same Edge
and Playwright setup as `pnpm test:browser`. The script dismisses first-visit
onboarding through session state. Background motion stays enabled.

- Set `PORT` to one local port or two comma-separated ports to alternate
  between builds. The script reports the median of three runs by default.
- Set `VERBOSE=1` to print the individual samples.
- Use `WIDTH=3840` to select the 4K viewport. The 1920-wide case uses DPR 2.
  The 390-wide case emulates phone dimensions on the host GPU.
- Set `ROUTE=/docs/specification/` for the long document alone. Use
  `CORES=4` to override the reported logical processor count. This does not
  throttle the CPU or emulate a phone GPU.
- By default, a three-second gesture measures requestAnimationFrame intervals
  and aggregate browser process CPU time. Set `STEPS=90` to advance through
  90 equally spaced positions instead. Compare CPU time for equal work.
- Keep the machine and background load consistent. Callback rates do not
  measure presented frames, GPU time or energy. Check motion and readability
  on target hardware as well.
