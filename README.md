# Mom Infoblock

**Mom Infoblock** is a SillyTavern extension that turns structured XML from assistant replies into a live roleplay dashboard.

It tracks scene state, characters, relationship meters, private NPC thoughts, chronicle events, open plot threads, notes, and optional intimate context — all in a customizable visual panel with **37 built-in themes**, **22 bar styles**, corner geometry controls, floating mode, dock mode, and inline rendering.

Yes, it is extra. That is the point.

---

## ✨ What's new in 2.4.0

- **Theme catalogue.** The style menu no longer keeps 37 themes in one long list. Every theme is shown
  as a small sample of the board, drawn in the colours and fonts of that theme. The catalogue has a search
  by name and description, "Favourites" and "Recent", and a theme changes on a click while the menu stays open.
- **Floating panel and dock.** The header carries the name and the subtitle of the theme and five line icons.
  The folded panel is a pill with an icon. A panel that has left the window is led back: the page of a themed
  SillyTavern can scroll by a few pixels and carry the panel along. A panel wider than the window is made narrower.
- **Compact view** is a list of cards with a thin track under every number.
- **Notepad** takes the free height of the panel instead of a small field over an empty space.
- **Bar styles** Classic, Deep Neon, Glass Needle, Soft Matte and Sigil Bands are drawn anew and no longer look alike.
- **Settings:** switches instead of boxes, selects of one height with their own arrow, and tooltips that explain
  the less obvious options.
- **Slash commands with a value** (`/mib-theme`, `/mib-tab`, `/mib-panel`) work in SillyTavern. They used to answer
  "Unknown value" to every value.
- **Reading over a picture or a video.** The panels of a themed SillyTavern lie over the background. A colour of the
  theme is laid under its transparent layers, so the text stays readable and the look of the theme remains.

---

## 🩹 Fixes in 2.4.1

- **The history line stays inside its strip.** The line under a relationship meter sent the point of +100 above the strip and the point of −100 below it, over the numbers under it. Now the whole range from −100 to +100 lies inside the strip with a margin from its edges. The strip is clipped and lies 5 px under the bar.
- **A bar style chosen in the menu of a board reaches that board at once** when the boards stand inside the messages. A board where the user is typing (the notepad, the XML editor, a new line of the chronicle) is still not redrawn under the text.
- **The chat keeps its place when the boards change their height:** on the switch between the full and the compact view, on a change of the tab, the theme or the bar style. The message at the top of the window stays where it was: its text when the window shows the text, the lower edge of its board when the window cuts the board.
- **A picture of a theme is drawn once.** In the floating window, the dock and the mobile panel the picture stood on the panel and once more on the board inside it. Now it stands on the panel only. The board inside keeps the common glossy layer, and the samples of the theme catalogue keep their small pictures.

---

## 🩹 Fixes in 2.3.3

- **The import applies the style of the file again.** The shared theme, bar style and corner shape of a backup are drawn and saved, and they are still there after a reload. A style bound to a character is not overwritten by the import.
- **An incomplete backup keeps the data of the chat.** A list that the file does not contain, or contains in a wrong form, leaves the notes, the manual chronicle entries and the hidden events of the chat as they are. This includes backups made by 2.2.2, which have no manual chronicle. Only a list the file really holds replaces the list of the chat; an empty list empties it.

---

## 🩹 Fixes in 2.3.2

- **The shared style and a character's own style are kept apart.** Changing another setting (the interface language, for example) no longer turns the style bound to a character into the shared one. A style picked in the `◈` menu changes the bound style of a character that has one and the shared style otherwise; removing the binding shows the shared style again. An export file holds the shared style.
- **Old group notes are not copied into every group chat.** Versions before 2.3 kept the notes and chronicle edits of all group chats in one shared entry of the browser storage. That entry is no longer added to each group chat automatically, and it is left in place. To add it to a group chat, run `/mib-import-legacy` in that chat and confirm: the entries are added to what the chat already has, and nothing is deleted.
- **Switching the extension off during a generation** no longer reloads the chat while the reply is being written. The chat is reloaded after the generation has ended.

---

## 🩹 Fixes in 2.3.1

- **XML Inspector** now saves the chat through SillyTavern's context (`saveChat`) and waits for it; the confirmation appears only after the save, and a failed save is reported. The edited block is also written into the current swipe slot, so it survives switching swipes, saving and reopening the chat.
- **Character-bound styles** are applied again (the theme check compared a name with a `[value, label]` pair). Bound styles of versions before 2.3 are imported from the browser storage.
- **A switched-off extension** leaves the chat alone: no boards appear and no XML is hidden after an edit, a swipe, a new reply, a chat switch or a change made by another extension. Switching it off brings the raw XML back into the messages that were shown without it.
- The **NSFW** switch keeps its meaning: it only shows or hides the section on the board. The model is still asked for `<nsfw />` in explicit scenes, as in every earlier version.

---

## ✨ Features

- **Live Scene Dashboard** parsed automatically from `<mom_infoblock>` XML:
  - Scene location, time, date, and weather;
  - Characters currently in the scene (with presence badges, tags, and moods);
  - Relationship meters (`Affection`, `Trust`, `Love` + negative counterparts) with delta tracking;
  - Surge highlights when relationship stats jump significantly (`±4` or more) in a single turn;
  - Optional relationship history sparklines (per-settings toggle);
  - Private NPC thoughts (kept out of visible narrative);
  - Interactive Chronicle events & Open Plot Threads;
  - Character Dossier quick-viewer (`☰`);
  - Optional NSFW context section.
- **Multiple Display Modes:**
  - **Inline** — inside assistant messages, with a configurable scope (`all messages` / `last 10` / `last 3` / `only the latest`);
  - **Floating Window** — draggable, resizable, and collapsible;
  - **Side Dock** — collapsible left/right drawer, optionally *pushing the chat aside* instead of covering it; on narrow screens (≤1000px) it becomes a slide-in panel with a dimmed backdrop;
  - **Inline + Side Dock** — both at once.
- **Deep Visual Customization (`◈` Style Menu):**
  - **37 Themes**, including **Tavern Native (Adaptive)** that inherits the colours of any SillyTavern theme;
  - **22 Bar Styles** (from classic gradients and neon rails to lunar phases, oil brushstrokes, rosary chains, and ECG heartbeats);
  - **Corner Shape Switcher** (`Auto by theme` / `Rounded` / `Sharp`) protected from external SillyTavern theme overrides;
  - **Per-Character Style Binding** — lock a specific theme, bar style, and corner geometry to an individual character card;
  - **Full / Compact** panel view modes;
  - **Custom CSS** editor with built-in quick presets and font scaling (`Small` / `Normal` / `Large` / `Extra Large`).
- **Token & Prompt Control:**
  - **Context trimming** — send only the last N infoblocks to the model (`all` / `last 3` / `last 2` / `last 1`, default `last 3`); older blocks stay visible in the chat but leave the prompt;
  - **Block language** — `auto` (mirror the story language), `ru` or `en`;
  - Modules that are disabled (thoughts, chronicle) are omitted from the prompt format, not just hidden; notes are sent only while **Inject notes into prompt** is on. The **Show NSFW section** switch only shows or hides that section on the board: the model is still asked for `<nsfw />`.
- **Interactive Memory & QoL:**
  - **Manual Chronicle Control** — add your own events or plot threads with `+`, or delete unwanted model entries with `×` (deleted items are remembered and won't be re-added on chat re-parse; manual entries are merged with the model's own and survive re-parses and thread resolution);
  - **Per-Chat Notepad** with optional prompt injection (`Inject notes into prompt`);
  - **Pinned NPCs** (`☆ / ★`) to keep key characters at the top;
  - **Persistent Accordion State** — collapsed relationship cards stay collapsed across turns;
  - **XML Inspector (`</>`)** to view, copy, or live-edit raw XML (a lenient parser recovers blocks with broken tags/quotes; the **Fix** button on an unreadable block opens the inspector, where the block is corrected by hand and applied);
  - **Slash commands**: `/mib-panel` (alias `/mib`) opens the floating panel, `/mib-tab scene|chronicle|notes` switches tabs, `/mib-theme <id>` switches theme (the style bound to this character when it has one, otherwise the shared theme), `/mib-reset` clears the chronicle edits, `/mib-import-legacy` adds the notes and chronicle edits that version 2.2 kept in this browser to the current chat (asks first);
  - **Export / Import** of the main settings and current-chat data as JSON. Per-character style bindings, pinned NPCs, theme catalogue favourites/recent selections and managed Regex rules are not included in this JSON export; use SillyTavern settings backups to preserve global extension settings.

---

## 📦 Installation

Install via SillyTavern's built-in extension installer using the repository URL, or clone/download it into your third-party extensions folder:

`SillyTavern/public/scripts/extensions/third-party/Mom-Infoblock`

Then:
1. Restart SillyTavern or reload the page.
2. Open **Extensions** → **Mom Infoblock**.
3. Check **Enable Mom Infoblock**.
4. Choose your preferred language (`RU` / `EN`), display mode, and open the `◈` menu on the board to pick your theme and bar style.


### Automatic Regex compatibility

When Mom Infoblock is enabled it manages up to two global rules in SillyTavern's built-in **Regex** extension:

1. `Mom-Infoblock — hide raw XML (display only)` — active when **Hide raw XML from messages** is checked (the default). It hides complete `<mom_infoblock>…</mom_infoblock>` blocks from the displayed message only; it does not delete the original XML, change the model's context, or remove images. This prevents raw infoblock content, including NPC thoughts, from leaking into visible narration when other extensions (such as ExtBlocks or image generators) re-render messages.
2. `Mom-Infoblock — trim model context` — active when **Keep in model context** is set to anything other than `all`. It removes infoblocks older than the chosen window *from the prompt only* (the last kept reply is always left intact), so the chat history view is unaffected.

- No manual Regex import is required. An existing equivalent rule is reused rather than duplicated.
- Keep SillyTavern's built-in Regex extension enabled if you need these compatibility rules.
- Both rules follow their Mom Infoblock settings; do not enable/disable them manually in the Regex UI.
- If you do not experience XML leaks or the rules conflict with your setup, uncheck the corresponding option in Mom Infoblock's settings. The separate **Hide leaked NPC thoughts from visible text** and **Hide chronicle echoes from visible text** cleaners remain available for chats where the model printed blocks as plain text.

---

## 💾 Where data is stored

- **Global settings** (theme, bar style, display mode, etc.) live in SillyTavern's `extension_settings`, so they are part of a SillyTavern settings backup and sync across devices with it.
- **Per-chat data** (notes, hidden chronicle entries, manual events and threads) lives in the chat's `chat_metadata`, so it travels with the chat file when you copy or export a chat.
- Per-character style bindings and pinned NPCs are stored per character (and per group).
- Installations older than 2.3 keep this data in the browser's `localStorage`; version 2.3 imports it automatically on first start and does not write back to `localStorage`. The one exception is the shared entry in which 2.2 kept the notes of all group chats together: it cannot be split between chats, so it is not imported on its own. Run `/mib-import-legacy` in a group chat to add it there.
---

## 🧩 XML Structure & Fields

The extension automatically injects instructions for the model to append a `<mom_infoblock>` block at the end of each reply.

### Scene
- `time` — current time.
- `date` — current date.
- `weather` — current weather or environment.
- `loc` — current location.

### Characters (`<chars>`)
- `icon` — emoji or short visual marker.
- `name` — exact full NPC name.
- `tags` — 1–4 short labels separated by `|`.
- `mood` — short visible emotional state (1–3 words).
- **Supported Presence Tags:**
  `focus` | `рядом` / `near` | `наблюдает` / `watching` | `на периферии` / `background` | `вышел` / `left`

### Relationships (`<rels>`)
- `a` — Affection (`-100` to `100`). Negative values represent **Aversion / Dislike**.
- `ac` — Affection change in this message.
- `tr` — Trust (`-100` to `100`). Negative values represent **Distrust / Suspicion**.
- `tc` — Trust change in this message.
- `l` — Love / Attachment (`-100` to `100`). Negative values represent **Hatred / Destructive Attachment**.
- `lc` — Love change in this message.
- `status` — short relationship phase (1–3 words).

### Chronicle (`<chronicle>`)
- `<event>` — important new event from the current turn.
- `<thread>` — unresolved plot hook or active storyline.
- **Manual Editing:** In the **Chronicle** tab, you can delete any entry using the `×` button or add custom events and threads via the `+` input field. Both automatic and manual entries are included in the state prompt.

### NPC Thoughts (`<thk>`)
- `<t name="EXACT FULL NPC NAME">Private thought</t>`
- Private thoughts are displayed inside the character's relationship card (or in a separate section) and are automatically stripped if they leak into visible narration.

---

## 📝 Notepad (Notes Tab)

The **Notes** tab is a local per-chat scratchpad.

- Notes are saved in the current chat's `chat_metadata` and travel with that chat when it is exported or copied. With **Inject notes into prompt** disabled (the default), they are not added to the model prompt and use no prompt tokens.
- If you enable **Inject notes into prompt** (`Отправлять блокнот модели`) in the settings, non-empty notes are injected into the extension prompt as persistent user memory (indicated by a green dot on the Notes tab).

In short:
- **Inject Notes OFF** = not sent to the model by Mom Infoblock (0 prompt tokens), but still saved with the chat.
- **Inject Notes ON** = manual memory injection.

---

## 🎨 Themes & Bar Styles Catalog

### 37 Built-in Themes
- **Signature & Atmospheric:** `Kanon.exe`, `Nocturne`, `Tavern Native (Adaptive)`, `Revachol Disco`, `VHS 1994`, `Kintsugi Porcelain` *(Light)*, `Bio-Abyss`, `Arcana Tarot`, `Reliquary`, `Aurum`, `Silver Nitrate`, `Case File`, `Obsidian Registry`, `Oracle Moon`, `Blood Moon`.
- **Sci-Fi, Retro & HUD:** `Terminal`, `System Log`, `Neon Quest`, `Pixel Neon`, `Shockwave`, `Lockdown`, `Hot Rod`.
- **Aesthetic & Palette:** `Burgundy`, `Ash Rose`, `Cold Steel`, `Frost White`, `Pink Bite`, `Violet Glass`, `Verdant Grove`, `Sandalwood`.
- **Fandom & Pop-Culture:** `Gengar`, `Spider-Man`, `Venom`, `Gryffindor`, `Slytherin`, `Ravenclaw`, `Hufflepuff`.

`Tavern Native (Adaptive)` takes its background, text and accent colours from the active SillyTavern theme, so one theme follows any UI palette.

### 22 Bar Styles
`Kanon Souls`, `Classic`, `Deep Neon`, `Glass Needle`, `Soft Matte`, `Pixel Blocks`, `Candy Gloss`, `Prism Glass`, `Neon Rails`, `Terminal Segments`, `Heart Meter`, `Constellation Stars`, `Vials`, `Evidence Tape`, `Runic Shards`, `Rosary Chain`, `Sigil Bands`, `Energon`, `Spiderweb`, `Brush Stroke`, `Heartbeat ECG`, `Moon Phases`.

### Corner Geometry (`◈` Menu)
- **Auto (by theme):** automatically applies crisp, sharp corners to retro/brutalist themes (`Kanon.exe`, `Revachol Disco`, `Terminal`, `System Log`, `Case File`, `VHS 1994`, `Neon Quest`, `Lockdown`, `Silver Nitrate`, `Pixel Neon`) and smooth rounded corners to others.
- **Rounded:** forces soft, rounded cards and pill-shaped tags on any theme.
- **Sharp:** forces crisp, square-edged geometry on any theme.

---

## 🛠️ XML Inspector & Custom CSS

- **XML Inspector (`</>`):** View, copy, or manually edit the raw `<mom_infoblock>` XML and apply changes to the current or latest message.
- **Custom CSS:** Write your own CSS rules in the extension settings or insert built-in presets (`Compact thin`, `Bigger text`, `Transparent`, `High contrast`, `Purple glow`).

```css
/* Example Custom CSS */
.mib-board {
    border-color: #5ce1ff;
}
```

---

## 🔒 Privacy & Security

- **Local storage, no separate telemetry:** Infoblock stores its settings and notes in SillyTavern's extension settings and chat metadata. Automatically managed compatibility rules live in SillyTavern's Regex settings. On a normal installation, the extension does not write new data to `localStorage` (it can read older data for migration and uses `localStorage` as a fallback if the SillyTavern context is unavailable).
- **No direct third-party requests:** The extension contains no external network calls, remote scripts or trackers, and does not read API keys. Visual assets are embedded as SVG/CSS. However, the infoblock format and current state are added to the model prompt through SillyTavern during generation. If **Inject notes into prompt** is enabled, your notes are also sent to the model provider configured in SillyTavern. Do not enable that option for notes you do not want to share with your model provider.

---

## 💡 Tips & Standalone Tools

- **Saving Tokens:** **Keep in model context** defaults to `last 3`; choose `last 1` for more aggressive trimming or `all` to keep every XML block. You can also disable **NPC Thoughts** or **Chronicle** to shorten the prompt. Notes stay out of the prompt unless **Inject notes into prompt** is on.
- **Reset button** in the settings clears chronicle edits (manual entries and deletions) but keeps your notes; a confirmation popup guards it.
- **Standalone Dossier & Notepad:** If you only want the Dossier viewer and local Notepad without the XML dashboard, check out the standalone lightweight extension:
  👉 **[KanonNotes](https://github.com/KanonMama/KanonNotes)**


## Mom Effects — optional integration

Mom Infoblock can send the generated scene's **weather, game time and environment** to the standalone [Mom Effects](https://github.com/KanonMama/Mom-Effects) extension. Integration is optional; Infoblock remains fully usable on its own.

Scene metadata includes the visible weather description and a technical `weather_code` (which can hold multiple values, e.g. `heavy_rain,windy`), along with an `environment` hint (`indoor`, `outdoor`, `covered`, `underground`, `vehicle`, `underwater`, `space` or `unknown`). The model may omit or misclassify values; existing older chats may be parsed heuristically.

Mom Effects controls the visuals independently.
