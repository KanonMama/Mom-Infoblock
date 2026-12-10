// Mom Infoblock — scene, relationship and chronicle panel for SillyTavern.
// Nothing leaves the browser: the extension makes no requests, and all data is
// stored by SillyTavern itself (extension settings and the chat file).

const kExtensionName = "Mom-Infoblock";
const kVersion = "2.4.1";
const kPromptInjectionId = "MIB_PromptInjection";

// Key inside extension_settings and chat_metadata.
const kStoreKey = "mom_infoblock";
// Legacy localStorage prefix. It is only read from, to migrate old installs.
const kStoragePrefix = "MIB_";

// SillyTavern switches to its narrow layout at this width too.
const kMobileBreakpoint = 1000;
// Open plot threads kept in the state.
const kMaxThreads = 8;

const kScopeOptions = Object.freeze(["all", "last10", "last3", "last1"]);
const kContextKeepOptions = Object.freeze([0, 3, 2, 1]);

const kSettingsDefaults = Object.freeze({
    Enabled: false,
    Lang: "ru",
    Theme: "nocturne",
    BarStyle: "classic",
    CornerStyle: "auto",
    DisplayMode: "inline",
    DockSide: "right",
    DockPush: true,
    InlineScope: "all",
    ContextKeep: 3,
    ContentLang: "auto",
    HideRaw: true,
    HideThoughtLeaks: true,
    HideChronicleLeaks: false,
    ShowNsfw: true,
    ChronicleEnabled: true,
    ChronicleLimit: 10,
    ActiveTab: "scene",
    SceneViewMode: "full",
    RelationFilter: "top3",
    RelHistory: false,
    FontSize: "normal",
    ThoughtsEnabled: true,
    InjectNotes: false,
    CustomCss: "",
    FloatingLayout: null,
    FloatingCollapsed: false,
    DockCollapsed: false,
    MobilePanelOpen: false
});

let gEnabled = false;
let gLang = "ru";
// The style that is drawn: the shared one below, or the one bound to this character.
let gTheme = "nocturne";
let gBarStyle = "classic";
let gCornerStyle = "auto";
// The shared style of the settings. It is the only one that is saved as the theme.
let gGlobalTheme = "nocturne";
let gGlobalBarStyle = "classic";
let gGlobalCornerStyle = "auto";
let gDisplayMode = "inline";
let gDockSide = "right";
let gDockPush = true;
let gInlineScope = "all";
let gContextKeep = 3;
let gContentLang = "auto";
let gHideRaw = true;
let gHideThoughtLeaks = true;
let gHideChronicleLeaks = false;
let gShowNsfw = true;
let gChronicleEnabled = true;
let gChronicleLimit = 10;
let gActiveTab = "scene";
let gLastRawXml = "";
let gNotes = "";
let gPinnedNpcs = [];
let gSceneViewMode = "full";
let gRelationFilter = "top3";
let gRelHistory = false;
let gCustomCss = "";
let gFontSize = "normal";
let gThoughtsEnabled = true;
let gStyleMenuOpen = false;
let gInjectNotes = false;
let gCollapsedRels = new Set();

// State is always derived from the chat; it is kept in memory only.
const kDefaultState = {
    scene: {
        time: "???",
        date: "???",
        weather: "???",
        weatherCode: "unknown",
        environment: "unknown",
        loc: "???"
    },
    chars: [],
    rels: [],
    thoughts: [],
    chronicle: {
        events: [],
        threads: []
    },
    nsfw: null
};

let gState = Clone(kDefaultState);

// Snapshot of the rolling state for each message that shows a board, so older
// boards keep showing the moment they were written (mesid -> state).
const gBoardStates = new Map();
// Parsed blocks by mesid, for the XML inspector.
const gBoardParsed = new Map();
// Normalized NPC name -> [{ a, tr, l }] in message order, for the history charts.
let gRelSeries = new Map();
// Manual chronicle entries of the current chat.
let gManual = { events: [], threads: [] };
let gCurrentChatId = "";
// Set while the extension itself changes message DOM, so its own observer stays quiet.
let gSuppressObserver = false;
// True between GENERATION_STARTED and GENERATION_ENDED.
let gIsGenerating = false;
// The chat must be shown without the extension's cleaning, but a reply is
// being written: the chat is reloaded when the generation has ended.
let gReloadAfterGeneration = false;

const kLangMap = {
    ru: {
        enable: "Включить Mom Infoblock",
        language: "Язык",
        theme: "Тема",
        displayMode: "Режим отображения",
        displayInline: "В сообщениях",
        displayFloating: "Плавающее окно",
        displayDock: "Боковая панель",
        displayInlineDock: "Сообщения + боковая панель",
        dockSide: "Сторона панели",
        dockLeft: "Слева",
        dockRight: "Справа",
        hideRaw: "Скрывать сырой XML из сообщений",
        hideThoughtLeaks: "Скрывать утёкшие мысли NPC из текста",
        showNsfw: "Показывать NSFW блок",
        chronicleEnabled: "Включить хронику",
        chronicleLimit: "Лимит событий хроники",
        active: "Mom Infoblock активен",
        inactive: "Mom Infoblock отключён",
        currentState: "Текущее состояние:",
        disabledPrompt: "Отключено — промт не инжектится.",
        resetState: "Сбросить состояние",
        reprocess: "Перепарсить чат",
        exportData: "Экспорт данных",
        importData: "Импорт данных",
        importFail: "Импорт не удался. Невалидный JSON.",
        resetConfirm: "Сбросить состояние Mom Infoblock для этого чата?",
        sceneTab: "Сцена",
        chronicleTab: "Хроника",
        notesTab: "Блокнот",
        chars: "Персонажи в сцене",
        rels: "Отношения",
        thoughts: "Мысли NPC",
        chronicle: "Хроника",
        openThreads: "Открытые нити",
        notes: "Блокнот",
        notesPlaceholder: "Твои заметки. Сохраняются локально для этого чата.",
        nsfw: "Интимный контекст",
        fetishes: "Фетиши",
        positions: "Позиции",
        noData: "Нет данных.",
        noNotes: "Пока пусто.",
        floatingTitle: "Mom Infoblock",
        dockTitle: "Mom Infoblock",
        openDock: "Открыть",
        closeDock: "Свернуть",
        noStatus: "не определено",
        affection: "Симпатия",
        trust: "Доверие",
        love: "Любовь",
        aversion: "Неприязнь",
        distrust: "Недоверие",
        hatred: "Ненависть",
        debugXml: "XML",
        copyXml: "Копировать",
        applyXml: "Применить XML",
        closeXml: "Закрыть",
        xmlApplied: "XML применён",
        xmlInvalid: "XML не распознан. Проверь <mom_infoblock>.",
        xmlNoMessage: "Не удалось найти сообщение для правки.",
        sceneFull: "Полный",
        sceneCompact: "Компакт",
        relationFilter: "Фильтр отношений",
        relationTop3: "Топ 3",
        relationTop1: "Топ 1",
        relationChanged: "Только изменившиеся",
        relationAll: "Все",
        noRelationChanges: "Изменений нет",
        applyLatestXml: "Применить к последнему",
        xmlLatestNotFound: "Не найдено последнее сообщение с <mom_infoblock>.",
        customCss: "Custom CSS",
        customCssPlaceholder: "Пиши CSS для Mom Infoblock. Например: .mib-board { border-color: red; }",
        saveCustomCss: "Сохранить CSS",
        clearCustomCss: "Очистить CSS",
        fontSize: "Размер текста",
        fontSmall: "Мелкий",
        fontNormal: "Обычный",
        fontLarge: "Крупный",
        fontXLarge: "Очень крупный",
        thoughtsEnabled: "Включить мысли NPC",
        cssPresetCompactThin: "Тоньше и плотнее",
        cssPresetBiggerText: "Крупнее текст",
        cssPresetTransparent: "Прозрачнее",
        cssPresetHighContrast: "Контрастнее",
        cssPresetPurpleGlow: "Фиолетовое свечение",
        insertPreset: "Вставить пресет",
        dossier: "Досье",
        dossierEmpty: "Описание персонажа не найдено.",
        dossierClose: "Закрыть",
        focus: "в фокусе",
        nearby: "рядом",
        watching: "наблюдает",
        background: "на периферии",
        leftScene: "вышел",
        styleMenu: "Стиль",
        barStyle: "Стиль полос",
        barClassic: "Classic",
        barGlass: "Glass Needle",
        barNeon: "Neon Rails",
        barTerminal: "Terminal Segments",
        barHearts: "Heart Meter",
        barConstellation: "Constellation Stars",
        barVials: "Vials",
        barEvidence: "Evidence Tape",
        barRunic: "Runic Shards",
        barEnergon: "Energon",
        barDeep: "Deep Neon",
        barSoft: "Soft Matte",
        barPixel: "Pixel Blocks",
        barCandy: "Candy Gloss",
        barPrism: "Prism Glass",
        barSigil: "Sigil Bands",
        barRosary: "Rosary Chain",
        barWeb: "Spiderweb",
        barBrush: "Brush Stroke",
        barHeartbeat: "Heartbeat ECG",
        barMoonphases: "Moon Phases",
        barKanon: "Kanon Souls",
        cornerStyle: "Форма углов",
        cornerAuto: "Авто (по теме)",
        cornerRound: "Мягкие (круглые)",
        cornerSharp: "Острые (квадратные)",
        bindCharStyle: "Закрепить стиль за персонажем",
        addEventPlaceholder: "Добавить событие в хронику...",
        addThreadPlaceholder: "Добавить открытую нить...",
        addBtn: "+",
        deleteItem: "Удалить",
        themePreview: "Палитра темы",
        themePreviewMissing: "Превью недоступно",
        injectNotes: "Отправлять блокнот модели"
    },
    en: {
        enable: "Enable Mom Infoblock",
        language: "Language",
        theme: "Theme",
        displayMode: "Display Mode",
        displayInline: "Inline",
        displayFloating: "Floating Window",
        displayDock: "Side Dock",
        displayInlineDock: "Inline + Side Dock",
        dockSide: "Side Dock Position",
        dockLeft: "Left",
        dockRight: "Right",
        hideRaw: "Hide raw XML from messages",
        hideThoughtLeaks: "Hide leaked NPC thoughts from visible text",
        showNsfw: "Show NSFW section",
        chronicleEnabled: "Enable Chronicle",
        chronicleLimit: "Chronicle Event Limit",
        active: "Mom Infoblock is active",
        inactive: "Mom Infoblock is inactive",
        currentState: "Current State:",
        disabledPrompt: "Disabled — not injecting prompts.",
        resetState: "Reset State",
        reprocess: "Reprocess Chat",
        exportData: "Export Data",
        importData: "Import Data",
        importFail: "Import failed. Invalid JSON.",
        resetConfirm: "Reset Mom Infoblock state for this chat?",
        sceneTab: "Scene",
        chronicleTab: "Chronicle",
        notesTab: "Notes",
        chars: "Characters in Scene",
        rels: "Relationships",
        thoughts: "NPC Thoughts",
        chronicle: "Chronicle",
        openThreads: "Open Threads",
        notes: "Notes",
        notesPlaceholder: "Your notes. Stored locally for this chat.",
        nsfw: "Intimate Context",
        fetishes: "Fetishes",
        positions: "Positions",
        noData: "No data.",
        noNotes: "Empty for now.",
        floatingTitle: "Mom Infoblock",
        dockTitle: "Mom Infoblock",
        openDock: "Open",
        closeDock: "Collapse",
        noStatus: "undefined",
        affection: "Affection",
        trust: "Trust",
        love: "Love",
        aversion: "Aversion",
        distrust: "Distrust",
        hatred: "Hatred",
        debugXml: "XML",
        copyXml: "Copy",
        applyXml: "Apply XML",
        closeXml: "Close",
        xmlApplied: "XML applied",
        xmlInvalid: "XML was not recognized. Check <mom_infoblock>.",
        xmlNoMessage: "Could not find message to edit.",
        sceneFull: "Full",
        sceneCompact: "Compact",
        relationFilter: "Relationship Filter",
        relationTop3: "Top 3",
        relationTop1: "Top 1",
        relationChanged: "Changed only",
        relationAll: "All",
        noRelationChanges: "No changes",
        applyLatestXml: "Apply to latest",
        xmlLatestNotFound: "No latest message with <mom_infoblock> found.",
        customCss: "Custom CSS",
        customCssPlaceholder: "Write CSS for Mom Infoblock. Example: .mib-board { border-color: red; }",
        saveCustomCss: "Save CSS",
        clearCustomCss: "Clear CSS",
        fontSize: "Font Size",
        fontSmall: "Small",
        fontNormal: "Normal",
        fontLarge: "Large",
        fontXLarge: "Extra large",
        thoughtsEnabled: "Enable NPC Thoughts",
        cssPresetCompactThin: "Compact thin",
        cssPresetBiggerText: "Bigger text",
        cssPresetTransparent: "More transparent",
        cssPresetHighContrast: "High contrast",
        cssPresetPurpleGlow: "Purple glow",
        insertPreset: "Insert preset",
        dossier: "Dossier",
        dossierEmpty: "Character description not found.",
        dossierClose: "Close",
        focus: "focus",
        nearby: "nearby",
        watching: "watching",
        background: "background",
        leftScene: "left",
        styleMenu: "Style",
        barStyle: "Bar Style",
        barClassic: "Classic",
        barGlass: "Glass Needle",
        barNeon: "Neon Rails",
        barTerminal: "Terminal Segments",
        barHearts: "Heart Meter",
        barConstellation: "Constellation Stars",
        barVials: "Vials",
        barEvidence: "Evidence Tape",
        barRunic: "Runic Shards",
        barEnergon: "Energon",
        barDeep: "Deep Neon",
        barSoft: "Soft Matte",
        barPixel: "Pixel Blocks",
        barCandy: "Candy Gloss",
        barPrism: "Prism Glass",
        barSigil: "Sigil Bands",
        barRosary: "Rosary Chain",
        barWeb: "Spiderweb",
        barBrush: "Brush Stroke",
        barHeartbeat: "Heartbeat ECG",
        barMoonphases: "Moon Phases",
        barKanon: "Kanon Souls",
        cornerStyle: "Corner Shape",
        cornerAuto: "Auto (by theme)",
        cornerRound: "Rounded",
        cornerSharp: "Sharp (square)",
        bindCharStyle: "Bind style to this character",
        addEventPlaceholder: "Add chronicle event...",
        addThreadPlaceholder: "Add open plot thread...",
        addBtn: "+",
        deleteItem: "Delete",
        themePreview: "Theme palette",
        themePreviewMissing: "Preview unavailable",
        injectNotes: "Inject notes into prompt"
    }
};

// Strings added after the first release.
Object.assign(kLangMap.ru, {
    customCss: "Свой CSS",
    notesPlaceholder: "Твои заметки. Хранятся вместе с чатом; уходят модели, если это включено.",
    resetState: "Сбросить правки хроники",
    resetConfirm: "Хроника будет пересобрана из чата: ручные записи удалятся, скрытые вами события и нити вернутся. Заметки и закрепы не изменятся. Продолжить?",
    resetDone: "Правки хроники сброшены",
    importFail: "Импорт не удался: повреждённый JSON.",
    importInvalid: "Импорт не удался: это не файл Mom Infoblock.",
    importDone: "Данные Mom Infoblock импортированы",
    exportDone: "Данные Mom Infoblock сохранены",
    dockPush: "Не перекрывать чат панелью",
    inlineScope: "Плашка в сообщениях",
    scopeAll: "Во всех",
    scopeLast10: "Последние 10",
    scopeLast3: "Последние 3",
    scopeLast1: "Только в последнем",
    contextKeep: "XML в контексте модели",
    keepAll: "Весь, как раньше",
    keep3: "Последние 3 ответа",
    keep2: "Последние 2 ответа",
    keep1: "Последний ответ",
    hideChronicleLeaks: "Скрывать повтор хроники в тексте",
    relHistory: "График истории отношений",
    contentLang: "Язык данных блока",
    contentLangAuto: "Как в истории",
    groupDisplay: "Отображение",
    groupData: "Данные",
    groupPrompt: "Промт",
    groupTools: "Обслуживание",
    pinNpc: "Закрепить NPC",
    unpinNpc: "Открепить NPC",
    collapse: "Свернуть",
    resolveThread: "Нить решена: убрать",
    xmlRecovered: "XML восстановлен с ошибками",
    xmlNotRecognized: "Блок не распознан",
    xmlTruncated: "Блок оборван: ответ не завершён",
    fixXml: "Исправить",
    notesToModel: "→ модели",
    unknownNpc: "Без владельца",
    historyTitle: "Симпатия, доверие и любовь за последние ответы",
    historyEmpty: "Истории пока нет",
    historyOnHint: "График выключен в настройках",
    threadBadge: "нить",
    slashPanel: "Открывает или сворачивает панель Mom Infoblock: open | close | toggle",
    slashTab: "Переключает вкладку Mom Infoblock: scene | chronicle | notes",
    slashReset: "Сбрасывает правки хроники Mom Infoblock (с подтверждением)",
    slashTheme: "Задаёт тему Mom Infoblock по имени, например /mib-theme casefile. У персонажа с закреплённым стилем меняет его стиль, иначе общую тему",
    slashLegacy: "Добавляет в текущий чат заметки и правки хроники, которые старая версия Mom Infoblock хранила в браузере (с подтверждением). Нужно в групповом чате после перехода с 2.2",
    slashLegacyNone: "Записи старой версии для этого чата не найдены.",
    legacyWhatNotes: "заметки",
    legacyWhatHidden: "скрытые записи хроники",
    legacyWhatEvents: "ручные события",
    legacyWhatThreads: "ручные нити",
    legacyImportConfirm: "Добавить в этот чат записи старой версии: {list}? Они добавятся к тому, что уже есть. Старые записи останутся в хранилище браузера.",
    legacyImportCancelled: "Импорт записей старой версии отменён.",
    legacyImportDone: "Записи старой версии добавлены: {list}",
    legacyImportNothing: "Записи старой версии уже есть в этом чате.",
    slashNoPanel: "Панель Mom Infoblock выключена в настройках.",
    slashBadValue: "Неизвестное значение",
    xmlSaving: "XML применён, сохранение чата…",
    xmlSaved: "XML применён, чат сохранён",
    xmlSaveFailed: "XML применён, но чат не сохранён: перезагрузка страницы отменит правку",
    showNsfwHint: "Только показ блока на доске. Модель заполняет <nsfw /> в откровенных сценах независимо от этого переключателя.",
    themeCatalog: "Каталог тем",
    themeSearch: "Найти тему",
    themeAll: "Все",
    themeFavorites: "Избранное",
    themeRecent: "Недавние",
    themeNoMatch: "Подходящих тем нет",
    themeFavoriteAdd: "В избранное",
    themeFavoriteRemove: "Убрать из избранного",
    themeFold: "Свернуть каталог тем",
    themeExpand: "Открыть каталог тем",
    thumbPlace: "Особняк, восточное крыло",
    thumbName: "Ариэль",
    displayModeHint: "Где показывать панель: в сообщениях, плавающим окном или у края экрана.",
    inlineScopeHint: "В каких сообщениях показывать инфоблок.",
    fontHint: "Размер текста на панели.",
    relationFilterHint: "Какие отношения показывать на доске.",
    relHistoryHint: "Рисует рядом с отношениями график симпатии, доверия и любви за последние ответы.",
    thoughtsHint: "Показывать мысли персонажей на доске.",
    chronicleHint: "Показывать вкладку с хроникой событий и открытыми нитями.",
    chronicleLimitHint: "Сколько событий хроники показывать на вкладке.",
    hideRawHint: "Скрывает XML инфоблока в тексте сообщения. Сам блок и данные остаются в чате.",
    hideThoughtLeaksHint: "Убирает из текста сообщения мысли персонажей, если модель написала их вне блока.",
    hideChronicleLeaksHint: "Убирает из текста сообщения повтор хроники, если модель написала его вне блока.",
    contextKeepHint: "Сколько последних блоков XML передаётся модели вместе с историей.",
    contentLangHint: "На каком языке модель заполняет данные блока.",
    injectNotesHint: "Передаёт текст блокнота модели вместе с блоком.",
    launcherLabel: "Инфоблок"
});

Object.assign(kLangMap.en, {
    customCss: "Custom CSS",
    notesPlaceholder: "Your notes. Stored with the chat and sent to the model when enabled.",
    resetState: "Reset chronicle edits",
    resetConfirm: "The chronicle will be rebuilt from the chat: manual entries are deleted and the events and threads you hid come back. Notes and pins stay untouched. Continue?",
    resetDone: "Chronicle edits reset",
    importFail: "Import failed: broken JSON.",
    importInvalid: "Import failed: not a Mom Infoblock file.",
    importDone: "Mom Infoblock data imported",
    exportDone: "Mom Infoblock data saved",
    dockPush: "Keep the chat clear of the panel",
    inlineScope: "Board in messages",
    scopeAll: "Everywhere",
    scopeLast10: "Last 10",
    scopeLast3: "Last 3",
    scopeLast1: "Last one only",
    contextKeep: "XML in the model context",
    keepAll: "Everything, as before",
    keep3: "Last 3 replies",
    keep2: "Last 2 replies",
    keep1: "Last reply",
    hideChronicleLeaks: "Hide chronicle echoes in the text",
    relHistory: "Relationship history chart",
    contentLang: "Block data language",
    contentLangAuto: "Same as the story",
    groupDisplay: "Display",
    groupData: "Data",
    groupPrompt: "Prompt",
    groupTools: "Maintenance",
    pinNpc: "Pin NPC",
    unpinNpc: "Unpin NPC",
    collapse: "Collapse",
    resolveThread: "Thread resolved: remove",
    xmlRecovered: "XML recovered with errors",
    xmlNotRecognized: "Block not recognized",
    xmlTruncated: "Block is cut off: unfinished reply",
    fixXml: "Fix",
    notesToModel: "→ model",
    unknownNpc: "No owner",
    historyTitle: "Affection, trust and love over the recent replies",
    historyEmpty: "No history yet",
    historyOnHint: "The chart is disabled in settings",
    threadBadge: "thread",
    slashPanel: "Opens or collapses the Mom Infoblock panel: open | close | toggle",
    slashTab: "Switches the Mom Infoblock tab: scene | chronicle | notes",
    slashReset: "Resets Mom Infoblock chronicle edits (asks first)",
    slashTheme: "Sets the Mom Infoblock theme by name, for example /mib-theme casefile. Changes the bound style of a character that has one, otherwise the shared theme",
    slashLegacy: "Adds the notes and chronicle edits that an older Mom Infoblock kept in this browser to the current chat (asks first). Needed in a group chat after upgrading from 2.2",
    slashLegacyNone: "No entries of an older version were found for this chat.",
    legacyWhatNotes: "notes",
    legacyWhatHidden: "hidden chronicle entries",
    legacyWhatEvents: "manual events",
    legacyWhatThreads: "manual threads",
    legacyImportConfirm: "Add these entries of the older version to this chat: {list}? They are added to what the chat already has. The old entries stay in the browser storage.",
    legacyImportCancelled: "Import of the older entries was cancelled.",
    legacyImportDone: "Entries of the older version added: {list}",
    legacyImportNothing: "The entries of the older version are already in this chat.",
    slashNoPanel: "The Mom Infoblock panel is disabled in settings.",
    slashBadValue: "Unknown value",
    xmlSaving: "XML applied, saving the chat…",
    xmlSaved: "XML applied, chat saved",
    xmlSaveFailed: "XML applied, but the chat was not saved: reloading the page will undo it",
    showNsfwHint: "Only shows or hides the section on the board. The model still fills <nsfw /> in explicit scenes regardless of this switch.",
    themeCatalog: "Theme catalog",
    themeSearch: "Find a theme",
    themeAll: "All",
    themeFavorites: "Favourites",
    themeRecent: "Recent",
    themeNoMatch: "No matching themes",
    themeFavoriteAdd: "Add to favourites",
    themeFavoriteRemove: "Remove from favourites",
    themeFold: "Fold the theme catalog",
    themeExpand: "Open the theme catalog",
    thumbPlace: "Manor, east wing",
    thumbName: "Ariel",
    displayModeHint: "Where the panel is shown: in the messages, as a floating window or at the edge of the screen.",
    inlineScopeHint: "In which messages the block is shown.",
    fontHint: "Text size of the panel.",
    relationFilterHint: "Which relations to show on the board.",
    relHistoryHint: "Draws the history of affection, trust and love over the latest replies next to the relations.",
    thoughtsHint: "Show the thoughts of the characters on the board.",
    chronicleHint: "Show the tab with the chronicle of events and open threads.",
    chronicleLimitHint: "How many chronicle events to show on the tab.",
    hideRawHint: "Hides the XML of the block in the message text. The block and its data stay in the chat.",
    hideThoughtLeaksHint: "Removes the characters' thoughts from the message text when the model wrote them outside the block.",
    hideChronicleLeaksHint: "Removes the chronicle echo from the message text when the model wrote it outside the block.",
    contextKeepHint: "How many of the latest XML blocks are sent to the model with the history.",
    contentLangHint: "The language the model fills the block with.",
    injectNotesHint: "Sends the text of the notepad to the model together with the block.",
    launcherLabel: "Infoblock"
});

// Block data language, as the model is told to name it. "auto" follows the story.
const kContentLangOptions = Object.freeze([
    "auto", "ru", "en", "uk", "de", "es", "fr", "it", "pt", "pl", "tr", "zh", "ja", "ko"
]);
const kContentLangNames = Object.freeze({
    ru: "Russian", en: "English", uk: "Ukrainian", de: "German", es: "Spanish", fr: "French",
    it: "Italian", pt: "Portuguese", pl: "Polish", tr: "Turkish", zh: "Chinese", ja: "Japanese", ko: "Korean"
});

// One prompt for every UI language: only the content language rule and the
// optional modules vary.
function BuildSystemPrompt() {
    const named = kContentLangNames[gContentLang] || (gContentLang === "auto" ? "" : kContentLangNames[gLang]) || "";
    const languageRule = named
        ? `All descriptive attribute values and text content must be in ${named}; preserve NPC names exactly.`
        : "All descriptive attribute values and text content must be in the same language as the story narration; preserve NPC names exactly.";
    const chronicleOn = gChronicleEnabled;
    const thoughtsOn = gThoughtsEnabled;

    const chronicleFormat = chronicleOn
        ? `<chronicle>
<event></event>
<thread></thread>
<resolved></resolved>
</chronicle>
`
        : "";
    const thoughtsFormat = thoughtsOn
        ? `<thk>
<t name="EXACT FULL NPC NAME">PRIVATE THOUGHT</t>
</thk>
`
        : "";
    const chronicleRules = chronicleOn
        ? `
Chronicle:
- Add only important new events from this response: at most 3, maximum 18 words each
- Add only unresolved plot hooks: at most 4 <thread> elements
- When a hook is resolved in this response, do not list it again: wrap its wording in <resolved></resolved>
- Do not repeat old events, rephrase old threads, or state guesses as facts
- Omit <chronicle> if nothing important changed
- Never duplicate chronicle content in visible narrative
` : "";
    const thoughtRules = thoughtsOn
        ? `
Private thoughts:
- Put thoughts only inside one <thk> block, never in visible narrative
- Every thought must use exactly <t name="EXACT FULL NPC NAME">PRIVATE THOUGHT</t>
- The name attribute is mandatory and must exactly match a <c name="">
- Never put raw text directly inside <thk>
- Use at most one immediate private thought per NPC
- Each thought: one sentence, maximum 25 words
- No markdown, quotes, asterisks, or brackets
` : "";
    const verifyRules = [
        chronicleOn ? "Every <resolved> wording matches an open <thread>" : "",
        thoughtsOn ? "Every thought has a valid <t name=\"\"> owner matching <chars>" : "",
        thoughtsOn ? "No raw text exists directly inside <thk>" : "",
        chronicleOn || thoughtsOn ? "Thoughts and chronicle content do not appear in visible narrative" : ""
    ].filter(Boolean).map(line => `- ${line}`).join("\n");

    return `Mom Infoblock:
Append exactly one concise XML block at the end of every assistant response.
${languageRule}
Weather classification (technical attribute, not displayed): weather_code is a comma-separated list of one or more of these English codes: clear, cloudy, rain, heavy_rain, drizzle, thunderstorm, snow, blizzard, fog, sandstorm, windy, unknown. Keep weather as a natural-language description. Include every explicitly established independent phenomenon (for example heavy_rain,windy or snow,fog). Never add codes for phenomena not established in the scene. Use only heavy_rain instead of rain when rain is heavy; use only blizzard instead of snow when a blizzard is present. Do not combine clear or cloudy with precipitation; use clear, cloudy or unknown alone when appropriate. Classify phenomena, not temperature: "cold", "cool", "hot" and "frosty" alone are unknown. Old single codes remain valid. The technical attribute must contain no spaces.
Scene environment (technical attribute, not displayed): choose exactly one English code for environment: outdoor (open air), indoor (inside a building), covered (outdoors under a roof or canopy), underground (cave, basement, dungeon), vehicle (inside a car, train, aircraft or spacecraft), underwater (submerged), space (exposed to vacuum), unknown (unclear). Use scene context, not weather. Keep weather as the outside weather even when indoors. Never guess from time of day alone.
Determine weather_code and environment independently from the scene context. Always fill both attributes with the most appropriate allowed technical codes. Use "unknown" only when the corresponding information cannot be determined from the scene. Never leave these attributes empty in the generated XML.

Format:
<mom_infoblock time="" date="" weather="" weather_code="" loc="" environment="">
<chars>
<c icon="" name="" tags="" mood="" />
</chars>
<rels>
<rel source="" target="{{user}}" a="" ac="" tr="" tc="" l="" lc="" status="" />
</rels>
${chronicleFormat}${thoughtsFormat}<nsfw f="" p="" />
</mom_infoblock>

Output:
- Output exactly one <mom_infoblock> at the very end of the response
- Do not write commentary, summaries, lists, or any text after it
- Use only the XML elements shown above
- Omit optional sections when they have no relevant content
- Never include {{user}} as an NPC or assign thoughts to {{user}}

Characters:
- Add one <c /> per NPC present or explicitly leaving the scene
- Use the same exact full NPC name in <c name="">, <rel source="">, and <t name="">
- Never shorten, translate, or alter NPC names
- tags: 1-4 short labels separated by |
- Allowed presence tags: focus | near | watching | background | left
- Use at most one presence tag per NPC
- tags must not contain actions, explanations, or sentences
- mood: 1-3 words describing visible current emotion; leave empty if unclear
- Do not repeat mood in tags

Relationships:
- Add up to 3 <rel /> elements for relevant NPC feelings toward {{user}}
- source: exact full name from <chars>; target: {{user}}
- a, tr, l: integers from -100 to 100
- ac, tc, lc: change this response, normally from -5 to +5
- Negative a means aversion, negative tr means distrust, negative l means hatred or destructive attachment
- status: 1-3 words naming only the relationship phase, never a sentence or event
${chronicleRules}${thoughtRules}
NSFW:
- Use <nsfw /> only for explicitly intimate scenes
- Place it inside <mom_infoblock>, immediately before </mom_infoblock>
${verifyRules ? `
Before sending, verify:
${verifyRules}` : ""}`;
}

function T(key) {
    return kLangMap[gLang]?.[key] ?? key;
}

function Clone(value) {
    return JSON.parse(JSON.stringify(value));
}

function EscapeHtml(value) {
    return String(value ?? "")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
}

function Clamp(value, min, max) {
    const n = parseInt(value, 10);
    if (Number.isNaN(n)) return 0;
    return Math.max(min, Math.min(max, n));
}

function LimitText(value, maxChars = 180) {
    const clean = String(value ?? "").replace(/\s+/g, " ").trim();
    if (clean.length <= maxChars) return clean;
    return clean.slice(0, maxChars).replace(/\s+\S*$/, "").trim();
}

function NormalizeText(value) {
    return String(value ?? "")
        .toLowerCase()
        .replace(/[«»„“”"']/g, "")
        .replace(/[—–]/g, "-")
        .replace(/\s+/g, " ")
        .trim();
}

function NormalizeName(value) {
    return NormalizeText(value);
}

function StripNameDecorators(value) {
    return String(value ?? "")
        .replace(/[*_~`"“”„]/g, "")
        .replace(/[(){}\[\]]/g, " ")
        .replace(/\s+/g, " ")
        .trim();
}

// Two names are the same NPC when they are identical, or when the shorter one
// is a single part of the longer one and that part is unique in the roster:
// "Тихон" matches "Тихон Савельев", but "Анна" never silently picks one of two
// Annas. Diminutives are not guessed: the prompt asks for exact full names.
function CountNameOwners(part, allNpcNames = []) {
    const owners = new Set();
    for (const name of allNpcNames) {
        const clean = NormalizeName(StripNameDecorators(name));
        if (clean.split(/\s+/).includes(part)) owners.add(clean);
    }
    return owners.size;
}

function NamesLikelyMatch(a, b, allNpcNames = []) {
    const aClean = NormalizeName(StripNameDecorators(a));
    const bClean = NormalizeName(StripNameDecorators(b));
    if (!aClean || !bClean) return false;
    if (aClean === bClean) return true;

    const aParts = aClean.split(/\s+/);
    const bParts = bClean.split(/\s+/);
    const short = aParts.length < bParts.length ? aClean : bParts.length < aParts.length ? bClean : "";
    if (!short) return false;

    const longParts = short === aClean ? bParts : aParts;
    if (!longParts.includes(short)) return false;
    return CountNameOwners(short, allNpcNames) <= 1;
}

function ThoughtOwnerMatchesNpc(thoughtName, npcName, allNpcNames = []) {
    return NamesLikelyMatch(thoughtName, npcName, allNpcNames);
}

function ParsePresenceState(tags = []) {
    const normalized = tags.map(tag => NormalizeName(tag));

    if (normalized.some(tag => ["focus"].includes(tag))) {
        return { key: "focus", cls: "mib-presence-focus" };
    }

    if (normalized.some(tag => ["рядом", "near"].includes(tag))) {
        return { key: "nearby", cls: "mib-presence-near" };
    }

    if (normalized.some(tag => ["наблюдает", "watching"].includes(tag))) {
        return { key: "watching", cls: "mib-presence-watch" };
    }

    if (normalized.some(tag => ["на периферии", "background"].includes(tag))) {
        return { key: "background", cls: "mib-presence-background" };
    }

    if (normalized.some(tag => ["вышел", "left"].includes(tag))) {
        return { key: "leftScene", cls: "mib-presence-left" };
    }

    return null;
}

function IsPresenceTag(tag) {
    const normalized = NormalizeName(tag);

    return [
        "focus",
        "рядом",
        "near",
        "наблюдает",
        "watching",
        "на периферии",
        "background",
        "вышел",
        "left"
    ].includes(normalized);
}

function GetPresencePriority(char) {
    const key = char?.presence?.key || "";

    const priorities = {
        focus: 0,
        nearby: 1,
        watching: 2,
        background: 3,
        leftScene: 4
    };

    return priorities[key] ?? 10;
}

function GetContextSafe() {
    try {
        return SillyTavern.getContext();
    } catch {
        return {};
    }
}

function GetUserName() {
    const stContext = GetContextSafe();

    return (
        stContext.name1 ||
        stContext.chatMetadata?.persona ||
        stContext.user?.name ||
        "User"
    );
}

// ---- storage --------------------------------------------------------
// Global preferences live in the core's extension_settings, so they are part of
// a SillyTavern settings backup. Notes, hidden chronicle items and manual
// chronicle entries live in chat_metadata, so they travel with the chat file.
// Without a core context both fall back to the legacy localStorage layout.

// Parsed JSON, or the fallback when the text is empty or not JSON.
function SafeJsonParse(raw, fallback = null) {
    try {
        return raw ? JSON.parse(raw) : fallback;
    } catch {
        return fallback;
    }
}

let gUseCoreSettings = false;

function GetChatId() {
    const stContext = GetContextSafe();
    // Core helper that knows about group chats; characters[...].chat is the
    // private chat of whichever member spoke last and is wrong for groups.
    return String(stContext.getCurrentChatId?.() || stContext.chatId || "default");
}

function GetCharacterKey() {
    const stContext = GetContextSafe();
    if (stContext.groupId) return `group:${stContext.groupId}`;
    const char = stContext.characters?.[stContext.characterId];
    return char?.avatar || char?.name || stContext.name2 || "default_char";
}

function GetCoreExtensionSettings() {
    const stContext = GetContextSafe();
    const settings = stContext.extensionSettings;
    return settings && typeof settings === "object" ? settings : null;
}

function GetStoreRoot() {
    if (!gUseCoreSettings) return null;
    const settings = GetCoreExtensionSettings();
    if (!settings) {
        gUseCoreSettings = false;
        return null;
    }
    let root = settings[kStoreKey];
    if (!root || typeof root !== "object") {
        root = { settings: {}, characters: {} };
        settings[kStoreKey] = root;
    }
    return root;
}

function StoreGet(key, fallback) {
    const root = GetStoreRoot();
    if (root) {
        const value = root.settings[key];
        return value === undefined ? fallback : value;
    }
    return localStorage.getItem(kStoragePrefix + key) ?? fallback;
}

function StoreSet(key, value) {
    const root = GetStoreRoot();
    if (root) {
        root.settings[key] = value;
        return;
    }
    try {
        localStorage.setItem(kStoragePrefix + key, String(value));
    } catch { /* storage is full or blocked: the setting stays in memory */ }
}

function QueueSaveSettings() {
    GetContextSafe().saveSettingsDebounced?.();
}

function QueueSaveMetadata() {
    GetContextSafe().saveMetadataDebounced?.();
}

function ReadBool(key, fallback) {
    const value = StoreGet(key, fallback);
    return value === true || value === "true";
}

function ReadString(key, fallback) {
    const value = StoreGet(key, fallback);
    return value == null || value === "" ? fallback : String(value);
}

function ReadChoice(key, fallback, allowed) {
    const value = ReadString(key, String(fallback));
    return allowed.map(String).includes(value) ? value : String(fallback);
}

// One-time import of the localStorage layout used before 2.3.
function MigrateLegacySettings(root) {
    if (root.migrated) return;
    const hasLegacy = Object.keys(kSettingsDefaults)
        .some(key => localStorage.getItem(kStoragePrefix + key) !== null);
    if (hasLegacy) {
        try {
            for (const [key, fallback] of Object.entries(kSettingsDefaults)) {
                const legacy = localStorage.getItem(kStoragePrefix + key);
                if (legacy === null || root.settings[key] !== undefined) continue;
                if (typeof fallback === "boolean") root.settings[key] = legacy === "true";
                else if (typeof fallback === "number") root.settings[key] = parseInt(legacy, 10) || fallback;
                else if (legacy) root.settings[key] = SafeJsonParse(legacy, legacy);
            }
            // Pinned NPCs used to be one global list.
            const pinned = SafeJsonParse(localStorage.getItem(`${kStoragePrefix}PinnedNpcs`), []);
            if (Array.isArray(pinned) && pinned.length) LoadCharacterStore().pinned = pinned;
        } catch (error) {
            console.warn("[MIB] Legacy settings migration failed:", error);
        }
    }
    root.migrated = true;
    QueueSaveSettings();
}

// Per-character preferences (bound style, pinned NPCs). Reading never creates
// an entry; LoadCharacterStore() does.
function PeekCharacterStore() {
    const root = GetStoreRoot();
    if (!root) return null;
    if (!root.characters || typeof root.characters !== "object") root.characters = {};
    const entry = root.characters[GetCharacterKey()];
    return entry && typeof entry === "object" ? entry : null;
}

function LoadCharacterStore() {
    const root = GetStoreRoot();
    if (!root) return {};
    if (!root.characters || typeof root.characters !== "object") root.characters = {};
    const key = GetCharacterKey();
    if (!root.characters[key] || typeof root.characters[key] !== "object") root.characters[key] = {};
    return root.characters[key];
}

function GetCharStyle() {
    if (!GetStoreRoot()) {
        const legacy = SafeJsonParse(localStorage.getItem(`${kStoragePrefix}CharStyle_${GetCharacterKey()}`), null);
        return legacy && typeof legacy === "object" ? legacy : null;
    }
    const style = PeekCharacterStore()?.style;
    return style && typeof style === "object" ? style : null;
}

function HasCharacterBoundStyle() {
    return Boolean(GetCharStyle());
}

function SaveCharacterBoundStyle() {
    const root = GetStoreRoot();
    const style = { theme: gTheme, barStyle: gBarStyle, cornerStyle: gCornerStyle };
    if (root) {
        LoadCharacterStore().style = style;
        QueueSaveSettings();
        return;
    }
    try {
        localStorage.setItem(`${kStoragePrefix}CharStyle_${GetCharacterKey()}`, JSON.stringify(style));
    } catch { /* ignore */ }
}

function ClearCharacterBoundStyle() {
    const root = GetStoreRoot();
    if (root) {
        delete LoadCharacterStore().style;
        QueueSaveSettings();
        return;
    }
    localStorage.removeItem(`${kStoragePrefix}CharStyle_${GetCharacterKey()}`);
}

function LoadCharacterBoundStyleIfPresent() {
    const style = GetCharStyle();
    if (!style) return false;

    // The option lists hold [value, label] pairs.
    if (kThemeOptions.some(([value]) => value === style.theme)) gTheme = style.theme;
    if (kBarStyleOptions.some(([value]) => value === style.barStyle)) gBarStyle = style.barStyle;
    if (["auto", "round", "sharp"].includes(style.cornerStyle)) gCornerStyle = style.cornerStyle;
    return true;
}

// The drawn style starts from the shared one; a style bound to this character
// is applied on top of it.
function LoadGlobalStyle() {
    gGlobalTheme = ReadString("Theme", kSettingsDefaults.Theme);
    gGlobalBarStyle = ReadString("BarStyle", kSettingsDefaults.BarStyle);
    gGlobalCornerStyle = ReadChoice("CornerStyle", kSettingsDefaults.CornerStyle, ["auto", "round", "sharp"]);
    gTheme = gGlobalTheme;
    gBarStyle = gGlobalBarStyle;
    gCornerStyle = gGlobalCornerStyle;
    return LoadCharacterBoundStyleIfPresent();
}

// A style picked in the menu belongs to this character when one is bound to
// it, and to the shared settings otherwise. The other one stays as it was.
function SaveStyleChoice() {
    if (HasCharacterBoundStyle()) {
        SaveCharacterBoundStyle();
    } else {
        gGlobalTheme = gTheme;
        gGlobalBarStyle = gBarStyle;
        gGlobalCornerStyle = gCornerStyle;
    }
    SaveSettings();
}

// Before 2.3 every character had its own localStorage key with the bound style.
// They are copied into the settings store once; the old keys are left in place.
function MigrateLegacyCharacterStyles(root) {
    if (root.characterStylesMigrated) return;
    const prefix = `${kStoragePrefix}CharStyle_`;

    try {
        if (!root.characters || typeof root.characters !== "object") root.characters = {};

        for (const key of Object.keys(localStorage)) {
            if (!key.startsWith(prefix)) continue;

            const legacy = SafeJsonParse(localStorage.getItem(key), null);
            if (!legacy || typeof legacy !== "object") continue;

            const theme = kThemeOptions.some(([value]) => value === legacy.theme) ? legacy.theme : null;
            const barStyle = kBarStyleOptions.some(([value]) => value === legacy.barStyle) ? legacy.barStyle : null;
            const cornerStyle = ["auto", "round", "sharp"].includes(legacy.cornerStyle) ? legacy.cornerStyle : null;
            if (!theme && !barStyle && !cornerStyle) continue;

            const characterKey = key.slice(prefix.length);
            const entry = root.characters[characterKey] && typeof root.characters[characterKey] === "object"
                ? root.characters[characterKey]
                : (root.characters[characterKey] = {});
            // A style saved in 2.3 wins over the old one.
            if (!entry.style || typeof entry.style !== "object") {
                entry.style = { theme: theme || kSettingsDefaults.Theme, barStyle: barStyle || kSettingsDefaults.BarStyle, cornerStyle: cornerStyle || kSettingsDefaults.CornerStyle };
            }
        }
    } catch (error) {
        console.warn("[MIB] Legacy character styles migration failed:", error);
        return;
    }

    root.characterStylesMigrated = true;
    QueueSaveSettings();
}

function LoadPinnedNpcs() {
    const pinned = GetStoreRoot()
        ? PeekCharacterStore()?.pinned
        : SafeJsonParse(localStorage.getItem(`${kStoragePrefix}PinnedNpcs`), []);
    gPinnedNpcs = Array.isArray(pinned) ? pinned.filter(item => typeof item === "string" && item) : [];
}

function SavePinnedNpcs() {
    const root = GetStoreRoot();
    if (root) {
        LoadCharacterStore().pinned = [...gPinnedNpcs];
        QueueSaveSettings();
        return;
    }
    try {
        localStorage.setItem(`${kStoragePrefix}PinnedNpcs`, JSON.stringify(gPinnedNpcs));
    } catch { /* ignore */ }
}

// ---- per-chat data --------------------------------------------------

function PeekChatStoreRoot() {
    const metadata = GetContextSafe().chatMetadata;
    let root = metadata && typeof metadata === "object" ? metadata[kStoreKey] : null;
    return root && typeof root === "object" ? root : null;
}

function LoadChatStoreRoot() {
    const metadata = GetContextSafe().chatMetadata;
    if (!metadata || typeof metadata !== "object") return null;
    let root = metadata[kStoreKey];
    if (!root || typeof root !== "object") {
        root = {};
        metadata[kStoreKey] = root;
    }
    return root;
}

// "default" is the id of "no chat is open"; 2.2.2 also filed every group
// chat under it. That shared pool belongs to no single chat, so it is read
// only by ImportLegacyChatData(), when the user asks for it.
function LegacyChatValue(suffix, fallback) {
    if (!gCurrentChatId || gCurrentChatId === "default") return fallback;
    const raw = localStorage.getItem(`${kStoragePrefix}${suffix}_${gCurrentChatId}`);
    return raw === null ? fallback : raw;
}

// Notes and chronicle edits used to be stored per chat in localStorage. Only
// the entries of this very chat are imported. The shared "default" pool of the
// 2.2.2 group chats mixes several chats and is never copied on its own; it is
// added to a chat by /mib-import-legacy instead.
function MigrateLegacyChatStore(root) {
    if (root.migrated) return;
    if (!gCurrentChatId || gCurrentChatId === "default") return;

    const legacyValue = suffix => localStorage.getItem(`${kStoragePrefix}${suffix}_${gCurrentChatId}`);

    try {
        if (typeof root.notes !== "string") {
            const notes = legacyValue("Notes");
            if (notes !== null) root.notes = notes;
        }
        if (!Array.isArray(root.dismissed)) {
            const dismissed = SafeJsonParse(legacyValue("DismissedChronicle"), null);
            if (Array.isArray(dismissed)) root.dismissed = dismissed;
        }
        if (!Array.isArray(root.manualEvents) || !Array.isArray(root.manualThreads)) {
            const legacyChronicle = SafeJsonParse(legacyValue("State"), null)?.chronicle;
            const events = legacyChronicle?.manualEvents;
            const threads = legacyChronicle?.manualThreads;
            if (Array.isArray(events)) root.manualEvents = events;
            if (Array.isArray(threads)) root.manualThreads = threads;
        }
    } catch (error) {
        console.warn("[MIB] Legacy chat data migration failed:", error);
    }
    root.migrated = true;
    QueueSaveMetadata();
}

// What an older version kept in localStorage for the chat that is open: its
// own entries and, in a group chat, the shared pool of 2.2.2. Nothing is
// changed here. Returns null when there is nothing to import.
function PeekLegacyChatData() {
    const sources = [];
    if (gCurrentChatId && gCurrentChatId !== "default") sources.push(gCurrentChatId);
    if (GetContextSafe().groupId && !sources.includes("default")) sources.push("default");

    const found = { notes: [], dismissed: [], manualEvents: [], manualThreads: [] };
    for (const id of sources) {
        const read = suffix => localStorage.getItem(`${kStoragePrefix}${suffix}_${id}`);
        const notes = read("Notes");
        if (notes) found.notes.push(notes);
        const dismissed = SafeJsonParse(read("DismissedChronicle"), null);
        if (Array.isArray(dismissed)) found.dismissed.push(...dismissed);
        const chronicle = SafeJsonParse(read("State"), null)?.chronicle;
        if (Array.isArray(chronicle?.manualEvents)) found.manualEvents.push(...chronicle.manualEvents);
        if (Array.isArray(chronicle?.manualThreads)) found.manualThreads.push(...chronicle.manualThreads);
    }
    const strings = list => list.filter(item => typeof item === "string" && item);

    const legacy = {
        notes: found.notes.join("\n\n"),
        dismissed: strings(found.dismissed),
        manualEvents: strings(found.manualEvents),
        manualThreads: strings(found.manualThreads)
    };
    return legacy.notes || legacy.dismissed.length || legacy.manualEvents.length || legacy.manualThreads.length ? legacy : null;
}

// Adds old entries to the chat that is open. What the chat already has stays,
// and the old entries are left in place as they were.
function ImportLegacyChatData(legacy) {
    const notes = String(legacy.notes || "").trim();
    const current = gNotes.replace(/\s+$/, "");
    let notesAdded = false;
    if (notes && !current.includes(notes)) {
        gNotes = current ? `${current}\n\n${notes}` : notes;
        notesAdded = true;
    }

    const known = (list, item) => list.some(existing => NormalizeText(existing) === NormalizeText(item));
    const dismissed = GetDismissedChronicleSet();
    let hiddenAdded = 0;
    for (const item of legacy.dismissed) {
        if (!known([...dismissed], item)) {
            dismissed.add(item);
            hiddenAdded++;
        }
    }

    const newEvents = legacy.manualEvents.filter(item => !known(gManual.events, item));
    const newThreads = legacy.manualThreads.filter(item => !known(gManual.threads, item));
    gManual = {
        events: [...gManual.events, ...newEvents],
        threads: [...gManual.threads, ...newThreads]
    };

    SaveNotes();
    SaveDismissedChronicleSet(dismissed);
    SaveManualChronicle();
    ReprocessChat();
    InjectPrompt();
    SyncNotesTextareas();

    return { notesAdded, hiddenAdded, eventsAdded: newEvents.length, threadsAdded: newThreads.length };
}

// The shared pool of 2.2.2 is never written again, so it stays as it was.
function LegacyChatKeyCanBeWritten() {
    return Boolean(gCurrentChatId) && gCurrentChatId !== "default";
}

function LoadNotes() {
    const root = PeekChatStoreRoot();
    if (root) {
        gNotes = typeof root.notes === "string" ? root.notes : "";
        return;
    }
    gNotes = LegacyChatValue("Notes", "") || "";
}

function SaveNotes() {
    const root = LoadChatStoreRoot();
    if (root) {
        root.notes = gNotes || "";
        QueueSaveMetadata();
        return;
    }
    if (!LegacyChatKeyCanBeWritten()) return;
    try {
        localStorage.setItem(`${kStoragePrefix}Notes_${gCurrentChatId}`, gNotes || "");
    } catch { /* ignore */ }
}

function GetDismissedChronicleSet() {
    const root = PeekChatStoreRoot();
    let list;
    if (root) {
        list = root.dismissed;
    } else {
        list = SafeJsonParse(LegacyChatValue("DismissedChronicle", "null"), null);
    }
    return new Set(Array.isArray(list) ? list.filter(item => typeof item === "string") : []);
}

function AddDismissedChronicleItem(text) {
    const norm = NormalizeText(text);
    if (!norm) return;
    const set = GetDismissedChronicleSet();
    set.add(norm);
    SaveDismissedChronicleSet(set);
}

function SaveDismissedChronicleSet(set) {
    const list = [...set].filter(item => typeof item === "string" && item);
    const root = LoadChatStoreRoot();
    if (root) {
        root.dismissed = list;
        QueueSaveMetadata();
        return;
    }
    if (!LegacyChatKeyCanBeWritten()) return;
    try {
        localStorage.setItem(`${kStoragePrefix}DismissedChronicle_${gCurrentChatId}`, JSON.stringify(list));
    } catch { /* ignore */ }
}

function LoadManualChronicle() {
    const root = PeekChatStoreRoot();
    const legacyState = root ? null : SafeJsonParse(LegacyChatValue("State", "null"), null);
    const pick = (value, legacyValue) => Array.isArray(value)
        ? value.filter(item => typeof item === "string")
        : Array.isArray(legacyValue) ? legacyValue.filter(item => typeof item === "string") : [];
    gManual = {
        events: pick(root?.manualEvents, legacyState?.chronicle?.manualEvents),
        threads: pick(root?.manualThreads, legacyState?.chronicle?.manualThreads)
    };
}

function SaveManualChronicle() {
    const root = LoadChatStoreRoot();
    if (root) {
        root.manualEvents = [...gManual.events];
        root.manualThreads = [...gManual.threads];
        QueueSaveMetadata();
        return;
    }
    if (!LegacyChatKeyCanBeWritten()) return;
    try {
        const legacyState = { chronicle: { manualEvents: [...gManual.events], manualThreads: [...gManual.threads] } };
        localStorage.setItem(`${kStoragePrefix}State_${gCurrentChatId}`, JSON.stringify(legacyState));
    } catch { /* ignore */ }
}

// ---- messages to the user -------------------------------------------

// Small self-made toast; the extension does not depend on other globals.
function ShowToast(kind, message) {
    try {
        let host = document.getElementById("mib_toast_host");
        if (!host) {
            host = document.createElement("div");
            host.id = "mib_toast_host";
            document.body.appendChild(host);
        }
        const toast = document.createElement("div");
        toast.className = `mib-toast mib-toast-${kind}`;
        toast.textContent = message;
        host.appendChild(toast);
        setTimeout(() => toast.classList.add("mib-toast-out"), 2600);
        setTimeout(() => toast.remove(), 3100);
    } catch {
        console.log(`[MIB] ${message}`);
    }
}

// Confirmation through the SillyTavern popup, with the native dialog as fallback.
function ConfirmAsync(text) {
    const stContext = GetContextSafe();
    if (typeof stContext.callGenericPopup === "function") {
        try {
            return Promise.resolve(stContext.callGenericPopup(text, 2))
                .then(result => result === true || result === 1);
        } catch (error) {
            console.warn("[MIB] Popup failed, using confirm():", error);
        }
    }
    return Promise.resolve(Boolean(window.confirm(text)));
}

function IsUserLikeName(name) {
    const n = NormalizeName(name);
    const user = NormalizeName(GetUserName());

    return !n ||
        n === "{{user}}" ||
        n === "user" ||
        n === "you" ||
        n === "ты" ||
        n === "вы" ||
        n === user;
}

// ---- Regex-engine rules --------------------------------------------
// The built-in Regex engine reads extensionSettings.regex on every render.
// Two of its rules belong to this extension: one keeps raw XML out of the
// displayed messages, the other keeps old blocks out of the prompt. Other
// scripts and the stored chat are never touched.

// Single source of the block pattern: the parser, the DOM cleanup and the
// Regex rules below all use it.
const kBlockRegexSource = '<mom_infoblock\\b[^>]*>[\\s\\S]*?<\\/mom_infoblock\\s*>';
const kBlockRegex = new RegExp(kBlockRegexSource, "i");
const kBlockRegexAll = new RegExp(kBlockRegexSource, "gi");

const kManagedRegexRules = Object.freeze([
    Object.freeze({
        key: "hideRaw",
        id: "feb62a36-cba5-44a6-b8f7-dee8e8f4006a",
        scriptName: "Mom-Infoblock — hide raw XML (display only)",
        markdownOnly: true,
        promptOnly: false,
        minDepth: null
    }),
    Object.freeze({
        key: "contextKeep",
        id: "7c2f9a14-3e5b-4b8d-9a61-2f0c6d8e4b17",
        scriptName: "Mom-Infoblock — trim old XML from prompt",
        markdownOnly: false,
        promptOnly: true,
        // In an alternating chat the k-th reply back sits at depth 2k - 2.
        minDepth: () => Math.max(1, gContextKeep * 2 - 1)
    })
]);

function IsManagedRegexRuleActive(rule) {
    if (!gEnabled) return false;
    return rule.key === "hideRaw" ? gHideRaw : gContextKeep > 0;
}

function BuildManagedRegexRule(rule) {
    return {
        id: rule.id,
        scriptName: rule.scriptName,
        findRegex: `/${kBlockRegexSource}/gi`,
        replaceString: "",
        trimStrings: [],
        placement: [1, 2],
        disabled: !IsManagedRegexRuleActive(rule),
        markdownOnly: rule.markdownOnly,
        promptOnly: rule.promptOnly,
        runOnEdit: true,
        substituteRegex: 0,
        minDepth: typeof rule.minDepth === "function" ? rule.minDepth() : rule.minDepth,
        maxDepth: null
    };
}

function IsSameRegexScript(a, b) {
    return Boolean(a) && typeof a === "object" &&
        a.findRegex === b.findRegex &&
        a.replaceString === b.replaceString &&
        Array.isArray(a.trimStrings) && a.trimStrings.length === 0 &&
        Array.isArray(a.placement) && a.placement.length === b.placement.length &&
        a.placement.every((value, index) => value === b.placement[index]) &&
        a.markdownOnly === b.markdownOnly &&
        a.promptOnly === b.promptOnly &&
        a.runOnEdit === b.runOnEdit &&
        Number(a.substituteRegex) === 0 &&
        String(a.minDepth) === String(b.minDepth) &&
        a.maxDepth == null;
}

function SyncManagedRegex() {
    try {
        const stContext = GetContextSafe();
        const settings = stContext.extensionSettings;
        if (!settings || typeof settings !== "object") return false;
        if (!Array.isArray(settings.regex)) {
            if (settings.regex != null) return false;
            settings.regex = [];
        }

        const scripts = settings.regex;
        let changed = false;
        for (const rule of kManagedRegexRules) {
            const wanted = BuildManagedRegexRule(rule);
            const index = scripts.findIndex(script => script &&
                (script.id === rule.id || script.scriptName === rule.scriptName));
            if (index < 0) {
                if (wanted.disabled) continue;
                // A rule the user made for the same purpose under another name is left alone.
                if (scripts.some(script => IsSameRegexScript(script, wanted) && script.disabled === wanted.disabled)) continue;
                scripts.push(wanted);
            } else if (!IsSameRegexScript(scripts[index], wanted) || scripts[index].disabled !== wanted.disabled) {
                // The id or the name is ours: keep the rule on its current definition.
                scripts[index] = { ...scripts[index], ...wanted };
            } else {
                continue;
            }
            changed = true;
        }

        if (changed) {
            QueueSaveSettings();
            console.log("[MIB] Regex rules:", scripts
                .filter(script => kManagedRegexRules.some(rule => script?.id === rule.id))
                .map(script => `${script.scriptName}: ${script.disabled ? "off" : "on"}`)
                .join(" | "));
        }
        return changed;
    } catch (error) {
        console.warn("[MIB] Could not sync Regex rules:", error);
        return false;
    }
}

// Hides half-received XML while a reply is streaming, before any script runs.
function ApplyHideRawClass() {
    document.documentElement.classList.toggle("mib-hide-raw", gEnabled && gHideRaw);
}

function LoadSettings() {
    gUseCoreSettings = Boolean(GetCoreExtensionSettings());
    if (gUseCoreSettings) {
        const root = GetStoreRoot();
        MigrateLegacySettings(root);
        MigrateLegacyCharacterStyles(root);
    }

    const defaults = kSettingsDefaults;
    gEnabled = ReadBool("Enabled", defaults.Enabled);
    gLang = ReadChoice("Lang", defaults.Lang, ["ru", "en"]);
    gDisplayMode = ReadChoice("DisplayMode", defaults.DisplayMode, ["inline", "floating", "dock", "inline_dock"]);
    gDockSide = ReadChoice("DockSide", defaults.DockSide, ["left", "right"]);
    gDockPush = ReadBool("DockPush", defaults.DockPush);
    gInlineScope = ReadChoice("InlineScope", defaults.InlineScope, kScopeOptions);
    gContextKeep = Number(ReadChoice("ContextKeep", String(defaults.ContextKeep), kContextKeepOptions.map(String)));
    gContentLang = ReadChoice("ContentLang", defaults.ContentLang, kContentLangOptions);
    gHideRaw = ReadBool("HideRaw", defaults.HideRaw);
    gHideThoughtLeaks = ReadBool("HideThoughtLeaks", defaults.HideThoughtLeaks);
    gHideChronicleLeaks = ReadBool("HideChronicleLeaks", defaults.HideChronicleLeaks);
    gShowNsfw = ReadBool("ShowNsfw", defaults.ShowNsfw);
    gChronicleEnabled = ReadBool("ChronicleEnabled", defaults.ChronicleEnabled);
    gChronicleLimit = parseInt(StoreGet("ChronicleLimit", defaults.ChronicleLimit), 10) || defaults.ChronicleLimit;
    gActiveTab = ReadChoice("ActiveTab", defaults.ActiveTab, ["scene", "chronicle", "notes"]);
    gSceneViewMode = ReadChoice("SceneViewMode", defaults.SceneViewMode, ["full", "compact"]);
    gRelationFilter = ReadChoice("RelationFilter", defaults.RelationFilter, ["top3", "top1", "changed", "all"]);
    gRelHistory = ReadBool("RelHistory", defaults.RelHistory);
    gFontSize = ReadChoice("FontSize", defaults.FontSize, ["small", "normal", "large", "xlarge"]);
    gThoughtsEnabled = ReadBool("ThoughtsEnabled", defaults.ThoughtsEnabled);
    gInjectNotes = ReadBool("InjectNotes", defaults.InjectNotes);
    gCustomCss = ReadString("CustomCss", defaults.CustomCss);

    LoadGlobalStyle();
    LoadPinnedNpcs();
    SyncManagedRegex();
    ApplyHideRawClass();
}

function SaveSettings() {
    StoreSet("Enabled", gEnabled);
    StoreSet("Lang", gLang);
    // The shared style only; a style bound to this character is not the shared one.
    StoreSet("Theme", gGlobalTheme);
    StoreSet("BarStyle", gGlobalBarStyle);
    StoreSet("CornerStyle", gGlobalCornerStyle);
    StoreSet("DisplayMode", gDisplayMode);
    StoreSet("DockSide", gDockSide);
    StoreSet("DockPush", gDockPush);
    StoreSet("InlineScope", gInlineScope);
    StoreSet("ContextKeep", gContextKeep);
    StoreSet("ContentLang", gContentLang);
    StoreSet("HideRaw", gHideRaw);
    StoreSet("HideThoughtLeaks", gHideThoughtLeaks);
    StoreSet("HideChronicleLeaks", gHideChronicleLeaks);
    StoreSet("ShowNsfw", gShowNsfw);
    StoreSet("ChronicleEnabled", gChronicleEnabled);
    StoreSet("ChronicleLimit", gChronicleLimit);
    StoreSet("ActiveTab", gActiveTab);
    StoreSet("SceneViewMode", gSceneViewMode);
    StoreSet("RelationFilter", gRelationFilter);
    StoreSet("RelHistory", gRelHistory);
    StoreSet("FontSize", gFontSize);
    StoreSet("ThoughtsEnabled", gThoughtsEnabled);
    StoreSet("InjectNotes", gInjectNotes);
    StoreSet("CustomCss", gCustomCss);

    if (HasCharacterBoundStyle()) SaveCharacterBoundStyle();
    SyncManagedRegex();
    ApplyHideRawClass();
    QueueSaveSettings();
}

// Panel state that is not worth a full SaveSettings() round.
function ReadPanelFlag(key, fallback = false) {
    return ReadBool(key, fallback);
}

function SavePanelFlag(key, value) {
    StoreSet(key, Boolean(value));
    QueueSaveSettings();
}

function GetThemeTitleData(theme = gTheme) {
    const map = {
        nocturne: { main: "INFOBLOCK", sub: "✩₊˚.⋆☾⋆⁺₊✧" },
        burgundy: { main: "INFOBLOCK", sub: "✩₊˚.⋆🕸️⋆⁺₊✧" },
        ashrose: { main: "INFOBLOCK", sub: "── ⋆⋅𖤓⋅⋆ ──" },
        coldsteel: { main: "INFOBLOCK", sub: "⫘⫘⫘⫘⫘⫘" },
        frostwhite: { main: "INFOBLOCK", sub: "⋆꙳•❅*°⋆❆.ೃ࿔*:･*" },
        pixel: { main: "PIXEL INFOBLOCK", sub: "⩇⩇:⩇⩇" },
        pinkbite: { main: "INFOBLOCK", sub: "-ˋˏ ༻❁✿❀༺ ˎˊ-" },
        violetglass: { main: "INFOBLOCK", sub: "· ─ ·𖥸· ─ ·" },
        verdantgrove: { main: "INFOBLOCK", sub: "☆.𓋼𓍊 𓆏 𓍊𓋼𓍊.☆" },
        sandalwood: { main: "INFOBLOCK", sub: "❁✿❀❁✿❀" },
        gengar: { main: "☠ 𝔊𝔢𝔫𝔤𝔞𝔯 ☠", sub: "𖦹 ⋆ ˚｡🩻｡˚ ⋆ 𖦹" },
        systemlog: { main: "▾ SYSTEM LOG // ACCESS GRANTED 🖳", sub: "↳ signal stable ✔" },
        terminal: { main: "INFOBLOCK // USER ACCESS", sub: "> relationship data loaded" },
        oraclemoon: { main: "ORACLE BOARD", sub: "🀧.✮..☽..✮.🀧" },
        bloodmoon: { main: "𝐵𝐿𝒪𝒪𝒟 𝑀𝒪𝒪𝒩", sub: ".˚⊹. ࣪𓉸 ࣪⊹˚." },
        casefile: { main: "CASE FILE // SUBJECT RELATIONS", sub: "˖⌕ ۫ . . . .𖥔" },
        obsidianregistry: { main: "Infoblock", sub: "⋆˖⁺‧₊⚜₊‧⁺˖⋆" },
        reliquary: { main: "THE RELIQUARY", sub: "† VOWS · DEBTS · WOUNDS †" },
        aurum: { main: "INFOBLOCK", sub: "˗ˋˏ⛀⛁ ⛁⛀ˎˊ˗" },
        silvernitrate: { main: "SCENE IN PROGRESS 📽", sub: "↻ ◁ || ▷ ↺" },
        neonquest: { main: "𝄃𝄃𝄂𝄂𝄀RP BLOCK𝄁𝄃𝄂𝄂𝄃", sub: "█Err⃟⃤r⁴⁰⁴" },
        shockwave: { main: "☣..𝚁𝚎𝚊𝚌𝚝𝚒𝚘𝚗 𝚝𝚛𝚊𝚌𝚔𝚒𝚗𝚐..☣", sub: "ﮩ٨ـﮩﮩ٨ـﮩ٨ـﮩﮩ٨ـ" },
        lockdown: { main: "𝕋𝕒𝕣𝕘𝕖𝕥 𖦏 𝕕𝕖𝕥𝕖𝕔𝕥𝕖𝕕", sub: "▄︻テحكـ━一💥" },
        hotrod: { main: "▶Infoblock◀", sub: "🏁.........🏎.." },
        gryffindor: { main: "𓃬 𝔊𝔯𝔶𝔣𝔣𝔦𝔫𝔡𝔬𝔯 𓃬", sub: "✩₊˚.⋆🦁⋆⁺₊✧" },
        slytherin: { main: "𓆙 𝔖𝔩𝔶𝔱𝔥𝔢𝔯𝔦𝔫 𓆙", sub: "⊹₊˚‧︵‿₊🐍₊‿︵‧˚₊⊹" },
        ravenclaw: { main: "𓄿 ℜ𝔞𝔳𝔢𝔫𝔠𝔩𝔞𝔴 𓄿", sub: "✦•┈๑⋅⋯🦅⋯⋅๑┈•✦" },
        hufflepuff: { main: "𓃮 ℌ𝔲𝔣𝔣𝔩𝔢𝔭𝔲𝔣𝔣 𓃮", sub: "-ˋˏ ༻❁🦡❀༺ ˎˊ-" },
        spiderman: { main: "FRIENDLY NEIGHBORHOOD", sub: "🕷️⋆｡°✩🕸️✩°｡⋆🕷️" },
        venom: { main: "🕷️WE ARE", sub: "𝑽𝒆𝒏𝒐𝒎🕷️" },
        disco: { main: "REVACHOL // INLAND EMPIRE", sub: "── ⋆⋅ 🥃 ⋅⋆ ── [ Volition: Easy ]" },
        vhs: { main: "PLAY ▷ 00:42:19", sub: "● REC // SP MODE // CH-03" },
        porcelain: { main: "金継ぎ // KINTSUGI", sub: "── 朱印 · 黄金 · 陶器 ──" },
        abyss: { main: "HADAL ZONE // -10,994m", sub: "∘˚˳° 𓆝 𓆟 𓆞 °˳˚∘" },
        tarot: { main: "✦ LIBER ARCANORUM ✦", sub: "Ⅰ · Ⅱ · Ⅲ · Ⅳ · Ⅴ · Ⅵ · Ⅶ" },
        tavern: { main: "INFOBLOCK", sub: "── ⋆⋅ ✦ ⋅⋆ ──" },
        kanon: { main: "KANON.EXE // SECTOR VII-0", sub: "⚓ MONSTER ENTHUSIAST · SALT & STATIC" }
    };

    return map[theme] || { main: "INFOBLOCK", sub: "" };
}

function PublishSceneToCompanions() {
    const context = GetContextSafe();
    const scene = gState?.scene || {};
    const detail = {
        version: 1,
        chatId: context.chatId == null ? null : String(context.chatId),
        characterId: context.characterId == null ? null : String(context.characterId),
        time: String(scene.time || ''),
        weather: String(scene.weather || ''),
        weatherCode: String(scene.weatherCode || ''),
        environment: String(scene.environment || 'unknown'),
        date: String(scene.date || ''),
        location: String(scene.loc || '')
    };
    window.__momInfoblockScene = detail;
    window.dispatchEvent(new CustomEvent('mom-infoblock:scene-update', { detail }));
}

// Section icons per theme. Themes that share a mood get a matching glyph
// instead of the generic ones.
function GetThemeLocationIcon(theme = gTheme) {
    const map = {
        nocturne: "☾",
        burgundy: "🍷",
        ashrose: "🌹",
        coldsteel: "⚔",
        frostwhite: "❄",
        pixel: "■",
        pinkbite: "🩷",
        violetglass: "🔮",
        verdantgrove: "🍃",
        sandalwood: "🪵",
        tavern: "🏮",
        casefile: "🔎",
        bloodmoon: "🦇",
        oraclemoon: "🌙",
        terminal: "▣",
        obsidianregistry: "⟡",
        neonquest: "⚙️",
        systemlog: "💾",
        reliquary: "🕯",
        aurum: "◆",
        silvernitrate: "◉",
        gengar: "🕯️",
        shockwave: "⚛︎",
        lockdown: "⌖",
        hotrod: "▰",
        gryffindor: "📜",
        slytherin: "📜",
        ravenclaw: "📜",
        hufflepuff: "📜",
        spiderman: "🕸",
        venom: "◈",
        disco: "🥃",
        vhs: "📼",
        porcelain: "⛩️",
        abyss: "🪼",
        tarot: "🎴",
        kanon: "⚓"
    };

    return map[theme] || "📍";
}

function GetThemeCharsIcon(theme = gTheme) {
    const map = {
        nocturne: "✧",
        burgundy: "✠",
        ashrose: "❀",
        coldsteel: "⫶",
        frostwhite: "❆",
        pixel: "▯",
        pinkbite: "❣",
        violetglass: "◇",
        verdantgrove: "❦",
        sandalwood: "❧",
        tavern: "♟",
        casefile: "ID",
        bloodmoon: "✟",
        oraclemoon: "✨",
        terminal: ">",
        obsidianregistry: "᯽",
        neonquest: "👤",
        systemlog: "📊",
        reliquary: "♙",
        aurum: "♛",
        silvernitrate: "🎞",
        gengar: "👻",
        shockwave: "⚙",
        lockdown: "◎",
        hotrod: "▣",
        gryffindor: "🪶",
        slytherin: "🪶",
        ravenclaw: "🪶",
        hufflepuff: "🪶",
        spiderman: "🕷",
        venom: "◉",
        disco: "🎭",
        vhs: "📺",
        porcelain: "印",
        abyss: "◈",
        tarot: "Ⅰ",
        kanon: "👁️"
    };

    return map[theme] || "•";
}

function GetThemeRelationsIcon(theme = gTheme) {
    const map = {
        nocturne: "♡",
        burgundy: "♥",
        ashrose: "❥",
        coldsteel: "⚔",
        frostwhite: "❅",
        pixel: "♥",
        pinkbite: "💕",
        violetglass: "🎔",
        verdantgrove: "☙",
        sandalwood: "♨",
        tavern: "⚭",
        casefile: "𖦏",
        bloodmoon: "🥀",
        oraclemoon: "💫",
        terminal: "♡",
        obsidianregistry: "✶",
        neonquest: "🤖",
        systemlog: "🔗",
        reliquary: "☩",
        aurum: "⚜",
        silvernitrate: "✰",
        gengar: "💜",
        shockwave: "🧪",
        lockdown: "💥",
        hotrod: "➤",
        gryffindor: "❤️",
        slytherin: "💚",
        ravenclaw: "💙",
        hufflepuff: "💛",
        spiderman: "♥️",
        venom: "🖤",
        disco: "🚬",
        vhs: "📡",
        porcelain: "糸",
        abyss: "🫧",
        tarot: "Ⅱ",
        kanon: "🩵"
    };

    return map[theme] || "♥";
}

const kCssPresets = {
    compactThin: `
.mib-board {
    padding: 8px;
    border-radius: 12px;
}

.mib-section,
.mib-header,
.mib-char,
.mib-rel,
.mib-compact-rel {
    padding: 7px 8px;
    margin-bottom: 6px;
}

.mib-tabs {
    margin-bottom: 7px;
}
`.trim(),

    biggerText: `
.mib-board,
#mib_floating_host,
#mib_dock_host {
    font-size: 15px;
}

.mib-chip,
.mib-status-chip,
.mib-mini-stat {
    font-size: 11px;
}
`.trim(),

    transparent: `
.mib-board {
    background: rgba(12, 18, 28, 0.58);
    backdrop-filter: blur(10px);
    -webkit-backdrop-filter: blur(10px);
}

.mib-section,
.mib-header,
.mib-char,
.mib-rel,
.mib-compact-rel {
    background: rgba(255,255,255,0.018);
}
`.trim(),

    highContrast: `
.mib-board {
    --mib-text: #ffffff;
    --mib-muted: #d7e1ff;
    --mib-dim: #a8b8dd;
    --mib-border: rgba(180, 205, 255, 0.42);
    --mib-soft-border: rgba(180, 205, 255, 0.24);
}

.mib-chip,
.mib-status-chip {
    color: #ffffff;
}
`.trim(),

    purpleGlow: `
.mib-board {
    --mib-accent: #b98cff;
    --mib-accent-2: #ff8fe8;
    --mib-border: rgba(185, 140, 255, 0.38);
    --mib-soft-border: rgba(185, 140, 255, 0.18);
    box-shadow: 0 0 22px rgba(185, 140, 255, 0.18), 0 14px 34px rgba(0,0,0,0.38);
}

.mib-tab-active,
.mib-pin-btn.mib-pinned {
    box-shadow: 0 0 12px rgba(185, 140, 255, 0.22);
}
`.trim()
};

function ApplyCustomCss() {
    let style = document.getElementById("mib_custom_css");

    if (!gCustomCss.trim()) {
        style?.remove();
        return;
    }

    if (!style) {
        style = document.createElement("style");
        style.id = "mib_custom_css";
        document.head.appendChild(style);
    }

    style.textContent = gCustomCss;
}

function InsertCustomCssPreset(name) {
    const preset = kCssPresets[name];
    if (!preset) return;

    const textarea = $("#mib_custom_css_input");
    const current = textarea.val() || "";
    const next = current.trim()
        ? `${current.trim()}\n\n/* ${name} */\n${preset}`
        : `/* ${name} */\n${preset}`;

    textarea.val(next);
    gCustomCss = next;
    SaveSettings();
    ApplyCustomCss();
}

function ApplyFontSize() {
    document.documentElement.setAttribute("data-mib-font-size", gFontSize || "normal");
}

// ---- corner shape ---------------------------------------------------

// Themes drawn from square shapes keep square corners when the shape is "auto".
const kSharpCornerThemes = new Set([
    "kanon", "disco", "terminal", "systemlog", "casefile", "vhs", "neonquest", "lockdown", "silvernitrate", "pixel"
]);

// Boards and panel hosts carry one class; the stylesheet reads the radii from
// the custom properties it sets.
function GetCornerClass() {
    if (gCornerStyle === "sharp") return "mib-corners-sharp";
    if (gCornerStyle === "round") return "mib-corners-round";
    return kSharpCornerThemes.has(gTheme) ? "mib-corners-sharp" : "mib-corners-auto";
}

// ---- pinned NPCs ----------------------------------------------------

function IsPinnedNpc(name) {
    const normalized = NormalizeName(name);
    return gPinnedNpcs.some(pinned => NormalizeName(pinned) === normalized);
}

function TogglePinnedNpc(name) {
    if (!name) return;

    const normalized = NormalizeName(name);
    const index = gPinnedNpcs.findIndex(pinned => NormalizeName(pinned) === normalized);

    if (index >= 0) {
        gPinnedNpcs.splice(index, 1);
    } else {
        gPinnedNpcs.push(name);
    }

    SavePinnedNpcs();
}

function SortCharsByPriority(chars = []) {
    return [...chars].sort((a, b) => {
        const ap = IsPinnedNpc(a.name) ? 0 : 1;
        const bp = IsPinnedNpc(b.name) ? 0 : 1;

        if (ap !== bp) return ap - bp;

        const apres = GetPresencePriority(a);
        const bpres = GetPresencePriority(b);

        if (apres !== bpres) return apres - bpres;

        return String(a.name || "").localeCompare(String(b.name || ""), undefined, {
            sensitivity: "base"
        });
    });
}

function SortRelationsByPriority(rels = []) {
    return [...rels].sort((a, b) => {
        const ap = IsPinnedNpc(a.source) ? 0 : 1;
        const bp = IsPinnedNpc(b.source) ? 0 : 1;

        if (ap !== bp) return ap - bp;

        const av = Math.abs(parseInt(a.a) || 0) + Math.abs(parseInt(a.tr) || 0) + Math.abs(parseInt(a.l) || 0);
        const bv = Math.abs(parseInt(b.a) || 0) + Math.abs(parseInt(b.tr) || 0) + Math.abs(parseInt(b.l) || 0);

        return bv - av;
    });
}

// ---- prompt ---------------------------------------------------------

function SignedText(value) {
    const n = parseInt(value, 10) || 0;
    return n >= 0 ? `+${n}` : `${n}`;
}

// Checks an imported package item by item: a wrong type never reaches the board.
function NormalizeImportedState(input) {
    const source = input && typeof input === "object" ? input : {};
    const state = Clone(kDefaultState);
    const text = (value, max) => typeof value === "string" ? LimitText(value, max) : "";
    const stringList = (value, maxItems, maxChars) =>
        (Array.isArray(value) ? value : [])
            .map(item => text(item, maxChars))
            .filter(Boolean)
            .slice(0, maxItems);

    const scene = source.scene && typeof source.scene === "object" ? source.scene : source;
    state.scene = {
        time: text(scene.time, 60) || state.scene.time,
        date: text(scene.date, 80) || state.scene.date,
        weather: text(scene.weather, 80) || state.scene.weather,
        weatherCode: text(scene.weatherCode, 60) || "unknown",
        environment: text(scene.environment, 40) || "unknown",
        loc: text(scene.loc, 120) || state.scene.loc
    };

    state.chars = (Array.isArray(source.chars) ? source.chars : [])
        .filter(char => char && typeof char === "object" && typeof char.name === "string" && char.name.trim())
        .slice(0, 16)
        .map(char => ({
            icon: text(char.icon, 8) || "•",
            name: text(char.name, 80),
            tags: stringList(char.tags, 6, 24),
            mood: text(char.mood, 40),
            presence: "none"
        }));
    state.chars.forEach(char => { char.presence = ParsePresenceState(char.tags); });

    state.rels = (Array.isArray(source.rels) ? source.rels : [])
        .filter(rel => rel && typeof rel === "object" && typeof rel.source === "string" && rel.source.trim())
        .slice(0, 24)
        .map(rel => ({
            source: text(rel.source, 80),
            target: text(rel.target, 80) || GetUserName(),
            a: Clamp(rel.a, -100, 100), ac: Clamp(rel.ac, -100, 100),
            tr: Clamp(rel.tr, -100, 100), tc: Clamp(rel.tc, -100, 100),
            l: Clamp(rel.l, -100, 100), lc: Clamp(rel.lc, -100, 100),
            status: text(rel.status, 48) || T("noStatus")
        }));

    state.thoughts = (Array.isArray(source.thoughts) ? source.thoughts : [])
        .filter(thought => thought && typeof thought === "object" && typeof thought.text === "string" && thought.text.trim())
        .slice(0, 16)
        .map(thought => ({
            name: text(thought.name, 80),
            text: text(thought.text, 220),
            unresolved: thought.unresolved === true
        }));

    state.chronicle = {
        events: stringList(source.chronicle?.events, 40, 180),
        threads: stringList(source.chronicle?.threads, kMaxThreads, 180),
        manualEvents: stringList(source.chronicle?.manualEvents, 60, 180),
        manualThreads: stringList(source.chronicle?.manualThreads, 60, 180)
    };

    state.nsfw = source.nsfw && typeof source.nsfw === "object"
        ? { f: text(source.nsfw.f, 160), p: text(source.nsfw.p, 160) }
        : null;

    return state;
}

function BuildStateInjection() {
    const lines = [];

    lines.push("[MOM INFOBLOCK STATE]");
    lines.push(`Time: ${gState.scene.time}`);
    lines.push(`Date: ${gState.scene.date}`);
    lines.push(`Weather: ${gState.scene.weather}`);
    lines.push(`Location: ${gState.scene.loc}`);

    if (gState.chars.length) {
        lines.push("NPCs:");
        for (const c of gState.chars) {
            const tags = Array.isArray(c.tags) ? c.tags.join(", ") : "";
            const mood = c.mood ? ` mood: ${c.mood}` : "";
            lines.push(`- ${c.name}${tags ? ` [${tags}]` : ""}${mood}`);
        }
    }

    if (gState.rels.length) {
        lines.push("Relationships:");
        for (const r of gState.rels) {
            lines.push(`- ${r.source}: A ${r.a} (${SignedText(r.ac)}), T ${r.tr} (${SignedText(r.tc)}), L ${r.l} (${SignedText(r.lc)}), status: ${r.status}`);
        }
    }

    if (gChronicleEnabled && gState.chronicle.events.length) {
        lines.push("Chronicle events already known:");
        for (const event of gState.chronicle.events.slice(-gChronicleLimit)) {
            lines.push(`- ${event}`);
        }
    }

    if (gChronicleEnabled && gState.chronicle.threads.length) {
        lines.push("Open plot threads:");
        for (const thread of gState.chronicle.threads.slice(0, kMaxThreads)) {
            lines.push(`- ${thread}`);
        }
    }

    if (gInjectNotes && gNotes.trim()) {
        lines.push("User notes:");
        lines.push(gNotes.trim());
    }

    if (gThoughtsEnabled && gState.thoughts.length) {
        lines.push("Private NPC thoughts - internal memory only, never write these in visible narrative:");
        for (const t of gState.thoughts) {
            lines.push(`- ${t.name || "Unknown NPC"}: ${t.text}`);
        }
    }

    lines.push("[/MOM INFOBLOCK STATE]");

    return lines.join("\n");
}

// The prompt goes in at chat depth 0 (position 1 = IN_CHAT).
function InjectPrompt() {
    try {
        const stContext = GetContextSafe();

        if (!gEnabled) {
            stContext.setExtensionPrompt?.(kPromptInjectionId, "", 1, 0);
            return;
        }

        RebuildStateFromCurrentChat();

        const fullPrompt = `${BuildSystemPrompt()}\n\n${BuildStateInjection()}`;

        stContext.setExtensionPrompt?.(kPromptInjectionId, fullPrompt, 1, 0);
    } catch (error) {
        console.error("[MIB] InjectPrompt failed:", error);
    }
}

function RepairXml(xml) {
    return String(xml || "").replace(
        /&(?!amp;|lt;|gt;|quot;|apos;|#\d+;|#x[0-9a-fA-F]+;)/g,
        "&amp;"
    );
}

function ParseThoughtLine(line) {
    let clean = String(line || "").trim();
    if (!clean) return null;

    clean = clean
        .replace(/^\s*[*_~`]+/, "")
        .replace(/[*_~`]+\s*$/, "")
        .trim();

    if (!clean) return null;

    const match = clean.match(/^([^:]+?)\s*:\s*(.+)$/u);

    if (!match) {
        return {
            name: "__UNASSIGNED__",
            text: LimitText(clean, 220)
        };
    }

    const name = StripNameDecorators(match[1]);
    const text = String(match[2] || "")
        .replace(/^\s*[*_~`]+/, "")
        .replace(/[*_~`]+\s*$/, "")
        .trim();

    if (!name || !text || IsUserLikeName(name)) return null;

    return {
        name: LimitText(name, 80),
        text: LimitText(text, 220)
    };
}

// ---- parsing --------------------------------------------------------

const kContainerTags = new Set(["mom_infoblock", "chars", "rels", "chronicle", "thk"]);

function NewParsedBlock() {
    return {
        scene: {
            time: "???",
            date: "???",
            weather: "???",
            weatherCode: "unknown",
            environment: "unknown",
            loc: "???"
        },
        chars: [],
        rels: [],
        thoughts: [],
        chronicle: {
            events: [],
            threads: [],
            resolved: []
        },
        nsfw: null,
        rawXml: "",
        // Thought texts as written, kept for the DOM cleanup whatever the
        // ownership resolution and length limits of the board do.
        rawThoughtPayload: [],
        legacyThoughtLines: [],
        recovered: false,
        invalid: false
    };
}

// The last complete block of a message, or the start of an unfinished one.
function FindInfoblock(text) {
    const raw = String(text || "");
    let last = null;
    for (const match of raw.matchAll(kBlockRegexAll)) last = match;
    if (last) return { complete: true, rawXml: last[0] };

    const start = raw.search(/<mom_infoblock\b/i);
    if (start < 0) return null;
    return { complete: false, rawXml: raw.slice(start) };
}

function DecodeXmlEntities(value) {
    return String(value || "").replace(
        /&(?:#(\d+)|#x([0-9a-f]+)|(amp|lt|gt|quot|apos));/gi,
        (match, decimal, hex, name) => {
            try {
                if (decimal) return String.fromCodePoint(parseInt(decimal, 10));
                if (hex) return String.fromCodePoint(parseInt(hex, 16));
            } catch { /* out of range: keep the entity */ }
            return { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" }[name.toLowerCase()] ?? match;
        });
}

function AttrsOf(node) {
    const attrs = {};
    for (const attr of node.attributes) attrs[attr.name.toLowerCase()] = attr.value;
    return attrs;
}

function ReadScene(attrs) {
    return {
        time: LimitText(attrs.time || "", 60) || "???",
        date: LimitText(attrs.date || "", 80) || "???",
        weather: LimitText(attrs.weather || "", 80) || "???",
        weatherCode: LimitText(attrs.weather_code || "", 60) || "unknown",
        environment: LimitText(attrs.environment || "", 40) || "unknown",
        loc: LimitText(attrs.loc || "", 120) || "???"
    };
}

function ReadChar(attrs) {
    const name = String(attrs.name || "").trim();
    if (!name || IsUserLikeName(name)) return null;

    const tags = String(attrs.tags || "")
        .split("|")
        .map(x => LimitText(x, 24))
        .filter(Boolean)
        .slice(0, 4);

    return {
        icon: LimitText(attrs.icon || "", 8) || "•",
        name: LimitText(name, 80),
        tags,
        mood: LimitText(attrs.mood || "", 40),
        presence: ParsePresenceState(tags)
    };
}

function ReadRel(attrs) {
    const source = String(attrs.source || "").trim();
    if (!source || IsUserLikeName(source)) return null;

    return {
        source: LimitText(source, 80),
        target: GetUserName(),
        a: Clamp(attrs.a, -100, 100),
        ac: Clamp(attrs.ac, -100, 100),
        tr: Clamp(attrs.tr, -100, 100),
        tc: Clamp(attrs.tc, -100, 100),
        l: Clamp(attrs.l, -100, 100),
        lc: Clamp(attrs.lc, -100, 100),
        status: LimitText(attrs.status || "", 48) || T("noStatus")
    };
}

function ReadNsfw(attrs) {
    const f = LimitText(attrs.f || "", 160);
    const p = LimitText(attrs.p || "", 160);
    return f || p ? { f, p } : null;
}

function AddChronicleText(list, value, maxChars) {
    const text = LimitText(value || "", maxChars);
    if (text) list.push(text);
}

function IsOwnerlessName(name) {
    const normalized = NormalizeName(name);
    return !normalized || normalized === "__unassigned__" || normalized === "npc" || normalized === "unknown npc";
}

function BlockHasData(parsed) {
    const scene = parsed.scene;
    return parsed.chars.length > 0 ||
        parsed.rels.length > 0 ||
        parsed.chronicle.events.length > 0 ||
        parsed.chronicle.threads.length > 0 ||
        ["time", "date", "weather", "loc"].some(key => scene[key] !== "???");
}

function ReadBlockFromDom(root) {
    const parsed = NewParsedBlock();
    parsed.scene = ReadScene(AttrsOf(root));

    for (const node of root.querySelectorAll("chars > c")) {
        const char = ReadChar(AttrsOf(node));
        if (char) parsed.chars.push(char);
    }

    for (const node of root.querySelectorAll("rels > rel")) {
        const rel = ReadRel(AttrsOf(node));
        if (rel) parsed.rels.push(rel);
    }

    const chronicle = root.querySelector("chronicle");
    if (chronicle && gChronicleEnabled) {
        for (const node of chronicle.querySelectorAll("event")) AddChronicleText(parsed.chronicle.events, node.textContent, 160);
        for (const node of chronicle.querySelectorAll("thread")) AddChronicleText(parsed.chronicle.threads, node.textContent, 140);
        for (const node of chronicle.querySelectorAll("resolved")) AddChronicleText(parsed.chronicle.resolved, node.textContent, 140);
    }

    const thk = root.querySelector("thk");
    if (thk) {
        const nodes = [...thk.querySelectorAll(":scope > t")];
        if (nodes.length) {
            for (const node of nodes) {
                const text = LimitText(String(node.textContent || "").trim(), 220);
                const name = StripNameDecorators(node.getAttribute("name") || "");
                if (text) parsed.rawThoughtPayload.push(text);
                if (name && text) parsed.rawThoughtPayload.push(`${name}: ${text}`);
                if (name && text && !IsUserLikeName(name)) parsed.thoughts.push({ name: LimitText(name, 80), text });
            }
        } else {
            parsed.legacyThoughtLines = String(thk.textContent || "")
                .split(/\r?\n/)
                .map(line => line.trim())
                .filter(Boolean);
            parsed.rawThoughtPayload.push(...parsed.legacyThoughtLines);
        }
    }

    const nsfwNode = root.querySelector("nsfw");
    if (nsfwNode) parsed.nsfw = ReadNsfw(AttrsOf(nsfwNode));

    return parsed;
}

// Opening and closing tags of a malformed block. Quotes are tracked loosely,
// so a "<" or a nested quote inside an attribute does not end the tag.
function ScanLenientTags(xml) {
    const tags = [];
    let i = 0;
    while (i < xml.length) {
        const start = xml.indexOf("<", i);
        if (start < 0) break;

        const head = /^<\/?([A-Za-z_][\w.-]*)/.exec(xml.slice(start, start + 64));
        if (!head) {
            i = start + 1;
            continue;
        }

        let end = start + head[0].length;
        let quote = "";
        for (; end < xml.length; end++) {
            const ch = xml[end];
            if (quote) {
                if (ch === quote) quote = "";
            } else if (ch === '"' || ch === "'") {
                quote = ch;
            } else if (ch === ">") {
                break;
            }
        }

        const body = xml.slice(start + head[0].length, end);
        tags.push({
            name: head[1].toLowerCase(),
            closing: head[0][1] === "/",
            selfClosing: /\/\s*$/.test(body),
            attrs: body,
            start,
            end: Math.min(xml.length, end + 1)
        });
        i = Math.max(end + 1, start + 2);
    }
    return tags;
}

// Attribute values end at the quote that is followed by the end of the tag, by
// the next attribute or by the next tag, which survives quotes inside values.
function ParseLenientAttributes(body) {
    const attrs = {};
    const re = /([A-Za-z_][\w:-]*)\s*=\s*/g;
    let match;
    while ((match = re.exec(body))) {
        const rest = body.slice(re.lastIndex);
        let value = "";

        if (rest[0] === '"' || rest[0] === "'") {
            const quote = rest[0];
            let stop = rest.length;
            for (let k = 1; k < rest.length; k++) {
                if (rest[k] !== quote) continue;
                const after = rest.slice(k + 1);
                // The closing quote is followed by the end of the tag, by the
                // next attribute or by the next tag.
                const closes = /^\s*(\/?>|<|\/?\s*$)/.test(after) || /^\s+[A-Za-z_][\w:-]*\s*=/.test(after);
                if (closes) {
                    stop = k;
                    break;
                }
            }
            value = rest.slice(1, stop);
            re.lastIndex += stop + 1;
        } else {
            const stop = rest.search(/[\s>]/);
            value = (stop < 0 ? rest : rest.slice(0, stop)).replace(/\/$/, "");
            re.lastIndex += stop < 0 ? rest.length : stop;
        }

        attrs[match[1].toLowerCase()] = DecodeXmlEntities(value.trim());
    }
    return attrs;
}

function ReadBlockLenient(rawXml) {
    const parsed = NewParsedBlock();
    const tags = ScanLenientTags(rawXml);
    const stack = [];

    for (let i = 0; i < tags.length; i++) {
        const tag = tags[i];
        if (tag.closing) {
            const at = stack.lastIndexOf(tag.name);
            if (at >= 0) stack.length = at;
            continue;
        }

        const parent = stack[stack.length - 1] || "";
        const attrs = ParseLenientAttributes(tag.attrs);
        const next = tags[i + 1];
        const inner = tag.selfClosing ? "" : rawXml.slice(tag.end, next ? next.start : rawXml.length);
        const inList = parent === "" || parent === "mom_infoblock";

        switch (tag.name) {
            case "mom_infoblock":
                parsed.scene = ReadScene(attrs);
                break;
            case "c": {
                const char = parent === "chars" || inList ? ReadChar(attrs) : null;
                if (char) parsed.chars.push(char);
                break;
            }
            case "rel": {
                const rel = parent === "rels" || inList ? ReadRel(attrs) : null;
                if (rel) parsed.rels.push(rel);
                break;
            }
            case "event":
                if (gChronicleEnabled) AddChronicleText(parsed.chronicle.events, inner, 160);
                break;
            case "thread":
                if (gChronicleEnabled) AddChronicleText(parsed.chronicle.threads, inner, 140);
                break;
            case "resolved":
                if (gChronicleEnabled) AddChronicleText(parsed.chronicle.resolved, inner, 140);
                break;
            case "t": {
                const text = LimitText(inner, 220);
                const name = StripNameDecorators(attrs.name || "");
                if (text) parsed.rawThoughtPayload.push(text);
                if (name && text) parsed.rawThoughtPayload.push(`${name}: ${text}`);
                if (name && text && !IsUserLikeName(name)) parsed.thoughts.push({ name: LimitText(name, 80), text });
                break;
            }
            case "thk": {
                const lines = inner.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
                parsed.legacyThoughtLines.push(...lines);
                parsed.rawThoughtPayload.push(...lines);
                break;
            }
            case "nsfw": {
                const nsfw = ReadNsfw(attrs);
                if (nsfw) parsed.nsfw = nsfw;
                break;
            }
            default:
                break;
        }

        if (!tag.selfClosing && kContainerTags.has(tag.name)) stack.push(tag.name);
    }

    return parsed;
}

// Shared tail of both readers: legacy formats and name resolution.
function FinishParsedBlock(parsed, rawXml, rawText, recovered) {
    parsed.rawXml = rawXml;
    parsed.recovered = recovered;

    if (!parsed.thoughts.length && parsed.legacyThoughtLines.length) {
        parsed.thoughts = parsed.legacyThoughtLines.map(ParseThoughtLine).filter(Boolean);
    }
    delete parsed.legacyThoughtLines;
    if (!gThoughtsEnabled) parsed.thoughts = [];

    // Older format: <nsfw /> placed after the block. It is looked for around
    // the last block and, when a message carries several blocks, before them.
    if (!parsed.nsfw) {
        const blockStart = rawText.lastIndexOf(rawXml);
        const around = `${rawText.slice(0, blockStart)}\n${rawText.slice(blockStart + rawXml.length)}`;
        const legacyMatch = around.match(/<nsfw\b([^>]*)\/?>/i);
        if (legacyMatch) parsed.nsfw = ReadNsfw(ParseLenientAttributes(legacyMatch[1] || ""));
    }

    if (parsed.rels.length && parsed.chars.length) {
        const roster = parsed.chars.map(char => char.name);
        parsed.rels = parsed.rels.map(rel => {
            const matches = parsed.chars.filter(char => NamesLikelyMatch(char.name, rel.source, roster));
            return matches.length === 1 ? { ...rel, source: matches[0].name } : rel;
        });
    }

    NormalizeThoughtOwners(parsed);
    return parsed;
}

function ParseMomInfoblock(text) {
    const found = FindInfoblock(text);
    if (!found?.complete) return null;

    const rawXml = found.rawXml;
    const doc = new DOMParser().parseFromString(RepairXml(rawXml), "text/xml");
    const root = doc.querySelector("mom_infoblock");
    if (root && !doc.querySelector("parsererror")) {
        return FinishParsedBlock(ReadBlockFromDom(root), rawXml, text, false);
    }

    const parsed = FinishParsedBlock(ReadBlockLenient(rawXml), rawXml, text, true);
    if (!BlockHasData(parsed)) {
        console.warn("[MIB] Infoblock could not be read:", rawXml.slice(0, 200));
        parsed.invalid = true;
        return parsed;
    }
    console.warn("[MIB] Infoblock recovered from malformed XML");
    return parsed;
}

// Resolves every thought to a roster name. A thought whose owner is ambiguous
// is kept with the name the model wrote and flagged `unresolved`: it is shown
// in the thoughts section instead of vanishing. A thought without any owner is
// attached only when a single NPC is left to claim it.
function NormalizeThoughtOwners(parsed) {
    if (!Array.isArray(parsed.thoughts) || !parsed.thoughts.length) return;

    const roster = [];
    const addName = value => {
        const name = String(value || "").trim();
        if (name && !IsUserLikeName(name) && !roster.some(existing => NormalizeName(existing) === NormalizeName(name))) {
            roster.push(name);
        }
    };
    for (const rel of parsed.rels || []) addName(rel.source);
    for (const char of parsed.chars || []) addName(char.name);

    const claimed = new Set();
    const ownerless = [];
    const resolved = [];

    for (const thought of parsed.thoughts) {
        const rawName = String(thought?.name || "").trim();
        if (!rawName || IsOwnerlessName(rawName)) {
            ownerless.push(thought);
            continue;
        }
        if (IsUserLikeName(rawName)) continue;

        const exact = roster.filter(name => NormalizeName(name) === NormalizeName(rawName));
        const matches = exact.length
            ? exact
            : roster.filter(name => ThoughtOwnerMatchesNpc(rawName, name, roster));

        if (matches.length === 1) {
            claimed.add(NormalizeName(matches[0]));
            resolved.push({ ...thought, name: matches[0], unresolved: false });
        } else {
            resolved.push({ ...thought, name: LimitText(StripNameDecorators(rawName), 80), unresolved: true });
        }
    }

    for (const thought of ownerless) {
        const free = roster.filter(name => !claimed.has(NormalizeName(name)));
        const owner = roster.length === 1 ? roster[0] : free.length === 1 ? free[0] : "";
        if (owner) claimed.add(NormalizeName(owner));
        resolved.push({ ...thought, name: owner, unresolved: !owner });
    }

    parsed.thoughts = resolved.filter(thought => thought && thought.text);
}

// ---- state ----------------------------------------------------------

function MergeUniqueList(existing, incoming, limit) {
    const result = [];

    for (const item of [...existing, ...incoming]) {
        const clean = LimitText(item, 180);
        if (!clean) continue;

        const normalized = NormalizeText(clean);
        const alreadyExists = result.some(x => NormalizeText(x) === normalized);

        if (!alreadyExists) {
            result.push(clean);
        }
    }

    return result.slice(Math.max(0, result.length - limit));
}

// Folds one parsed block into the rolling state.
function ApplyParsedToState(parsed, baseState = gState) {
    const next = Clone(baseState);

    next.scene = {
        ...next.scene,
        ...parsed.scene
    };

    next.chars = Array.isArray(parsed.chars) ? Clone(parsed.chars) : [];
    next.rels = Array.isArray(parsed.rels) ? Clone(parsed.rels) : [];
    next.thoughts = gThoughtsEnabled && Array.isArray(parsed.thoughts) ? Clone(parsed.thoughts) : [];
    next.nsfw = parsed.nsfw ? { ...parsed.nsfw } : null;

    if (!next.chronicle || !Array.isArray(next.chronicle.events) || !Array.isArray(next.chronicle.threads)) {
        next.chronicle = { events: [], threads: [] };
    }

    if (gChronicleEnabled) {
        const dismissed = GetDismissedChronicleSet();
        const hidden = item => dismissed.has(NormalizeText(item));

        // The model may close a thread with a shorter or longer wording than the one it was opened with.
        const closed = (parsed.chronicle?.resolved || []).map(NormalizeText).filter(Boolean);
        const isOpen = item => {
            const norm = NormalizeText(item);
            if (!norm || hidden(item)) return false;
            return !closed.some(done => norm === done ||
                (done.length >= 12 && (norm.includes(done) || done.includes(norm))));
        };

        next.chronicle.events = MergeOpenChronicle(
            next.chronicle.events,
            parsed.chronicle?.events || [],
            gManual.events,
            gChronicleLimit,
            hidden
        );
        // Manual threads stay until the user removes them; model threads go when the model closes them.
        next.chronicle.threads = MergeOpenChronicle(
            next.chronicle.threads,
            parsed.chronicle?.threads || [],
            gManual.threads,
            kMaxThreads,
            item => hidden(item) || !isOpen(item)
        );
    }

    if (parsed.rawXml) {
        gLastRawXml = parsed.rawXml;
    }

    return next;
}

// The model's list keeps its last `limit` unique items; the user's manual
// entries are kept whatever happens and always come last.
function MergeOpenChronicle(existing, incoming, manualList, limit, isGone) {
    const same = (a, b) => NormalizeName(a) === NormalizeName(b);
    const manual = manualList.filter(item => !isGone(item));
    const isManual = item => manual.some(entry => same(entry, item));

    const automatic = MergeUniqueList(
        existing.filter(item => !isManual(item) && !isGone(item)),
        incoming,
        limit
    ).filter(item => !isGone(item));

    return [
        ...automatic.filter(item => !isManual(item)),
        ...manual
    ];
}

// ---- relationship history ------------------------------------------

const kHistoryPoints = 40;

function RecordRelPoints(series, rels) {
    for (const rel of rels) {
        const key = NormalizeName(rel.source);
        if (!key) continue;
        const points = series.get(key);
        if (points) {
            if (points.length >= kHistoryPoints) points.shift();
            points.push({ a: rel.a, tr: rel.tr, l: rel.l });
        } else {
            series.set(key, [{ a: rel.a, tr: rel.tr, l: rel.l }]);
        }
    }
}

// History as it stood when a given message was written.
function HistoryUpTo(series, cursor) {
    const result = new Map();
    for (const [key, points] of series) {
        const count = cursor?.get(key);
        const visible = typeof count === "number" ? points.slice(0, count) : points;
        if (visible.length) result.set(key, visible);
    }
    return result;
}

// ---- rendering ------------------------------------------------------

function RenderMetric(label, value, delta, positiveLabel, negativeLabel, history = []) {
    const n = Clamp(value, -100, 100);
    const d = parseInt(delta, 10) || 0;
    const abs = Math.abs(n);
    const sideClass = n >= 0 ? "mib-meter-pos" : "mib-meter-neg";
    const bigDeltaClass = Math.abs(d) >= 4 ? (d > 0 ? "mib-meter-surge-pos" : "mib-meter-surge-neg") : "";
    const title = n >= 0 ? positiveLabel : negativeLabel;

    let barClass = "";

    if (label === "a") {
        barClass = n >= 0 ? "mib-bar-affection-pos" : "mib-bar-affection-neg";
    } else if (label === "tr") {
        barClass = n >= 0 ? "mib-bar-trust-pos" : "mib-bar-trust-neg";
    } else {
        barClass = n >= 0 ? "mib-bar-love-pos" : "mib-bar-love-neg";
    }

    return `
        <div class="mib-meter ${sideClass} ${bigDeltaClass}">
            <div class="mib-meter-top">
                <span>${EscapeHtml(title)}</span>
                <span>${n}/100 (${EscapeHtml(SignedText(d))})</span>
            </div>
            <div class="mib-bar">
                <div class="mib-bar-fill ${barClass}" style="width:${Math.max(abs, abs ? 4 : 0)}%"></div>
            </div>
            ${RenderSparkline(history.map(point => point[label]), label)}
        </div>`;
}

// One metric over the last replies; needs two points to draw a line.
function RenderSparkline(values, metric) {
    const last = (gRelHistory ? values : []).map(value => Clamp(value, -100, 100));
    if (last.length < 2) return "";

    const step = 100 / (last.length - 1);
    // The picture is 24 units high and its zero line lies at 12. A point of the
    // value moves the line by 9/100 of the height, so -100 and +100 keep
    // three units to the edge and the line never leaves the picture.
    const points = last
        .map((value, index) => `${(index * step).toFixed(1)},${(12 - value * 0.09).toFixed(1)}`)
        .join(" ");

    return `
            <svg class="mib-spark" viewBox="0 0 100 24" preserveAspectRatio="none" aria-hidden="true">
                <title>${EscapeHtml(T("historyTitle"))}</title>
                <line class="mib-spark-zero" x1="0" y1="12" x2="100" y2="12" vector-effect="non-scaling-stroke" />
                <polyline class="mib-spark-line mib-spark-${EscapeHtml(metric)}" points="${points}" vector-effect="non-scaling-stroke" />
            </svg>`;
}

function RenderTabs(state = gState) {
    const chronCount = gChronicleEnabled
        ? ((state?.chronicle?.events?.length || 0) + (state?.chronicle?.threads?.length || 0))
        : 0;
    const hasNotes = Boolean((gNotes || "").trim());
    // An arrow on the tab says that the notes are on their way to the model.
    const notesMark = !hasNotes
        ? ""
        : gInjectNotes
            ? `<span class="mib-tab-badge mib-tab-badge-injected" title="${EscapeHtml(T("notesToModel"))}">→</span>`
            : `<span class="mib-tab-dot"></span>`;

    const tabs = [
        ["scene", T("sceneTab"), ""],
        ["chronicle", T("chronicleTab"), chronCount > 0 ? `<span class="mib-tab-badge">${chronCount}</span>` : ""],
        ["notes", T("notesTab"), notesMark]
    ];

    return `
        <div class="mib-tabs">
            ${tabs.map(([key, label, badgeHtml]) => `
                <button type="button" class="mib-tab ${gActiveTab === key ? "mib-tab-active" : ""}" data-mib-tab="${key}">
                    <span>${EscapeHtml(label)}</span>${badgeHtml}
                </button>
            `).join("")}
        </div>`;
}

function FindThoughtForNpc(thoughts = [], npcName = "", rels = []) {
    if (!npcName) return null;

    const allNpcNames = (rels || []).map(rel => rel.source);

    return thoughts.find(thought => !thought.unresolved && ThoughtOwnerMatchesNpc(thought.name, npcName, allNpcNames)) || null;
}

function RenderMiniStatChip(label, value, delta, kind) {
    const n = Clamp(value, -100, 100);
    const d = parseInt(delta, 10) || 0;
    const cls = n >= 0 ? "mib-mini-pos" : "mib-mini-neg";
    const isBig = Math.abs(d) >= 4;
    const bigCls = isBig ? (d > 0 ? "mib-delta-big mib-delta-big-pos" : "mib-delta-big mib-delta-big-neg") : "";
    const deltaHtml = d
        ? `<span class="mib-mini-delta ${d > 0 ? "mib-delta-pos" : "mib-delta-neg"}">${EscapeHtml(SignedText(d))}</span>`
        : "";

    return `
        <span class="mib-mini-stat ${cls} ${bigCls} mib-mini-${EscapeHtml(kind)}">
            <span class="mib-mini-label">${EscapeHtml(label)}</span>
            <span class="mib-mini-value">${n}</span>
            ${deltaHtml}
        </span>`;
}

function RenderRelationCard(r, state, history) {
    const thought = gThoughtsEnabled ? FindThoughtForNpc(state.thoughts, r.source, state.rels) : null;
    const relKey = NormalizeName(r.source);
    const isOpen = !gCollapsedRels.has(relKey);
    const points = history?.get(relKey) || [];

    return `
        <div class="mib-rel mib-rel-accordion ${isOpen ? "mib-open" : ""}" data-mib-rel-source="${EscapeHtml(relKey)}">
            <button type="button" class="mib-rel-toggle" aria-expanded="${isOpen ? "true" : "false"}">
                <div class="mib-rel-toggle-main">
                    <span class="mib-rel-name">${EscapeHtml(r.source)} → ${EscapeHtml(r.target)}</span>
                    <span class="mib-status-chip">${EscapeHtml(r.status)}</span>
                </div>

                <div class="mib-rel-mini">
                    ${RenderMiniStatChip("A", r.a, r.ac, "affection")}
                    ${RenderMiniStatChip("T", r.tr, r.tc, "trust")}
                    ${RenderMiniStatChip("L", r.l, r.lc, "love")}
                    <span class="mib-rel-arrow" aria-hidden="true"></span>
                </div>
            </button>

            <div class="mib-rel-body">
                ${RenderMetric("a", r.a, r.ac, T("affection"), T("aversion"), points)}
                ${RenderMetric("tr", r.tr, r.tc, T("trust"), T("distrust"), points)}
                ${RenderMetric("l", r.l, r.lc, T("love"), T("hatred"), points)}

                ${thought ? `
                    <div class="mib-thought mib-rel-thought">
                        ${EscapeHtml(thought.text)}
                    </div>
                ` : ""}
            </div>
        </div>`;
}

function RelationHasDelta(rel) {
    return (
        (parseInt(rel.ac, 10) || 0) !== 0 ||
        (parseInt(rel.tc, 10) || 0) !== 0 ||
        (parseInt(rel.lc, 10) || 0) !== 0
    );
}

function GetFilteredRelations(rels = []) {
    const sorted = SortRelationsByPriority(rels);

    if (gRelationFilter === "top1") {
        return sorted.slice(0, 1);
    }

    if (gRelationFilter === "changed") {
        const changed = sorted.filter(RelationHasDelta);
        return changed.length ? changed : sorted.slice(0, 3);
    }

    if (gRelationFilter === "all") {
        return sorted;
    }

    return sorted.slice(0, 3);
}

function RenderRelationFilterNote(rels = []) {
    if (gRelationFilter !== "changed") return "";
    if (rels.some(RelationHasDelta)) return "";

    return `<div class="mib-filter-note">${EscapeHtml(T("noRelationChanges"))}</div>`;
}

function RenderSceneTab(state, history) {
    const sortedChars = SortCharsByPriority(state.chars);

    const charsHtml = sortedChars.length
        ? sortedChars.map(c => {
            const visibleTags = (c.tags || []).filter(tag => !IsPresenceTag(tag));
            const mood = String(c.mood || "").trim();
            const pinned = IsPinnedNpc(c.name);

            return `
                <div class="mib-char">
                    <div class="mib-char-main">
                        <span class="mib-char-icon">${EscapeHtml(c.icon || "•")}</span>
                        <span class="mib-char-name">${EscapeHtml(c.name)}</span>
                        <button
                            type="button"
                            class="mib-pin-btn ${pinned ? "mib-pinned" : ""}"
                            data-mib-pin="${EscapeHtml(c.name)}"
                            title="${EscapeHtml(pinned ? T("unpinNpc") : T("pinNpc"))}"
                            aria-label="${EscapeHtml(pinned ? T("unpinNpc") : T("pinNpc"))}"
                        ></button>
                        ${c.presence ? `<span class="mib-presence-chip ${c.presence.cls}">${EscapeHtml(T(c.presence.key))}</span>` : ""}
                        ${mood ? `<span class="mib-chip mib-mood">${EscapeHtml(mood)}</span>` : ""}
                    </div>
                    <div class="mib-tags">
                        ${visibleTags.map(tag => `<span class="mib-chip">${EscapeHtml(tag)}</span>`).join("")}
                    </div>
                </div>
            `;
        }).join("")
        : `<div class="mib-empty">${EscapeHtml(T("noData"))}</div>`;

    const sortedRels = SortRelationsByPriority(state.rels);
    const filteredRels = GetFilteredRelations(state.rels);

    const relsHtml = filteredRels.length
        ? `${RenderRelationFilterNote(sortedRels)}${filteredRels.map(r => RenderRelationCard(r, state, history)).join("")}`
        : `<div class="mib-empty">${EscapeHtml(T("noData"))}</div>`;

    // Thoughts that no relationship card shows, including the ones whose owner
    // the model left unclear.
    const shownThoughts = new Set(
        gThoughtsEnabled
            ? filteredRels.map(rel => FindThoughtForNpc(state.thoughts || [], rel.source, sortedRels.map(rel => rel.source))).filter(Boolean)
            : []
    );
    const extraThoughts = gThoughtsEnabled
        ? (state.thoughts || []).filter(thought => !shownThoughts.has(thought))
        : [];

    const thoughtsHtml = extraThoughts.length
        ? extraThoughts.map(t => `
            <div class="mib-thought ${t.unresolved ? "mib-thought-unresolved" : ""}">
                <b>${EscapeHtml(t.name || T("unknownNpc"))}:</b> ${EscapeHtml(t.text)}
            </div>
        `).join("")
        : "";

    const nsfwHtml = gShowNsfw && state.nsfw
        ? `
            <div class="mib-section mib-nsfw">
                <div class="mib-section-title">${EscapeHtml(T("nsfw"))}</div>
                <div><b>${EscapeHtml(T("fetishes"))}:</b> ${EscapeHtml(state.nsfw.f)}</div>
                <div><b>${EscapeHtml(T("positions"))}:</b> ${EscapeHtml(state.nsfw.p)}</div>
            </div>`
        : "";

    return `
        <div class="mib-scene-grid">
            <div class="mib-header">
                <div class="mib-location">${EscapeHtml(GetThemeLocationIcon())} ${EscapeHtml(state.scene.loc)}</div>
                <div class="mib-meta">
                    <span>⏰ ${EscapeHtml(state.scene.time)}</span>
                    <span>📅 ${EscapeHtml(state.scene.date)}</span>
                    <span>☁ ${EscapeHtml(state.scene.weather)}</span>
                </div>
            </div>

            <div class="mib-section">
                <div class="mib-section-title">${EscapeHtml(GetThemeCharsIcon())} ${EscapeHtml(T("chars"))}</div>
                ${charsHtml}
            </div>

            <div class="mib-section">
                <div class="mib-section-title">${EscapeHtml(GetThemeRelationsIcon())} ${EscapeHtml(T("rels"))}</div>
                ${relsHtml}
            </div>

            ${thoughtsHtml ? `
                <div class="mib-section">
                    <div class="mib-section-title">${EscapeHtml(T("thoughts"))}</div>
                    ${thoughtsHtml}
                </div>` : ""}

            ${nsfwHtml}
        </div>`;
}

function RenderChronicleTab(state) {
    if (!gChronicleEnabled) {
        return `<div class="mib-empty">${EscapeHtml(T("noData"))}</div>`;
    }

    const events = state.chronicle.events || [];
    const threads = state.chronicle.threads || [];
    // Buttons carry the item text: an older board shows its own snapshot, and
    // the current chronicle is searched by that text, not by position.
    const eventItems = events.map(event => `
                        <li class="mib-chronicle-item">
                            <span class="mib-chronicle-text">${EscapeHtml(event)}</span>
                            <button type="button" class="mib-chronicle-del" data-mib-del-event="${EscapeHtml(event)}" title="${EscapeHtml(T("deleteItem"))}" aria-label="${EscapeHtml(T("deleteItem"))}">×</button>
                        </li>`).join("");
    const threadItems = threads.map(thread => `
                        <li class="mib-chronicle-item">
                            <span class="mib-chronicle-text">${EscapeHtml(thread)}</span>
                            <button type="button" class="mib-chronicle-del mib-chronicle-done" data-mib-del-thread="${EscapeHtml(thread)}" title="${EscapeHtml(T("resolveThread"))}" aria-label="${EscapeHtml(T("resolveThread"))}">✓</button>
                        </li>`).join("");

    return `
        <div class="mib-section">
            <div class="mib-section-title">${EscapeHtml(T("chronicle"))}</div>
            ${events.length
                ? `<ol class="mib-chronicle-list">${eventItems}</ol>`
                : `<div class="mib-empty">${EscapeHtml(T("noData"))}</div>`}
            <div class="mib-chronicle-add-row">
                <input type="text" class="mib-chronicle-input" data-mib-input-event placeholder="${EscapeHtml(T("addEventPlaceholder"))}" />
                <button type="button" class="mib-chronicle-add-btn" data-mib-add-event>${EscapeHtml(T("addBtn"))}</button>
            </div>
        </div>

        <div class="mib-section">
            <div class="mib-section-title">${EscapeHtml(T("openThreads"))}</div>
            ${threads.length
                ? `<ul class="mib-thread-list">${threadItems}</ul>`
                : `<div class="mib-empty">${EscapeHtml(T("noData"))}</div>`}
            <div class="mib-chronicle-add-row">
                <input type="text" class="mib-chronicle-input" data-mib-input-thread placeholder="${EscapeHtml(T("addThreadPlaceholder"))}" />
                <button type="button" class="mib-chronicle-add-btn" data-mib-add-thread>${EscapeHtml(T("addBtn"))}</button>
            </div>
        </div>`;
}

function RenderNotesTab() {
    return `
        <div class="mib-section mib-notes-section">
            <div class="mib-section-title">${EscapeHtml(T("notes"))}${gInjectNotes ? `<span class="mib-notes-flag" title="${EscapeHtml(T("injectNotes"))}">${EscapeHtml(T("notesToModel"))}</span>` : ""}</div>
            <textarea class="mib-notes-input" placeholder="${EscapeHtml(T("notesPlaceholder"))}">${EscapeHtml(gNotes)}</textarea>
        </div>`;
}

const kBarStyleOptions = [
    ["kanon", "barKanon"],
    ["classic", "barClassic"],
    ["deep", "barDeep"],
    ["glass", "barGlass"],
    ["soft", "barSoft"],
    ["pixel", "barPixel"],
    ["candy", "barCandy"],
    ["prism", "barPrism"],
    ["neon", "barNeon"],
    ["terminal", "barTerminal"],
    ["hearts", "barHearts"],
    ["constellation", "barConstellation"],
    ["vials", "barVials"],
    ["evidence", "barEvidence"],
    ["runic", "barRunic"],
    ["rosary", "barRosary"],
    ["sigil", "barSigil"],
    ["energon", "barEnergon"],
    ["web", "barWeb"],
    ["brush", "barBrush"],
    ["heartbeat", "barHeartbeat"],
    ["moonphases", "barMoonphases"]
];

const kThemeOptions = [
    ["kanon", "Kanon.exe"],
    ["tavern", "Tavern Native (Adaptive)"],
    ["nocturne", "Nocturne"],
    ["burgundy", "Burgundy"],
    ["ashrose", "Ash Rose"],
    ["coldsteel", "Cold Steel"],
    ["frostwhite", "Frost White"],
    ["pixel", "Pixel Neon"],
    ["pinkbite", "Pink Bite"],
    ["violetglass", "Violet Glass"],
    ["verdantgrove", "Verdant Grove"],
    ["sandalwood", "Sandalwood"],
    ["gengar", "Gengar"],
    ["systemlog", "System Log"],
    ["terminal", "Terminal"],
    ["oraclemoon", "Oracle Moon"],
    ["bloodmoon", "Blood Moon"],
    ["casefile", "Case File"],
    ["obsidianregistry", "Obsidian Registry"],
    ["reliquary", "Reliquary"],
    ["aurum", "Aurum"],
    ["silvernitrate", "Silver Nitrate"],
    ["neonquest", "Neon Quest"],
    ["shockwave", "Shockwave"],
    ["lockdown", "Lockdown"],
    ["hotrod", "Hot Rod"],
    ["gryffindor", "Gryffindor"],
    ["slytherin", "Slytherin"],
    ["ravenclaw", "Ravenclaw"],
    ["hufflepuff", "Hufflepuff"],
    ["spiderman", "Spider-Man"],
    ["venom", "Venom"],
    ["disco", "Revachol Disco"],
    ["vhs", "VHS 1994"],
    ["porcelain", "Kintsugi Porcelain"],
    ["abyss", "Bio-Abyss"],
    ["tarot", "Arcana Tarot"]
];

const kThemePreviewMap = {
    kanon: {
        label: {
            ru: "Маяк в шторм, голубые маки, пиксельный Ктулху и статика",
            en: "Storm lighthouse, blue poppies, pixel eldritch & static"
        },
        bg: "#050c16",
        bg2: "#0c1d33",
        accent: "#5ce1ff",
        accent2: "#2e7bff",
        text: "#e6f6ff",
        danger: "#ff3e7f"
    },
        tavern: {
        label: {
            ru: "Адаптивная тема: подстраивается под цвета, шрифт и стекло вашей темы SillyTavern",
            en: "Adaptive theme: matches your active SillyTavern colors, font, and blur"
        },
        bg: "var(--SmartThemeBlurTintColor, #181a20)",
        bg2: "var(--SmartThemeChatTintColor, #22252e)",
        accent: "var(--SmartThemeQuoteColor, #9bb8ff)",
        accent2: "var(--SmartThemeEmColor, #c4b5fd)",
        text: "var(--SmartThemeBodyColor, #e5e7eb)",
        danger: "#f87171"
    },
    nocturne: {
        label: { ru: "Ночное синее стекло", en: "Midnight blue glass" },
        bg: "#141824",
        bg2: "#1c2232",
        accent: "#8fb4ff",
        accent2: "#c09cff",
        text: "#dbe3ff",
        danger: "#ff8f9f"
    },
    burgundy: {
        label: { ru: "Винный, тёплый, драматичный", en: "Wine-dark and dramatic" },
        bg: "#221419",
        bg2: "#311c24",
        accent: "#ff9bb3",
        accent2: "#e0a7ff",
        text: "#ffe2ea",
        danger: "#ff9bb3"
    },
    ashrose: {
        label: { ru: "Пепельная роза", en: "Muted rose dusk" },
        bg: "#211a20",
        bg2: "#2d242c",
        accent: "#f0a8c4",
        accent2: "#caa8ff",
        text: "#f3dfe8",
        danger: "#f0a8c4"
    },
    coldsteel: {
        label: { ru: "Холодный металл", en: "Cold iron and steel" },
        bg: "#15191c",
        bg2: "#20272d",
        accent: "#9ec7d9",
        accent2: "#b3b9df",
        text: "#dde6eb",
        danger: "#c89292"
    },
    frostwhite: {
        label: { ru: "Морозное небо", en: "Frosted pale blue" },
        bg: "#253446",
        bg2: "#2d4158",
        accent: "#7fb8ff",
        accent2: "#a8bfff",
        text: "#e3eefc",
        danger: "#e06c84"
    },
    pixel: {
        label: { ru: "Пиксельный неон", en: "Retro pixel neon" },
        bg: "#17132b",
        bg2: "#221b3f",
        accent: "#a6ff78",
        accent2: "#7de8ff",
        text: "#d8ffd0",
        danger: "#ff7f9f"
    },
    pinkbite: {
        label: { ru: "Сахарный розовый укус", en: "Sweet pink bite" },
        bg: "#2a1526",
        bg2: "#3a1d35",
        accent: "#ff8fc7",
        accent2: "#ffc2e6",
        text: "#ffe6f4",
        danger: "#ff7ba5"
    },
    violetglass: {
        label: { ru: "Фиолетовое стекло", en: "Soft violet glass" },
        bg: "#1b1830",
        bg2: "#2a2344",
        accent: "#b69cff",
        accent2: "#8fd4ff",
        text: "#efeaff",
        danger: "#ff92b2"
    },
    verdantgrove: {
        label: { ru: "Лес, мох и приглушённое золото", en: "Forest moss and muted gold" },
        bg: "#162019",
        bg2: "#223126",
        accent: "#9fcb8f",
        accent2: "#d6c68b",
        text: "#e7f1e4",
        danger: "#d97f87"
    },
    sandalwood: {
        label: { ru: "Тёплое дерево и бежевый свет", en: "Warm sandalwood and beige light" },
        bg: "#2a221b",
        bg2: "#3a2f25",
        accent: "#ddb27a",
        accent2: "#cfa98e",
        text: "#f5eadc",
        danger: "#d98b7d"
    },
    gengar: {
        label: { ru: "Фиолетовый неон и призрачная пакость", en: "Purple neon ghost mischief" },
        bg: "#14091f",
        bg2: "#25103d",
        accent: "#b86cff",
        accent2: "#ff5fd7",
        text: "#f3e7ff",
        danger: "#ff5d8f"
    },
    systemlog: {
        label: { ru: "Терминальный лог, холодный неон", en: "System log and cold neon" },
        bg: "#07090c",
        bg2: "#101820",
        accent: "#6bd6ff",
        accent2: "#ff6f9f",
        text: "#d8e7ee",
        danger: "#ff5e6c"
    },
    reliquary: {
        label: { ru: "Чёрное дерево, старая бронза и окисленная медь", en: "Black wood, aged bronze and oxidized copper" },
        bg: "#080c0b",
        bg2: "#131a17",
        accent: "#b89a5d",
        accent2: "#4f8b7b",
        text: "#e7dfce",
        danger: "#a94f59"
    },
    aurum: {
        label: { ru: "Старое золото, чёрный лак и тёплое шампанское", en: "Old gold, black lacquer and warm champagne" },
        bg: "#100d09",
        bg2: "#241a0e",
        accent: "#d4af5a",
        accent2: "#f0d89a",
        text: "#f3e8ce",
        danger: "#a95e4b"
    },
    silvernitrate: {
        label: { ru: "Серебряная плёнка, угольный дым и старое кино", en: "Silver film, charcoal smoke and old cinema" },
        bg: "#111313",
        bg2: "#292b2a",
        accent: "#b7b7ad",
        accent2: "#777b78",
        text: "#e2e0d7",
        danger: "#92716c"
    },
    terminal: {
        label: { ru: "Старый зелёный CRT", en: "Old green CRT" },
        bg: "#020b06",
        bg2: "#06160c",
        accent: "#38ff7a",
        accent2: "#b6ff6a",
        text: "#c8ffd2",
        danger: "#ff9b4a"
    },
    oraclemoon: {
        label: { ru: "Мистическая луна и бархат", en: "Mystic moon velvet" },
        bg: "#171122",
        bg2: "#261a35",
        accent: "#d8b86a",
        accent2: "#b98cff",
        text: "#f2e8ff",
        danger: "#ff7fa8"
    },
    bloodmoon: {
        label: { ru: "Бордо, кровь и старое золото", en: "Burgundy blood and old gold" },
        bg: "#1a080d",
        bg2: "#2a1017",
        accent: "#b84552",
        accent2: "#d6a35f",
        text: "#f4e1dc",
        danger: "#e05a67"
    },
    casefile: {
        label: { ru: "Детективное дело и лента улик", en: "Case file and evidence tape" },
        bg: "#151412",
        bg2: "#25221d",
        accent: "#e0b84f",
        accent2: "#b7afa1",
        text: "#eee5d8",
        danger: "#d65f4f"
    },
    obsidianregistry: {
        label: { ru: "Тёмный архив и старое золото", en: "Dark archive and old gold" },
        bg: "#07130f",
        bg2: "#10231b",
        accent: "#d7c28a",
        accent2: "#77b68c",
        text: "#e4eee5",
        danger: "#d9876f"
    },
    neonquest: {
        label: { ru: "Игровой HUD и синий неон", en: "Game HUD and blue neon" },
        bg: "#020817",
        bg2: "#061a33",
        accent: "#00d9ff",
        accent2: "#2f7cff",
        text: "#d8f7ff",
        danger: "#ff4f9a"
    },
    shockwave: {
        label: { ru: "Фиолетовый техно-металл", en: "Violet techno metal" },
        bg: "#120b18",
        bg2: "#261534",
        accent: "#cc7cff",
        accent2: "#ff71c8",
        text: "#f3ebff",
        danger: "#ff6a9d"
    },
    lockdown: {
        label: { ru: "Серый металл и охотничий HUD", en: "Gray steel hunter HUD" },
        bg: "#0d1114",
        bg2: "#1c2327",
        accent: "#86c98a",
        accent2: "#a6b2b8",
        text: "#e6ecef",
        danger: "#d9876f"
    },
    hotrod: {
        label: { ru: "Огонь, чёрный металл и скорость", en: "Fire black speed" },
        bg: "#120b08",
        bg2: "#2a1208",
        accent: "#ff8a2a",
        accent2: "#ffcf63",
        text: "#fff1d8",
        danger: "#ff6f4f"
    },
    gryffindor: {
        label: { ru: "Бордо, золото и гербовый жар", en: "Crimson gold heraldry" },
        bg: "#2a1114",
        bg2: "#4a161b",
        accent: "#d4a94e",
        accent2: "#f0d28a",
        text: "#f9e8db",
        danger: "#ff8b7f"
    },
    slytherin: {
        label: { ru: "Изумруд, серебро и холод", en: "Emerald silver cold sheen" },
        bg: "#0f1b16",
        bg2: "#173027",
        accent: "#7dc8a2",
        accent2: "#c7d2cf",
        text: "#e6f2ed",
        danger: "#c98f98"
    },
    ravenclaw: {
        label: { ru: "Сапфир и бронза", en: "Sapphire and bronze" },
        bg: "#121c2f",
        bg2: "#1b2d4a",
        accent: "#8da8d8",
        accent2: "#b8894f",
        text: "#edf2fb",
        danger: "#d58d86"
    },
    hufflepuff: {
        label: { ru: "Мёд, янтарь и тёплый свет", en: "Honey amber warmth" },
        bg: "#241d13",
        bg2: "#3a2b14",
        accent: "#e0b94a",
        accent2: "#f3d889",
        text: "#f8eed5",
        danger: "#d69a62"
    },
    spiderman: {
        label: { ru: "Красный костюм, ночной Нью-Йорк и паутина", en: "Red suit, midnight New York and web threads" },
        bg: "#080f20",
        bg2: "#122745",
        accent: "#ff6572",
        accent2: "#8dc8ff",
        text: "#eef4ff",
        danger: "#ff8d85"
    },
    venom: {
        label: { ru: "Чёрный симбиот, белые блики и бордовый след", en: "Black symbiote, white highlights and burgundy" },
        bg: "#040507",
        bg2: "#171b23",
        accent: "#e4eaf2",
        accent2: "#d47b8c",
        text: "#f1f3f7",
        danger: "#f18496"
    },
    disco: {
        label: { ru: "Масляные мазки, ржавая охра и нуар Ревашоля", en: "Oil brushstrokes, rusty ochre and Revachol noir" },
        bg: "#161311",
        bg2: "#261f1a",
        accent: "#e06d3b",
        accent2: "#7fa69b",
        text: "#efe6d8",
        danger: "#d94e41"
    },
    vhs: {
        label: { ru: "Ночной эфир 1994, кассетный глитч и жёлтые субтитры", en: "Late night 1994, tape glitch and yellow subtitles" },
        bg: "#090817",
        bg2: "#161233",
        accent: "#ffd84d",
        accent2: "#05d9e8",
        text: "#f0eff7",
        danger: "#ff2a6d"
    },
    porcelain: {
        label: { ru: "Тёплый фарфор, золотые швы кинцуги и красная тушь", en: "Warm porcelain, gold kintsugi seams and cinnabar ink" },
        bg: "#ece5d8",
        bg2: "#dfd6c5",
        accent: "#b8332a",
        accent2: "#b88928",
        text: "#241f1c",
        danger: "#c92a2a"
    },
    abyss: {
        label: { ru: "Марианская впадина и биолюминесцентные пузырьки", en: "Mariana trench and bioluminescent bubbles" },
        bg: "#020810",
        bg2: "#061829",
        accent: "#00f5d4",
        accent2: "#9b5de5",
        text: "#dcfaf7",
        danger: "#ff4d7d"
    },
    tarot: {
        label: { ru: "Старинная гравюра, арканы Таро и античное золото", en: "Old engraving, Tarot arcana and antique gold" },
        bg: "#0d0b12",
        bg2: "#1b1626",
        accent: "#d9b464",
        accent2: "#8f79b8",
        text: "#f2ead8",
        danger: "#c75866"
    }
};

function GetThemePreview(theme = gTheme) {
    return kThemePreviewMap[theme] || null;
}

function RenderThemeSelectOptions(activeValue) {
    return kThemeOptions.map(([value, label]) => `
        <option value="${EscapeHtml(value)}" ${activeValue === value ? "selected" : ""}>
            ${EscapeHtml(label)}
        </option>
    `).join("");
}

function RenderThemePreview(theme = gTheme) {
    const preview = GetThemePreview(theme);

    if (!preview) {
        return `
            <div class="mib-theme-preview">
                <div class="mib-theme-preview-label">${EscapeHtml(T("themePreviewMissing"))}</div>
            </div>
        `;
    }

    const label = preview.label?.[gLang] || preview.label?.en || "";

    return `
        <div class="mib-theme-preview" data-mib-theme-preview>
            <div class="mib-theme-preview-swatches">
                <span class="mib-swatch" style="background:${EscapeHtml(preview.bg)}"></span>
                <span class="mib-swatch" style="background:${EscapeHtml(preview.bg2)}"></span>
                <span class="mib-swatch" style="background:${EscapeHtml(preview.accent)}"></span>
                <span class="mib-swatch" style="background:${EscapeHtml(preview.accent2)}"></span>
                <span class="mib-swatch" style="background:${EscapeHtml(preview.text)}"></span>
                <span class="mib-swatch" style="background:${EscapeHtml(preview.danger)}"></span>
            </div>
            <div class="mib-theme-preview-label">
                ${EscapeHtml(T("themePreview"))}: ${EscapeHtml(label)}
            </div>
        </div>
    `;
}

function RenderStyleSelectOptions(options, activeValue) {
    return options.map(([value, labelKey]) => `
        <option value="${EscapeHtml(value)}" ${activeValue === value ? "selected" : ""}>
            ${EscapeHtml(T(labelKey))}
        </option>
    `).join("");
}

function RenderCompactPanel(state = gState) {
    const rels = GetFilteredRelations(state.rels || []).slice(0, gRelationFilter === "all" ? 8 : 5);

    // A chip with a thin track under it, which shows how far the value goes.
    const stat = (label, value, delta, kind) => `
            <span class="mib-compact-stat mib-compact-stat-${kind}" style="--mib-fill:${Math.abs(Clamp(value, -100, 100)) / 100}" title="${EscapeHtml(T(kind))}">
                ${RenderMiniStatChip(label, value, delta, kind)}
            </span>`;

    const relsHtml = rels.length
        ? rels.map(r => `
            <div class="mib-compact-rel">
                <div class="mib-compact-rel-top">
                    <span class="mib-compact-name">${EscapeHtml(r.source)}</span>
                    ${r.status ? `<span class="mib-status-chip">${EscapeHtml(r.status)}</span>` : ""}
                </div>

                <div class="mib-compact-stats">
                    ${stat("A", r.a, r.ac, "affection")}
                    ${stat("T", r.tr, r.tc, "trust")}
                    ${stat("L", r.l, r.lc, "love")}
                </div>
            </div>
        `).join("")
        : `<div class="mib-empty">${EscapeHtml(T("noData"))}</div>`;

    const titleData = GetThemeTitleData();

    return `
        <div class="mib-board mib-board-compact mib-theme-${EscapeHtml(gTheme)} mib-bars-${EscapeHtml(gBarStyle)} ${GetCornerClass()}" data-mib-board>
            <div class="mib-compact-topbar">
                <div class="mib-compact-brand">${EscapeHtml(titleData.main)}</div>

                <div class="mib-title-actions">
                    ${RenderPanelButtons()}
                </div>
            </div>

            <div class="mib-compact-list">
                ${relsHtml}
            </div>

            <div class="mib-compact-location">${EscapeHtml(GetThemeLocationIcon())} ${EscapeHtml(state.scene.loc || "???")}</div>
        </div>`;
}

function RenderMobilePanelContent(state = gState) {
    const titleData = GetThemeTitleData();
    const body = gActiveTab === "chronicle"
        ? RenderChronicleTab(state)
        : gActiveTab === "notes"
            ? RenderNotesTab()
            : RenderSceneTab(state, gRelSeries);

    return `
        <div class="mib-mobile-board" data-mib-board>
            <div class="mib-mobile-head">
                <div class="mib-mobile-head-top">
                    <div class="mib-mobile-titles">
                        <div class="mib-mobile-title">${EscapeHtml(titleData.main)}</div>
                        <div class="mib-mobile-subtitle">${EscapeHtml(state.scene.loc || "???")}</div>
                    </div>
                    <div class="mib-title-actions">
                        <button type="button" class="mib-style-btn" title="${EscapeHtml(T("styleMenu"))}" aria-label="${EscapeHtml(T("styleMenu"))}">${PanelIcon("style")}</button>
                        <button type="button" class="mib-dossier-btn" title="${EscapeHtml(T("dossier"))}" aria-label="${EscapeHtml(T("dossier"))}">${PanelIcon("dossier")}</button>
                        <button type="button" class="mib-debug-btn" title="${EscapeHtml(T("debugXml"))}" aria-label="${EscapeHtml(T("debugXml"))}">${PanelIcon("code")}</button>
                    </div>
                </div>
            </div>

            ${RenderTabs(state)}

            <div class="mib-mobile-content">
                ${body}
            </div>
        </div>
    `;
}

// Shown in the message when its block could not be read.
function RenderBlockNotice(kind) {
    const label = kind === "truncated" ? T("xmlTruncated") : T("xmlNotRecognized");
    return `
        <div class="mib-notice" data-mib-notice="${EscapeHtml(kind)}">
            <span class="mib-notice-text">⚠ ${EscapeHtml(label)}</span>
            <button type="button" class="mib-notice-fix" data-mib-fix-xml>${EscapeHtml(T("fixXml"))}</button>
        </div>`;
}

function RenderPanel(state = gState, history = gRelSeries, options = {}) {
    if (gSceneViewMode === "compact") {
        return RenderCompactPanel(state);
    }

    const body = gActiveTab === "chronicle"
        ? RenderChronicleTab(state)
        : gActiveTab === "notes"
            ? RenderNotesTab()
            : RenderSceneTab(state, history);

    const titleData = GetThemeTitleData();

    return `
        <div class="mib-board mib-theme-${EscapeHtml(gTheme)} mib-bars-${EscapeHtml(gBarStyle)} ${GetCornerClass()}" data-mib-board>
            <div class="mib-title-row">
                <div>
                    <div class="mib-title">${EscapeHtml(titleData.main)}</div>
                    ${titleData.sub ? `<div class="mib-subtitle">${EscapeHtml(titleData.sub)}</div>` : ""}
                </div>

                <div class="mib-title-actions">
                    ${RenderPanelButtons()}
                </div>
            </div>

            ${options.recovered ? `<div class="mib-notice mib-notice-warn" data-mib-notice="recovered">⚠ ${EscapeHtml(T("xmlRecovered"))}</div>` : ""}

            ${RenderTabs(state)}

            <div class="mib-tab-body">
                ${body}
            </div>
        </div>`;
}

function AddManualChronicleEntry(type, rawValue) {
    const clean = LimitText(rawValue, 160);
    if (!clean || !gChronicleEnabled) return;

    // Re-adding an item the user hid before makes it visible again.
    const dismissed = GetDismissedChronicleSet();
    if (dismissed.delete(NormalizeText(clean))) SaveDismissedChronicleSet(dismissed);

    if (type === "event") {
        gManual.events = MergeUniqueList(gManual.events, [clean], 60);
    } else {
        gManual.threads = MergeUniqueList(gManual.threads, [clean], kMaxThreads + 4);
    }

    SaveManualChronicle();
    ReprocessChat();
    InjectPrompt();
}

// ---- board interactions --------------------------------------------

const SchedulePromptRefresh = Debounce(() => InjectPrompt(), 400);

function WirePanel(root) {
    if (!root) return;

    root.querySelectorAll("[data-mib-tab]").forEach(button => {
        button.addEventListener("click", () => {
            gActiveTab = button.dataset.mibTab || "scene";
            StoreSet("ActiveTab", gActiveTab);
            QueueSaveSettings();
            RerenderAllPanels();
        });
    });

    root.querySelectorAll(".mib-notes-input").forEach(textarea => {
        textarea.addEventListener("input", () => {
            gNotes = textarea.value || "";
            SaveNotes();
            SyncNotesTextareas(textarea);
            // Typing must not re-read the whole chat on every keystroke.
            if (gInjectNotes) SchedulePromptRefresh();
        });
    });

    root.querySelectorAll(".mib-pin-btn").forEach(button => {
        button.addEventListener("click", event => {
            event.preventDefault();
            event.stopPropagation();

            const name = button.dataset.mibPin || "";
            if (!name) return;

            TogglePinnedNpc(name);
            ReprocessChat();
        });
    });

    root.querySelectorAll(".mib-rel-toggle").forEach(toggle => {
        toggle.addEventListener("click", event => {
            event.preventDefault();

            const card = toggle.closest(".mib-rel-accordion");
            if (!card) return;

            const isOpen = card.classList.toggle("mib-open");
            toggle.setAttribute("aria-expanded", isOpen ? "true" : "false");

            const sourceKey = card.dataset.mibRelSource;
            if (sourceKey) {
                if (isOpen) {
                    gCollapsedRels.delete(sourceKey);
                } else {
                    gCollapsedRels.add(sourceKey);
                }
            }
        });
    });

    root.querySelectorAll(".mib-style-btn").forEach(button => {
        button.addEventListener("click", event => {
            event.preventDefault();
            event.stopPropagation();
            ToggleStyleMenu(root);
        });
    });

    root.querySelectorAll(".mib-dossier-btn").forEach(button => {
        button.addEventListener("click", event => {
            event.preventDefault();
            event.stopPropagation();
            ToggleDossier(root);
        });
    });

    root.querySelectorAll("[data-mib-panel-mode]").forEach(button => {
        button.addEventListener("click", event => {
            event.preventDefault();
            event.stopPropagation();

            gSceneViewMode = button.dataset.mibPanelMode || "full";
            StoreSet("SceneViewMode", gSceneViewMode);
            QueueSaveSettings();

            RerenderAllPanels();
        });
    });

    root.querySelectorAll(".mib-debug-btn").forEach(button => {
        button.addEventListener("click", event => {
            event.preventDefault();
            event.stopPropagation();
            ToggleXmlInspector(root);
        });
    });

    root.querySelectorAll("[data-mib-fix-xml]").forEach(button => {
        button.addEventListener("click", event => {
            event.preventDefault();
            event.stopPropagation();
            ToggleXmlInspector(root);
        });
    });

    // Hiding an event or closing a thread works on the item text: older boards
    // show their own snapshot, so a position would hit the wrong entry there.
    root.querySelectorAll("[data-mib-del-event], [data-mib-del-thread]").forEach(button => {
        button.addEventListener("click", event => {
            event.preventDefault();
            event.stopPropagation();

            const isThread = button.hasAttribute("data-mib-del-thread");
            const itemText = isThread ? button.dataset.mibDelThread : button.dataset.mibDelEvent;
            if (!itemText) return;

            const norm = NormalizeText(itemText);
            AddDismissedChronicleItem(itemText);
            const manualList = isThread ? gManual.threads : gManual.events;
            const kept = manualList.filter(item => NormalizeText(item) !== norm);
            if (isThread) gManual.threads = kept;
            else gManual.events = kept;

            SaveManualChronicle();
            ReprocessChat();
            InjectPrompt();
        });
    });

    const eventInput = root.querySelector("[data-mib-input-event]");
    const eventAddBtn = root.querySelector("[data-mib-add-event]");
    if (eventInput && eventAddBtn) {
        eventAddBtn.onclick = () => AddManualChronicleEntry("event", eventInput.value);
        eventInput.addEventListener("keydown", e => {
            if (e.key === "Enter") {
                e.preventDefault();
                AddManualChronicleEntry("event", eventInput.value);
            }
        });
    }

    const threadInput = root.querySelector("[data-mib-input-thread]");
    const threadAddBtn = root.querySelector("[data-mib-add-thread]");
    if (threadInput && threadAddBtn) {
        threadAddBtn.onclick = () => AddManualChronicleEntry("thread", threadInput.value);
        threadInput.addEventListener("keydown", e => {
            if (e.key === "Enter") {
                e.preventDefault();
                AddManualChronicleEntry("thread", threadInput.value);
            }
        });
    }
}

// ---- popovers -------------------------------------------------------
// Style menu, dossier and XML inspector open inside their board. Only one is
// open at a time; Escape or a click elsewhere closes it.

let gStyleMenuHostId = null;

function CloseAllPopovers() {
    let closed = false;
    document.querySelectorAll(".mib-style-menu, .mib-dossier-panel, .mib-xml-inspector").forEach(element => {
        element.remove();
        closed = true;
    });
    if (closed) {
        gStyleMenuOpen = false;
        gStyleMenuHostId = null;
    }
    return closed;
}

// A re-rendered host gets its menu back.
function ReopenStyleMenu(host, hostId) {
    if (!gStyleMenuOpen || gStyleMenuHostId !== hostId) return;
    if (!host.querySelector(".mib-style-btn") || host.querySelector(".mib-style-menu")) return;
    ToggleStyleMenu(host);
}

function IsPopoverControl(target) {
    return Boolean(target?.closest?.(".mib-style-btn, .mib-dossier-btn, .mib-debug-btn, .mib-notice-fix"));
}

function WatchOutsideClicks() {
    document.addEventListener("click", event => {
        if (event.target?.closest?.(".mib-style-menu, .mib-dossier-panel, .mib-xml-inspector")) return;
        if (IsPopoverControl(event.target)) return;
        CloseAllPopovers();
    }, true);
    document.addEventListener("keydown", event => {
        if (event.key === "Escape") CloseAllPopovers();
    });
}

function GetInspectorHost(root) {
    return root.closest(".mib-board-host, #mib_floating_host, #mib_dock_host, #mib_mobile_panel_host") || root;
}

function FindMessageByHost(host) {
    const mesId = host?.dataset?.mesId;
    if (mesId === undefined) return null;

    const index = Number(mesId);
    if (mesId === "" || Number.isNaN(index)) return null;

    return {
        index,
        message: GetContextSafe().chat?.[index] || null
    };
}

function FindLatestInfoblockMessage() {
    const chat = GetContextSafe().chat;

    if (!Array.isArray(chat)) return null;

    for (let index = chat.length - 1; index >= 0; index--) {
        const message = chat[index];

        if (!message || message.is_user || message.is_system) continue;
        if (!kBlockRegex.test(message.mes || "")) continue;

        return {
            index,
            message
        };
    }

    return null;
}

function ReplaceMomInfoblockInMessage(messageText, nextXml) {
    const text = String(messageText || "");
    const xml = String(nextXml || "").trim();

    if (!FindInfoblock(xml)?.complete) return null;

    const found = FindInfoblock(text);
    if (!found) return `${text.trim()}\n\n${xml}`;

    // The block is the last one in the message, or an unfinished one at its end.
    const start = text.lastIndexOf(found.rawXml);
    return `${text.slice(0, start).trimEnd()}\n\n${xml}${found.complete ? text.slice(start + found.rawXml.length) : ""}`.trimEnd();
}

function GetCurrentCharacterDossier() {
    const stContext = GetContextSafe();
    let character = stContext.characters?.[stContext.characterId];

    // Group chats have no active character index: show the member who spoke last.
    if (!character && Array.isArray(stContext.chat) && Array.isArray(stContext.characters)) {
        for (let index = stContext.chat.length - 1; index >= 0 && !character; index--) {
            const message = stContext.chat[index];
            if (!message || message.is_user || message.is_system || !message.name) continue;
            character = stContext.characters.find(item => item?.name === message.name);
        }
    }

    return {
        name: character?.name || stContext.name2 || "",
        description: character?.description || ""
    };
}

function ToggleDossier(root) {
    const board = root.querySelector?.("[data-mib-board]") || root.closest?.("[data-mib-board]") || root;
    if (!board) return;

    const existing = board.querySelector(".mib-dossier-panel");

    CloseAllPopovers();
    if (existing) return;

    const dossier = GetCurrentCharacterDossier();

    const panel = document.createElement("div");
    panel.className = "mib-dossier-panel";
    panel.innerHTML = `
        <div class="mib-dossier-head">
            <div>
                <div class="mib-dossier-kicker">${EscapeHtml(T("dossier"))}</div>
                <div class="mib-dossier-name">${EscapeHtml(dossier.name || "???")}</div>
            </div>
            <button type="button" class="mib-dossier-close">${EscapeHtml(T("dossierClose"))}</button>
        </div>

        <div class="mib-dossier-body">
            ${dossier.description
                ? EscapeHtml(dossier.description).replace(/\n/g, "<br>")
                : `<span class="mib-empty">${EscapeHtml(T("dossierEmpty"))}</span>`}
        </div>
    `;

    panel.querySelector(".mib-dossier-close")?.addEventListener("click", () => {
        panel.remove();
    });

    const anchor = board.querySelector(".mib-title-row, .mib-compact-topbar, .mib-mobile-head");
    if (anchor) {
        anchor.after(panel);
    } else {
        board.appendChild(panel);
    }
}

function ToggleStyleMenu(root) {
    const board = root.querySelector?.("[data-mib-board]") || root.closest?.("[data-mib-board]") || root;
    if (!board) return;

    const wasOpen = Boolean(board.querySelector(".mib-style-menu"));

    CloseAllPopovers();
    if (wasOpen) return;

    const isBound = HasCharacterBoundStyle();

    const menu = document.createElement("div");
    menu.className = "mib-style-menu";
    menu.innerHTML = `
        ${RenderThemePicker()}

        <div class="mib-style-menu-row mib-style-menu-row-bar">
            <label>
                <span>${EscapeHtml(T("barStyle"))}</span>
                <select class="mib-style-bar-select">
                    ${RenderStyleSelectOptions(kBarStyleOptions, gBarStyle)}
                </select>
            </label>
        </div>

        <div class="mib-style-menu-row">
            <label>
                <span>${EscapeHtml(T("cornerStyle"))}</span>
                <select class="mib-style-corner-select">
                    <option value="auto" ${gCornerStyle === "auto" ? "selected" : ""}>${EscapeHtml(T("cornerAuto"))}</option>
                    <option value="round" ${gCornerStyle === "round" ? "selected" : ""}>${EscapeHtml(T("cornerRound"))}</option>
                    <option value="sharp" ${gCornerStyle === "sharp" ? "selected" : ""}>${EscapeHtml(T("cornerSharp"))}</option>
                </select>
            </label>
        </div>

        <div class="mib-style-menu-row mib-style-bind-row">
            <label class="mib-style-bind-label">
                <input type="checkbox" class="mib-style-bind-check" ${isBound ? "checked" : ""} />
                <span>${EscapeHtml(T("bindCharStyle"))}</span>
            </label>
        </div>
    `;

    WireThemeCatalog(menu);

    menu.querySelector(".mib-style-bar-select")?.addEventListener("change", event => {
        gBarStyle = event.target.value || "classic";
        SaveStyleChoice();
        RerenderAllPanels();
    });

    menu.querySelector(".mib-style-corner-select")?.addEventListener("change", event => {
        gCornerStyle = event.target.value || "auto";
        SaveStyleChoice();
        RerenderAllPanels();
    });

    menu.querySelector(".mib-style-bind-check")?.addEventListener("change", event => {
        if (event.target.checked) {
            SaveCharacterBoundStyle();
        } else {
            // Without its own style this character shows the shared one again.
            ClearCharacterBoundStyle();
            LoadGlobalStyle();
            RerenderAllPanels();
        }
    });

    const titleRow = board.querySelector(".mib-title-row, .mib-compact-topbar, .mib-mobile-head, .mib-floating-header, .mib-dock-header");
    if (titleRow) {
        titleRow.after(menu);
    } else {
        board.prepend(menu);
    }

    gStyleMenuOpen = true;
    gStyleMenuHostId = root.dataset?.mesId != null ? String(root.dataset.mesId) : root.id || null;
}

function ToggleXmlInspector(root) {
    const host = GetInspectorHost(root);
    const board = root.querySelector?.("[data-mib-board]") || root.closest?.("[data-mib-board]") || root;

    if (!host) return;

    const wasOpen = Boolean(board?.querySelector(".mib-xml-inspector"));
    CloseAllPopovers();
    if (wasOpen || !board) return;

    const rawXml = host.dataset.rawXml || gLastRawXml || "";
    const canEditExactMessage = Boolean(FindMessageByHost(host));

    const inspector = document.createElement("div");
    inspector.className = "mib-xml-inspector";
    inspector.innerHTML = `
        <div class="mib-xml-actions">
            ${canEditExactMessage
                ? `<button type="button" class="mib-xml-apply">${EscapeHtml(T("applyXml"))}</button>`
                : `<button type="button" class="mib-xml-apply-latest">${EscapeHtml(T("applyLatestXml"))}</button>`
            }
            <button type="button" class="mib-xml-copy">${EscapeHtml(T("copyXml"))}</button>
            <button type="button" class="mib-xml-close">${EscapeHtml(T("closeXml"))}</button>
        </div>
        <textarea class="mib-xml-editor" spellcheck="false"></textarea>
        <div class="mib-xml-status"></div>
    `;

    const textarea = inspector.querySelector(".mib-xml-editor");
    const status = inspector.querySelector(".mib-xml-status");

    textarea.value = rawXml;

    const setStatus = (text, isError = false) => {
        status.textContent = text;
        status.classList.toggle("mib-xml-status-error", isError);
    };

    const applyXmlToFoundMessage = async (found, nextXml) => {
        const parsed = ParseMomInfoblock(nextXml);

        if (!parsed || parsed.invalid) {
            setStatus(T("xmlInvalid"), true);
            return false;
        }

        if (!found?.message) {
            setStatus(T("xmlNoMessage"), true);
            return false;
        }

        const nextMessageText = ReplaceMomInfoblockInMessage(found.message.mes, nextXml);

        if (!nextMessageText) {
            setStatus(T("xmlInvalid"), true);
            return false;
        }

        found.message.mes = nextMessageText;

        // SillyTavern restores swipes[swipe_id] when the user returns to this swipe.
        const swipeId = found.message.swipe_id;
        if (Array.isArray(found.message.swipes) && Number.isInteger(swipeId) && swipeId >= 0) {
            found.message.swipes[swipeId] = nextMessageText;
        }

        host.dataset.rawXml = nextXml;
        setStatus(T("xmlSaving"), false);

        ReprocessChat();
        InjectPrompt();

        // The context publishes saveChatConditional() under the name "saveChat".
        const stContext = GetContextSafe();
        const save = stContext?.saveChat || stContext?.saveChatConditional;
        let saved = false;

        if (typeof save !== "function") {
            console.warn("[MIB] This SillyTavern has no chat save function in its context");
        } else {
            try {
                await save.call(stContext);
                saved = true;
            } catch (error) {
                console.warn("[MIB] Chat save failed:", error);
            }
        }

        const message = saved ? T("xmlSaved") : T("xmlSaveFailed");
        setStatus(message, !saved);
        // The floating window and the dock are rebuilt above; their inspector is gone.
        if (!status.isConnected) ShowToast(saved ? "success" : "error", message);

        return true;
    };

    inspector.querySelector(".mib-xml-close")?.addEventListener("click", () => {
        inspector.remove();
    });

    inspector.querySelector(".mib-xml-copy")?.addEventListener("click", async () => {
        try {
            await navigator.clipboard.writeText(textarea.value || "");
            setStatus(T("copyXml"), false);
        } catch (error) {
            console.warn("[MIB] Copy XML failed:", error);
        }
    });

    const apply = (found, xml) => {
        applyXmlToFoundMessage(found, xml).catch(error => console.error("[MIB] Apply XML failed:", error));
    };

    inspector.querySelector(".mib-xml-apply")?.addEventListener("click", () => {
        apply(FindMessageByHost(host), textarea.value || "");
    });

    inspector.querySelector(".mib-xml-apply-latest")?.addEventListener("click", () => {
        const found = FindLatestInfoblockMessage();

        if (!found?.message) {
            setStatus(T("xmlLatestNotFound"), true);
            return;
        }

        apply(found, textarea.value || "");
    });

    const anchor = board.querySelector(".mib-title-row, .mib-compact-topbar, .mib-mobile-head");
    if (anchor) {
        anchor.after(inspector);
    } else {
        board.appendChild(inspector);
    }
}

function SyncNotesTextareas(source) {
    document.querySelectorAll(".mib-notes-input").forEach(textarea => {
        if (textarea !== source) {
            textarea.value = gNotes;
        }
    });
}

function ShouldRenderInline() {
    return gDisplayMode === "inline" || gDisplayMode === "inline_dock";
}

function ShouldRenderFloating() {
    return gDisplayMode === "floating";
}

function ShouldRenderDock() {
    return gDisplayMode === "dock" || gDisplayMode === "inline_dock";
}

function GetOrCreateMessageHost(mesTextEl) {
    let host = mesTextEl.querySelector(".mib-board-host");

    if (!host) {
        host = document.createElement("div");
        host.className = "mib-board-host";
        mesTextEl.appendChild(host);
    }

    return host;
}

// ---- message DOM cleanup -------------------------------------------
// The chat storage is never modified here; only what is displayed.

function CleanupRawXmlDom(messageTextEl) {
    if (!gHideRaw || !messageTextEl) return;

    messageTextEl.querySelectorAll("mom_infoblock, nsfw").forEach(node => {
        if (node.closest(".mib-board-host, .mib-board")) return;

        if (node.localName === "nsfw" && !node.hasAttribute("f") && !node.hasAttribute("p")) return;

        node.remove();
    });
}

function RemoveRawXmlFromText(messageTextEl) {
    if (!gHideRaw || !messageTextEl) return;

    // Complete blocks are removed by the Regex engine before formatting. What
    // is left over is XML that reached the page as text, for example inside a
    // code fence; most messages have none, hence the cheap test first.
    const text = messageTextEl.textContent || "";
    if (!text.includes("<mom_infoblock") && !text.includes("<nsfw")) return;

    const walker = document.createTreeWalker(
        messageTextEl,
        NodeFilter.SHOW_TEXT,
        {
            acceptNode(node) {
                if (!node.parentElement) return NodeFilter.FILTER_REJECT;
                if (node.parentElement.closest(".mib-board-host, .mib-board")) return NodeFilter.FILTER_REJECT;

                const content = node.textContent || "";

                return content.includes("<mom_infoblock") ||
                    content.includes("</mom_infoblock>") ||
                    content.includes("<nsfw")
                    ? NodeFilter.FILTER_ACCEPT
                    : NodeFilter.FILTER_SKIP;
            }
        }
    );

    const targets = [];
    let current = walker.nextNode();

    while (current) {
        targets.push(current);
        current = walker.nextNode();
    }

    for (const node of targets) {
        node.textContent = String(node.textContent || "")
            .replace(kBlockRegexAll, "")
            .replace(/<nsfw\b[\s\S]*?\/?>/gi, "")
            .replace(/\n{3,}/g, "\n\n");
    }
}

function CleanupEmptyMessageNodes(messageTextEl) {
    if (!messageTextEl) return;

    messageTextEl.querySelectorAll("p, pre").forEach(node => {
        if (node.closest(".mib-board-host, .mib-board")) return;

        const text = String(node.textContent || "")
            .replace(/\u00a0/g, " ")
            .trim();

        // A code fence that held only the block stays behind as <pre><code>.
        const hasMeaningfulElement = [...node.children].some(child => {
            if (child.tagName?.toLowerCase() === "br") return false;
            return !(node.localName === "pre" && child.tagName?.toLowerCase() === "code");
        });

        if (!text && !hasMeaningfulElement) {
            node.remove();
        }
    });

    messageTextEl.normalize();
}

function NormalizeInfoblockPayloadText(value) {
    return String(value ?? "")
        .toLowerCase()
        .replace(/\u00a0/g, " ")
        .replace(/\s+/g, " ")
        .trim();
}

function GetElementTextWithBreaks(element) {
    let text = "";
    const walk = node => {
        for (const child of node.childNodes) {
            if (child.nodeType === Node.TEXT_NODE) {
                text += child.textContent;
            } else if (child.nodeType === Node.ELEMENT_NODE) {
                text += child.tagName === "BR" ? "\n" : walk(child);
            }
        }
        return text;
    };
    return walk(element);
}

function LeakNormalize(value) {
    return String(value ?? "")
        .normalize("NFKC")
        .replace(/[\u200B-\u200D\uFEFF]/g, "")
        .replace(/[*_~`]/g, "")
        .replace(/\s+/g, " ")
        .trim()
        .toLowerCase();
}

// The text as written and the same with XML entities decoded.
function LeakVariants(value) {
    const source = String(value || "");
    return [LeakNormalize(source), LeakNormalize(DecodeXmlEntities(source))];
}

// Removes thoughts that the model also wrote into the visible narrative, even
// if the XML could not be parsed or the formatter split them into paragraphs.
function RemoveLeakedInfoblockParagraphs(messageTextEl, message) {
    if (!messageTextEl || !message || !gHideThoughtLeaks) return;

    const raw = String(message.mes || "");
    const xmlBlocks = raw.match(kBlockRegexAll) || [];
    if (!xmlBlocks.length) return;

    const excluded = ".mib-board-host, .mib-board, .iig-img-wrap, .iig-img-actions, .iig-loading-placeholder, .iig-error-placeholder, pre, code, button, a";
    const media = "img, video, audio, canvas, svg, picture, iframe, input, button, a, .iig-img-wrap, .iig-img-actions, .iig-loading-placeholder, .iig-error-placeholder";
    const paragraphs = [...messageTextEl.querySelectorAll("p")]
        .filter(paragraph => !paragraph.closest(excluded) && !paragraph.querySelector(media))
        // With raw XML shown, a paragraph may contain the block's own elements.
        .filter(paragraph => gHideRaw || ![...paragraph.children].some(child => child.tagName !== "BR"));
    if (!paragraphs.length) return;

    // A removed paragraph is always a piece of the block, so a plain string
    // test on the raw message settles the common case without building sources.
    const texts = paragraphs.map(paragraph => LeakNormalize(GetElementTextWithBreaks(paragraph)));
    const whole = LeakVariants(raw);
    if (!texts.some(text => text.length >= 12 && whole.some(source => source.includes(text)))) return;

    const thoughtSources = xmlBlocks.flatMap(xml => {
        const thk = xml.match(/<thk\b[^>]*>[\s\S]*?<\/thk\s*>/gi) || [];
        // Raw XML hiding also covers payload from malformed or non-standard
        // thought markup, but it must not override the raw-XML preference.
        return (gHideRaw ? [xml, ...thk] : thk).flatMap(LeakVariants);
    });
    if (!thoughtSources.length) return;

    const display = String(message.extra?.display_text || "");
    const external = display.startsWith(raw) ? display.slice(raw.length) : display.replace(kBlockRegexAll, "");
    const protectedSources = [...LeakVariants(raw.replace(kBlockRegexAll, "")), ...HtmlTextVariants(external)];

    paragraphs.forEach((paragraph, index) => {
        const text = texts[index];
        // A distinctive complete paragraph must occur in the hidden source
        // and must not occur in the visible narrative.
        if (text.length < 12 || !thoughtSources.some(source => source.includes(text))) return;
        if (protectedSources.some(source => source.includes(text))) return;
        paragraph.remove();
    });
}

function HtmlTextVariants(html) {
    if (!html) return [];
    const doc = new DOMParser().parseFromString(String(html), "text/html");
    return [LeakNormalize(html), LeakNormalize(doc.body?.textContent || "")];
}

// Removes block content that the model repeated at the end of the visible text.
function RemoveTrailingInfoblockPayload(messageTextEl, parsed, message = null) {
    if (!messageTextEl || !parsed) return;

    const hideThoughts = gHideThoughtLeaks;
    const hideChronicle = gHideChronicleLeaks && gChronicleEnabled;
    if (!hideThoughts && !hideChronicle) return;

    const payloadItems = [
        ...(hideThoughts ? parsed.rawThoughtPayload || [] : []),
        ...(hideThoughts ? parsed.thoughts || [] : []).map(thought => thought?.text),
        ...(hideThoughts ? parsed.thoughts || [] : [])
            .map(thought => thought?.name && thought?.text ? `${thought.name}: ${thought.text}` : ""),
        ...(hideChronicle ? parsed.chronicle?.events || [] : []),
        ...(hideChronicle ? parsed.chronicle?.threads || [] : [])
    ]
        .map(NormalizeInfoblockPayloadText)
        .filter(Boolean);

    if (!payloadItems.length) return;

    const payloadSet = new Set(payloadItems);
    const blockSelector = "p, li, blockquote, div";
    if (!messageTextEl.querySelector(blockSelector)) return;

    const main = String(message?.mes || "");
    const display = message?.extra?.display_text;
    const hasExternalDisplay = Boolean(main && typeof display === "string" &&
        display.startsWith(main + "\n") && display.slice(main.length).trim());

    // ExtBlocks appends visible content after the infoblock. A non-payload
    // paragraph in that suffix is not the end of the cleanup region.
    // Protect actual narrative and external text, even if they repeat a thought.
    const protectedText = [];
    if (hasExternalDisplay) {
        const narrative = main.replace(parsed.rawXml || "", "");
        for (const source of [narrative, display.slice(main.length)]) {
            protectedText.push(NormalizeInfoblockPayloadText(source));
            protectedText.push(NormalizeInfoblockPayloadText(DecodeXmlEntities(source)));
        }
    }
    const isPayloadText = value => payloadSet.has(value) &&
        (!hasExternalDisplay || !protectedText.some(text => text.includes(value)));
    const mediaSelector = "img, video, audio, canvas, svg, .iig-img-wrap, .iig-img-actions, .iig-loading-placeholder, .iig-error-placeholder";

    const candidates = [...messageTextEl.querySelectorAll(blockSelector)]
        .filter(element => {
            if (element === messageTextEl) return false;
            if (element.closest(".mib-board-host, .mib-board")) return false;
            if (element.querySelector(blockSelector)) return false;
            // With raw XML shown, the block's elements may sit inside the paragraph.
            return gHideRaw || ![...element.children].some(child => child.tagName !== "BR");
        });

    for (let index = candidates.length - 1; index >= 0; index--) {
        const element = candidates[index];

        if (!element.isConnected) continue;
        // Never remove media or its controls, including loading placeholders.
        if (element.closest(mediaSelector) || element.querySelector(mediaSelector)) continue;

        const rawText = GetElementTextWithBreaks(element);
        const lines = rawText
            .split(/\r?\n/)
            .map(NormalizeInfoblockPayloadText)
            .filter(Boolean);

        // An empty block, or a media container without text, does not end the cleanup region.
        if (!lines.length) continue;

        const wholeText = NormalizeInfoblockPayloadText(rawText);

        const isPayload =
            isPayloadText(wholeText) ||
            lines.every(isPayloadText);

        if (isPayload) {
            element.remove();
            continue;
        }

        // Several thoughts glued into one paragraph by line breaks: cut the
        // thought lines out of the text nodes and keep the rest.
        if (!hasExternalDisplay && lines.some(isPayloadText)) {
            const keptLines = rawText
                .split(/\r?\n/)
                .filter(line => {
                    const norm = NormalizeInfoblockPayloadText(line);
                    return !norm || !isPayloadText(norm);
                });

            if (!keptLines.join("").trim()) {
                element.remove();
            } else {
                element.textContent = keptLines.join("\n");
            }
            continue;
        }

        if (!hasExternalDisplay) break;
    }
}

// The whole cleanup of one message, in one pass.
function CleanMessageDom(mesTextEl, message, payload) {
    RemoveLeakedInfoblockParagraphs(mesTextEl, message);
    CleanupRawXmlDom(mesTextEl);
    RemoveRawXmlFromText(mesTextEl);
    CleanupRawXmlDom(mesTextEl);
    if (payload) RemoveTrailingInfoblockPayload(mesTextEl, payload, message);
    CleanupEmptyMessageNodes(mesTextEl);
}

// ---- state and boards ----------------------------------------------

// Reads the whole chat once: the rolling state after every message, and with
// it the snapshot that the board of that message shows.
function FoldChatState(withSnapshots = false) {
    const chat = GetContextSafe().chat;
    let state = Clone(kDefaultState);
    const series = new Map();
    const snapshots = new Map();

    if (!Array.isArray(chat)) return { state, series, snapshots };

    const keepPayload = withSnapshots && (gHideThoughtLeaks || gHideChronicleLeaks);

    for (let index = 0; index < chat.length; index++) {
        const message = chat[index];
        if (!message || message.is_user) continue;

        const parsed = ParseMomInfoblock(message.mes || "");

        if (!parsed || parsed.invalid) {
            if (parsed?.invalid) {
                snapshots.set(index, { invalid: true, rawXml: parsed.rawXml });
            } else if (withSnapshots && !gIsGenerating) {
                // Once the reply is finished, a block without an end tag stays broken.
                const found = FindInfoblock(message.mes || "");
                if (found && !found.complete) snapshots.set(index, { truncated: true, rawXml: found.rawXml });
            }
            continue;
        }

        state = ApplyParsedToState(parsed, state);

        if (!withSnapshots) continue;

        let cursor = null;
        if (gRelHistory) {
            RecordRelPoints(series, state.rels);
            cursor = new Map([...series].map(([key, points]) => [key, points.length]));
        }

        snapshots.set(index, {
            state: Clone(state),
            rawXml: parsed.rawXml,
            recovered: parsed.recovered,
            cursor,
            payload: keepPayload
                ? {
                    rawXml: parsed.rawXml,
                    rawThoughtPayload: parsed.rawThoughtPayload,
                    thoughts: parsed.thoughts,
                    chronicle: parsed.chronicle
                }
                : null
        });
    }

    return { state, series, snapshots };
}

let gFoldedChatId = "";
let gFoldedChatLength = -1;
let gFoldedLastMes = "";

function MarkStateFolded() {
    const chat = GetContextSafe().chat;
    gFoldedChatId = GetChatId();
    gFoldedChatLength = Array.isArray(chat) ? chat.length : -1;
    gFoldedLastMes = Array.isArray(chat) ? String(chat[chat.length - 1]?.mes || "") : "";
}

// True while no message was added or changed since the last fold.
function IsStateFresh() {
    const chat = GetContextSafe().chat;
    if (!Array.isArray(chat) || chat.length !== gFoldedChatLength || GetChatId() !== gFoldedChatId) return false;
    return String(chat[chat.length - 1]?.mes || "") === gFoldedLastMes;
}

function RebuildStateFromCurrentChat() {
    if (IsStateFresh()) return;
    const folded = FoldChatState(false);
    gState = folded.state;
    gRelSeries = folded.series;
    MarkStateFolded();
}

const gBoardHtml = new WeakMap();

function GetScopeFloor(snapshotIds) {
    const limit = { all: Infinity, last10: 10, last3: 3, last1: 1 }[gInlineScope] ?? Infinity;
    return snapshotIds.length > limit ? snapshotIds[snapshotIds.length - limit] : -Infinity;
}

function RenderBoardIntoMessage(mesTextEl, snapshot, mesId) {
    if (!mesTextEl || !snapshot) return;

    const host = GetOrCreateMessageHost(mesTextEl);
    host.dataset.rawXml = snapshot.rawXml || "";
    host.dataset.mesId = String(mesId);

    const html = snapshot.state
        ? RenderPanel(snapshot.state, HistoryUpTo(gRelSeries, snapshot.cursor), snapshot)
        : RenderBlockNotice(snapshot.truncated ? "truncated" : "invalid");

    // An unchanged board keeps its DOM: nodes, listeners and an open menu survive.
    if (gBoardHtml.get(host) === html) return;

    const active = document.activeElement;
    const insideBoard = Boolean(active && host.contains(active));
    // Never replace the board the user is typing in (the notepad, the XML editor,
    // a new line of the chronicle).
    if (insideBoard && /^(INPUT|TEXTAREA)$/.test(active.tagName)) return;
    // A select holds no text. The style menu stands inside its board, and the
    // board has to follow the choice made in it; the keyboard returns to the same select.
    const selectClass = insideBoard && active.tagName === "SELECT" ? active.classList[0] : "";

    host.innerHTML = html;
    WirePanel(host);
    gBoardHtml.set(host, html);
    ReopenStyleMenu(host, String(mesId));

    if (selectClass) host.querySelector(`select.${selectClass}`)?.focus({ preventScroll: true });
}

// One pass over the chat: state, every message and every board.
function ReprocessChat() {
    // A disabled extension leaves the chat exactly as SillyTavern rendered it:
    // no boards, no hidden XML, whatever event asks for a refresh.
    if (!gEnabled) {
        RemoveAllPanels();
        return;
    }

    const stContext = GetContextSafe();
    if (!Array.isArray(stContext.chat)) return;

    const { state, series, snapshots } = FoldChatState(true);
    gState = state;
    gRelSeries = series;
    gBoardParsed.clear();
    for (const [index, snapshot] of snapshots) gBoardParsed.set(index, snapshot);
    MarkStateFolded();

    const inScope = GetScopeFloor([...snapshots.keys()].filter(index => snapshots.get(index).state));
    const inline = ShouldRenderInline();

    RunQuietly(() => {
        document.querySelectorAll(".mes").forEach(node => {
            const mesTextEl = node.querySelector(".mes_text");
            if (!mesTextEl) return;

            const mesId = Number(node.getAttribute("mesid"));
            if (Number.isNaN(mesId)) return;

            const message = stContext.chat[mesId];
            if (!message) return;

            if (message.is_user) {
                // Impersonation can make the model write a block into the user's turn.
                if (gHideRaw && String(message.mes || "").includes("<mom_infoblock")) {
                    CleanupRawXmlDom(mesTextEl);
                    RemoveRawXmlFromText(mesTextEl);
                }
                return;
            }

            const snapshot = snapshots.get(mesId);
            CleanMessageDom(mesTextEl, message, snapshot?.payload || null);

            const host = mesTextEl.querySelector(".mib-board-host");
            if (!inline || !snapshot || (snapshot.state && mesId < inScope)) {
                host?.remove();
                return;
            }

            RenderBoardIntoMessage(mesTextEl, snapshot, mesId);
        });
    });

    UpdateStatusDisplay();
    RenderFloatingOrDock();
    PublishSceneToCompanions();
}

// Called when SillyTavern re-rendered or streamed into a single message.
// Boards and state change only if that message now carries a different block,
// so the chat is read again just in that case.
function ReprocessMessage(mesId) {
    if (!gEnabled) return;

    const message = GetContextSafe().chat?.[mesId];
    const mesTextEl = document.querySelector(`.mes[mesid="${mesId}"] .mes_text`);
    if (!message || !mesTextEl) return;

    const snapshot = gBoardParsed.get(mesId);
    const found = FindInfoblock(message.mes || "");
    const unchanged = Boolean(found?.complete && snapshot?.state && found.rawXml === snapshot.rawXml);
    // A block still being streamed: nothing to show until it is complete.
    const incomplete = !found?.complete && !snapshot?.state && !snapshot?.invalid;

    if (!unchanged && !incomplete) {
        ScheduleReprocessChat();
        return;
    }

    RunQuietly(() => {
        CleanMessageDom(mesTextEl, message, unchanged ? snapshot.payload : null);
        if (unchanged && ShouldRenderInline() && !mesTextEl.querySelector(".mib-board-host")) {
            RenderBoardIntoMessage(mesTextEl, snapshot, mesId);
        }
    });
}

function ResetChronicleEdits() {
    gManual = { events: [], threads: [] };
    SaveManualChronicle();
    SaveDismissedChronicleSet(new Set());
    ReprocessChat();
    InjectPrompt();
}

function Debounce(fn, delay = 250) {
    let timer = null;

    return (...args) => {
        clearTimeout(timer);
        timer = setTimeout(() => fn(...args), delay);
    };
}

const ScheduleReprocessChat = Debounce(ReprocessChat, 250);

// ---- floating window ------------------------------------------------

const kPanelScrollSelectors = [".mib-dock-body", ".mib-floating-body", ".mib-mobile-panel-body"];
// Last reading place of every tab: "host id:tab" -> scrollTop
const gPanelScroll = new Map();

// The panels are rebuilt on every state change; keep the reader's scroll place.
// The place is remembered per tab, so coming back from a shorter tab restores it too.
function CapturePanelScroll(host) {
    const saved = new Map();
    const tab = host.dataset.mibTab || gActiveTab;
    for (const selector of kPanelScrollSelectors) {
        const scroller = host.querySelector(selector);
        if (!scroller) continue;
        const key = `${host.id}:${tab}`;
        if (scroller.scrollTop) {
            saved.set(selector, scroller.scrollTop);
            gPanelScroll.set(key, scroller.scrollTop);
        } else {
            gPanelScroll.delete(key);
        }
    }
    return saved;
}

function RestorePanelScroll(host, saved) {
    for (const selector of kPanelScrollSelectors) {
        const scroller = host.querySelector(selector);
        if (!scroller) continue;
        scroller.scrollTop = saved.get(selector) ?? (gPanelScroll.get(`${host.id}:${gActiveTab}`) || 0);
    }
    host.dataset.mibTab = gActiveTab;
}

function IsFloatingCollapsed() {
    return ReadPanelFlag("FloatingCollapsed", false);
}

function SetFloatingCollapsed(value) {
    SavePanelFlag("FloatingCollapsed", value);
}

function RemoveFloating() {
    document.getElementById("mib_floating_host")?.remove();
}

function RenderFloating() {
    if (!gEnabled || !ShouldRenderFloating()) {
        RemoveFloating();
        return;
    }

    let host = document.getElementById("mib_floating_host");

    if (!host) {
        host = document.createElement("div");
        host.id = "mib_floating_host";
        document.body.appendChild(host);
        RestoreFloatingLayout(host);
    } else {
        FitFloatingToWindow(host);
    }

    const collapsed = IsFloatingCollapsed();

    host.className = [
        `mib-theme-${gTheme}`,
        `mib-bars-${gBarStyle}`,
        GetCornerClass(),
        collapsed ? "mib-floating-collapsed" : "mib-floating-open"
    ].join(" ");

    host.dataset.rawXml = gLastRawXml || "";

    if (collapsed) {
        host.innerHTML = `
            <button type="button" class="mib-floating-launcher" title="${EscapeHtml(T("floatingTitle"))}" aria-label="${EscapeHtml(T("openDock"))}">
                ${PanelIcon("open")}
                <span>${EscapeHtml(T("launcherLabel"))}</span>
            </button>
        `;

        host.querySelector(".mib-floating-launcher")?.addEventListener("click", () => {
            SetFloatingCollapsed(false);
            RenderFloating();
        });

        return;
    }

    const savedScroll = CapturePanelScroll(host);

    host.innerHTML = `
        <div class="mib-floating-shell">
            <div class="mib-floating-header">
                <div class="mib-floating-title">${RenderPanelHeading()}</div>

                <div class="mib-title-actions">
                    ${RenderPanelButtons()}
                    <button type="button" class="mib-floating-close" title="${EscapeHtml(T("collapse"))}" aria-label="${EscapeHtml(T("collapse"))}">${PanelIcon("fold")}</button>
                </div>
            </div>
            <div class="mib-floating-body">
                ${RenderPanel(gState, gRelSeries)}
            </div>
        </div>`;

    WirePanel(host);
    RestorePanelScroll(host, savedScroll);
    ReopenStyleMenu(host, "mib_floating_host");

    host.querySelector(".mib-floating-close")?.addEventListener("click", () => {
        SaveFloatingLayout(host);
        SetFloatingCollapsed(true);
        RenderFloating();
    });

    MakeFloatingDraggable(host);
}

// SillyTavern transforms <html> to keep Chrome from flickering, so a fixed
// element is placed relative to the page, not to the window. Page and window
// coordinates differ by the scroll offset.
function FloatingOrigin() {
    return { x: window.scrollX || 0, y: window.scrollY || 0 };
}

function RestoreFloatingLayout(host) {
    const data = StoreGet("FloatingLayout", null);
    if (!data || typeof data !== "object") return;

    const origin = FloatingOrigin();

    try {
        host.style.left = `${Clamp(data.left, origin.x, Math.max(origin.x, origin.x + window.innerWidth - 160))}px`;
        host.style.top = `${Clamp(data.top, origin.y, Math.max(origin.y, origin.y + window.innerHeight - 120))}px`;
        host.style.width = `${Clamp(data.width, 280, window.innerWidth - 20)}px`;
        host.style.height = `${Clamp(data.height, 220, window.innerHeight - 20)}px`;
        host.style.right = "auto";
        host.style.bottom = "auto";
    } catch { /* ignore */ }
}

function SaveFloatingLayout(host) {
    if (!host) return;

    const rect = host.getBoundingClientRect();
    const origin = FloatingOrigin();

    StoreSet("FloatingLayout", {
        left: Math.round(rect.left) + origin.x,
        top: Math.round(rect.top) + origin.y,
        width: Math.round(rect.width),
        height: Math.round(rect.height)
    });
    QueueSaveSettings();
}

// The window may have become narrower than the place the panel was saved for:
// a phone turned around or a narrower browser window.
function FitFloatingToWindow(host) {
    const width = parseFloat(host.style.width);
    const height = parseFloat(host.style.height);

    if (Number.isFinite(width) && width > window.innerWidth - 20) {
        host.style.width = `${Math.max(280, window.innerWidth - 20)}px`;
    }
    if (Number.isFinite(height) && height > window.innerHeight - 20) {
        host.style.height = `${Math.max(220, window.innerHeight - 20)}px`;
    }
    KeepFloatingInView();
}

// The page of a themed SillyTavern can scroll by a few pixels, which carries
// the fixed panel along. The panel is led back into the visible part.
function KeepFloatingInView() {
    const host = document.getElementById("mib_floating_host");
    if (!host || host.classList.contains("mib-floating-collapsed")) return;

    const rect = host.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const origin = FloatingOrigin();
    const left = Clamp(rect.left, 8, Math.max(8, window.innerWidth - rect.width - 8));
    const top = Clamp(rect.top, 8, Math.max(8, window.innerHeight - rect.height - 8));

    if (Math.abs(left - rect.left) < 1 && Math.abs(top - rect.top) < 1) return;

    host.style.left = `${Math.round(left + origin.x)}px`;
    host.style.top = `${Math.round(top + origin.y)}px`;
    host.style.right = "auto";
    host.style.bottom = "auto";
}

function MakeFloatingDraggable(host) {
    if (!host) return;

    if (host._mibDragCleanup) {
        host._mibDragCleanup();
        host._mibDragCleanup = null;
    }

    const header = host.querySelector(".mib-floating-header");
    if (!header) return;

    let dragging = false;
    let startX = 0;
    let startY = 0;
    let startLeft = 0;
    let startTop = 0;
    let activePointerId = null;

    const onPointerDown = (event) => {
        if (event.target.closest("button")) return;
        if (event.button !== undefined && event.button !== 0) return;

        const rect = host.getBoundingClientRect();

        dragging = true;
        activePointerId = event.pointerId;
        startX = event.clientX;
        startY = event.clientY;
        startLeft = rect.left;
        startTop = rect.top;

        host.style.left = `${rect.left}px`;
        host.style.top = `${rect.top}px`;
        host.style.right = "auto";
        host.style.bottom = "auto";

        document.body.classList.add("mib-floating-dragging");

        try {
            header.setPointerCapture?.(event.pointerId);
        } catch {}

        window.addEventListener("pointermove", onPointerMove);
        window.addEventListener("pointerup", onPointerUp);
        window.addEventListener("pointercancel", onPointerUp);

        event.preventDefault();
    };

    const onPointerMove = (event) => {
        if (!dragging) return;
        if (activePointerId !== null && event.pointerId !== activePointerId) return;

        const rect = host.getBoundingClientRect();

        const left = Clamp(
            startLeft + event.clientX - startX,
            0,
            Math.max(0, window.innerWidth - rect.width)
        );

        const top = Clamp(
            startTop + event.clientY - startY,
            0,
            Math.max(0, window.innerHeight - 80)
        );

        host.style.left = `${left}px`;
        host.style.top = `${top}px`;
        host.style.right = "auto";
        host.style.bottom = "auto";
    };

    const onPointerUp = (event) => {
        if (!dragging) return;

        dragging = false;
        activePointerId = null;

        document.body.classList.remove("mib-floating-dragging");

        try {
            header.releasePointerCapture?.(event.pointerId);
        } catch {}

        window.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("pointerup", onPointerUp);
        window.removeEventListener("pointercancel", onPointerUp);

        SaveFloatingLayout(host);
    };

    header.addEventListener("pointerdown", onPointerDown);

    host._mibDragCleanup = () => {
        header.removeEventListener("pointerdown", onPointerDown);
        window.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("pointerup", onPointerUp);
        window.removeEventListener("pointercancel", onPointerUp);
        document.body.classList.remove("mib-floating-dragging");
    };
}

// ---- dock and mobile panel -----------------------------------------

function IsMobileView() {
    return window.innerWidth <= kMobileBreakpoint;
}

function RemoveMobileDockPanel() {
    document.getElementById("mib_mobile_panel_host")?.remove();
    document.getElementById("mib_mobile_backdrop")?.remove();
}

function IsMobilePanelOpen() {
    return ReadPanelFlag("MobilePanelOpen", false);
}

function SetMobilePanelOpen(value) {
    SavePanelFlag("MobilePanelOpen", value);
}

// The panel slides over the chat; a tap on the dimmed chat closes it.
function EnsureMobileBackdrop(open) {
    let backdrop = document.getElementById("mib_mobile_backdrop");
    if (!open) {
        backdrop?.remove();
        return;
    }
    if (backdrop) return;
    backdrop = document.createElement("div");
    backdrop.id = "mib_mobile_backdrop";
    backdrop.addEventListener("click", () => {
        SetMobilePanelOpen(false);
        RenderMobileDockPanel();
    });
    document.body.appendChild(backdrop);
}

function RenderMobileDockPanel() {
    if (!gEnabled || !ShouldRenderDock() || !IsMobileView()) {
        RemoveMobileDockPanel();
        return;
    }

    let host = document.getElementById("mib_mobile_panel_host");

    if (!host) {
        host = document.createElement("div");
        host.id = "mib_mobile_panel_host";
        document.body.appendChild(host);
    }

    const open = IsMobilePanelOpen();
    EnsureMobileBackdrop(open);

    host.dataset.rawXml = gLastRawXml || "";
    host.className = [
        `mib-theme-${gTheme}`,
        `mib-bars-${gBarStyle}`,
        GetCornerClass(),
        `mib-mobile-panel-${gDockSide === "left" ? "left" : "right"}`,
        open ? "mib-mobile-panel-open" : "mib-mobile-panel-collapsed"
    ].join(" ");

    const savedScroll = CapturePanelScroll(host);

    host.innerHTML = `
        <button type="button" class="mib-mobile-panel-toggle" aria-expanded="${open}" aria-label="${EscapeHtml(open ? T("closeDock") : T("openDock"))}">
            <span class="mib-mobile-panel-grip" aria-hidden="true"></span>
            <span class="mib-mobile-panel-label">${EscapeHtml(open ? T("closeDock") : T("openDock"))}</span>
        </button>

        <div class="mib-mobile-panel-shell">
            <div class="mib-mobile-panel-body">
                ${open ? RenderMobilePanelContent(gState) : ""}
            </div>
        </div>
    `;

    host.querySelector(".mib-mobile-panel-toggle")?.addEventListener("click", () => {
        SetMobilePanelOpen(!open);
        RenderMobileDockPanel();
    });

    if (open) {
        WirePanel(host);
        RestorePanelScroll(host, savedScroll);
        ReopenStyleMenu(host, "mib_mobile_panel_host");
    }
}

function RemoveDock() {
    document.getElementById("mib_dock_host")?.remove();
}

function IsDockCollapsed() {
    return ReadPanelFlag("DockCollapsed", false);
}

function SetDockCollapsed(value) {
    SavePanelFlag("DockCollapsed", value);
}

// The open dock takes its own strip beside the chat instead of covering it.
function UpdateDockPush() {
    const sheld = document.getElementById("sheld");
    if (!sheld) return;
    const push = gEnabled && ShouldRenderDock() && gDockPush && !IsMobileView() && !IsDockCollapsed();

    sheld.classList.toggle("mib-dock-push-right", push && gDockSide === "right");
    sheld.classList.toggle("mib-dock-push-left", push && gDockSide === "left");
}

function RenderDock() {
    if (IsMobileView()) {
        RemoveDock();
        RenderMobileDockPanel();
        UpdateDockPush();
        return;
    }
    if (!gEnabled || !ShouldRenderDock()) {
        RemoveDock();
        RemoveMobileDockPanel();
        UpdateDockPush();
        return;
    }

    let host = document.getElementById("mib_dock_host");

    if (!host) {
        host = document.createElement("div");
        host.id = "mib_dock_host";
        document.body.appendChild(host);
    }

    const collapsed = IsDockCollapsed();

    host.dataset.rawXml = gLastRawXml || "";

    host.className = [
        `mib-theme-${gTheme}`,
        `mib-bars-${gBarStyle}`,
        GetCornerClass(),
        `mib-dock-${gDockSide}`,
        collapsed ? "mib-dock-collapsed" : "mib-dock-open"
    ].join(" ");

    const savedScroll = CapturePanelScroll(host);

    host.innerHTML = `
        <button type="button" class="mib-dock-handle" aria-expanded="${!collapsed}">
            ${EscapeHtml(collapsed ? T("openDock") : T("closeDock"))}
        </button>
        <div class="mib-dock-panel">
            <div class="mib-dock-header">
                <div class="mib-dock-title">${RenderPanelHeading()}</div>

                <div class="mib-title-actions">
                    ${RenderPanelButtons()}
                </div>
            </div>
            <div class="mib-dock-body">
                ${RenderPanel(gState, gRelSeries)}
            </div>
        </div>`;

    host.querySelector(".mib-dock-handle")?.addEventListener("click", () => {
        SetDockCollapsed(!IsDockCollapsed());
        RenderDock();
    });

    WirePanel(host);
    RestorePanelScroll(host, savedScroll);
    ReopenStyleMenu(host, "mib_dock_host");
    UpdateDockPush();
}

function RenderFloatingOrDock() {
    if (ShouldRenderFloating()) {
        RenderFloating();
    } else {
        RemoveFloating();
    }

    if (ShouldRenderDock()) {
        RenderDock();
    } else {
        RemoveDock();
        RemoveMobileDockPanel();
        UpdateDockPush();
    }
}

// The boards change their height (another view, tab, theme or bar style). The
// chat keeps its place relative to the message being read, not to the page.
function WithReadingPlace(change) {
    const chat = document.getElementById("chat");
    if (!chat) return change();

    const top = () => chat.getBoundingClientRect().top;
    // The message that shows at the top of the chat window.
    const edge = top();
    const message = [...chat.querySelectorAll(".mes")].find(mes => mes.getBoundingClientRect().bottom > edge + 1);
    if (!message) return change();

    // The top of the window shows the text of the message or a part of its board.
    // A board keeps its lower edge, so a board that became shorter stays in view.
    const board = message.querySelector(".mib-board-host");
    const byBoard = Boolean(board) && board.getBoundingClientRect().top <= edge;
    const place = () => {
        const rect = (byBoard ? board : message).getBoundingClientRect();
        return (byBoard ? rect.bottom : rect.top) - top();
    };

    const before = place();
    change();

    if (!(byBoard ? board : message).isConnected) return;
    chat.scrollTop += place() - before;
}

// Boards show the snapshot of their own message, not the latest state.
function RerenderAllPanels() {
    WithReadingPlace(() => {
        document.querySelectorAll(".mib-board-host").forEach(host => {
            const mesId = Number(host.dataset.mesId);
            const snapshot = gBoardParsed.get(mesId);
            if (!snapshot) return;

            RenderBoardIntoMessage(host.closest(".mes_text"), snapshot, mesId);
        });

        RenderFloatingOrDock();
    });
}

function BuildExportPackage() {
    return {
        schema: "Mom-Infoblock.Export",
        version: kVersion,
        exportedAt: new Date().toISOString(),
        chatId: GetChatId(),
        settings: {
            lang: gLang,
            // The shared style; a style bound to a character is not part of the package.
            theme: gGlobalTheme,
            barStyle: gGlobalBarStyle,
            cornerStyle: gGlobalCornerStyle,
            displayMode: gDisplayMode,
            dockSide: gDockSide,
            dockPush: gDockPush,
            inlineScope: gInlineScope,
            contextKeep: gContextKeep,
            contentLang: gContentLang,
            hideRaw: gHideRaw,
            hideThoughtLeaks: gHideThoughtLeaks,
            hideChronicleLeaks: gHideChronicleLeaks,
            showNsfw: gShowNsfw,
            chronicleEnabled: gChronicleEnabled,
            chronicleLimit: gChronicleLimit,
            activeTab: gActiveTab,
            relationFilter: gRelationFilter,
            relHistory: gRelHistory,
            customCss: gCustomCss,
            fontSize: gFontSize,
            thoughtsEnabled: gThoughtsEnabled,
            injectNotes: gInjectNotes
        },
        // The state itself is derived from the chat; it is exported for reference.
        state: gState,
        notes: gNotes,
        manualChronicle: {
            events: [...gManual.events],
            threads: [...gManual.threads]
        },
        dismissedChronicle: [...GetDismissedChronicleSet()],
        ui: {
            floatingLayout: StoreGet("FloatingLayout", null),
            dockCollapsed: IsDockCollapsed()
        }
    };
}

function ExportData() {
    try {
        const data = JSON.stringify(BuildExportPackage(), null, 2);
        const blob = new Blob([data], { type: "application/json" });
        const url = URL.createObjectURL(blob);

        const a = document.createElement("a");
        a.href = url;
        a.download = `mom-infoblock-${GetChatId()}-${Date.now()}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();

        URL.revokeObjectURL(url);
        ShowToast("success", T("exportDone"));
    } catch (error) {
        console.error("[MIB] Export failed:", error);
        ShowToast("error", "Export failed");
    }
}

// Returns false when the file is neither an export nor a state with manual entries.
function ApplyImportedPackage(data) {
    if (!data || typeof data !== "object") return false;

    const isPackage = data.schema === "Mom-Infoblock.Export";
    const legacyManual = isPackage ? null : data.state?.chronicle;
    if (!isPackage && !Array.isArray(legacyManual?.manualEvents) && !Array.isArray(legacyManual?.manualThreads)) {
        return false;
    }

    const strings = value => (Array.isArray(value) ? value : [])
        .filter(item => typeof item === "string" && item)
        .map(item => LimitText(item, 160));
    // A list the file does not hold, or holds in a wrong form, leaves what the
    // chat has. An empty list is an explicit one and empties the chat. A list
    // without a single entry that can be read is treated as a broken one.
    const listFromFile = (value, current) => {
        if (!Array.isArray(value)) return current;
        const entries = strings(value);
        return entries.length === 0 && value.length > 0 ? current : entries;
    };

    if (isPackage) {
        const s = data.settings || {};
        const choice = (value, allowed, fallback) => allowed.includes(value) ? value : fallback;

        if (data.settings) {
            gLang = choice(s.lang, ["ru", "en"], gLang);
            // The package holds the shared style; a style bound to this character stays on top of it.
            if (kThemeOptions.some(([value]) => value === s.theme)) gGlobalTheme = s.theme;
            if (kBarStyleOptions.some(([value]) => value === s.barStyle)) gGlobalBarStyle = s.barStyle;
            gGlobalCornerStyle = choice(s.cornerStyle, ["auto", "round", "sharp"], gGlobalCornerStyle);
            // Stored first: LoadGlobalStyle() reads the style back from the store.
            StoreSet("Theme", gGlobalTheme);
            StoreSet("BarStyle", gGlobalBarStyle);
            StoreSet("CornerStyle", gGlobalCornerStyle);
            LoadGlobalStyle();
            gDisplayMode = choice(s.displayMode, ["inline", "floating", "dock", "inline_dock"], gDisplayMode);
            gDockSide = choice(s.dockSide, ["left", "right"], gDockSide);
            gInlineScope = choice(s.inlineScope, kScopeOptions, gInlineScope);
            gContextKeep = kContextKeepOptions.includes(Number(s.contextKeep)) ? Number(s.contextKeep) : gContextKeep;
            gContentLang = choice(s.contentLang, kContentLangOptions, gContentLang);
            gRelationFilter = choice(s.relationFilter, ["top3", "top1", "changed", "all"], gRelationFilter);
            gFontSize = choice(s.fontSize, ["small", "normal", "large", "xlarge"], gFontSize);
            gChronicleLimit = parseInt(s.chronicleLimit, 10) || gChronicleLimit;
            gCustomCss = typeof s.customCss === "string" ? s.customCss : gCustomCss;

            const flag = (value, fallback) => typeof value === "boolean" ? value : fallback;
            gDockPush = flag(s.dockPush, gDockPush);
            gHideRaw = flag(s.hideRaw, gHideRaw);
            gHideThoughtLeaks = flag(s.hideThoughtLeaks, gHideThoughtLeaks);
            gHideChronicleLeaks = flag(s.hideChronicleLeaks, gHideChronicleLeaks);
            gShowNsfw = flag(s.showNsfw, gShowNsfw);
            gChronicleEnabled = flag(s.chronicleEnabled, gChronicleEnabled);
            gRelHistory = flag(s.relHistory, gRelHistory);
            gThoughtsEnabled = flag(s.thoughtsEnabled, gThoughtsEnabled);
            gInjectNotes = flag(s.injectNotes, gInjectNotes);
        }

        if (typeof data.notes === "string") gNotes = data.notes;
        if (typeof data.ui?.floatingLayout === "object" && data.ui.floatingLayout) {
            StoreSet("FloatingLayout", data.ui.floatingLayout);
        }
        if (typeof data.ui?.dockCollapsed === "boolean") SetDockCollapsed(data.ui.dockCollapsed);

        const hidden = [...GetDismissedChronicleSet()];
        const dismissed = listFromFile(data.dismissedChronicle, hidden);
        if (dismissed !== hidden) SaveDismissedChronicleSet(new Set(dismissed));
    }

    gManual = {
        events: listFromFile(isPackage ? data.manualChronicle?.events : legacyManual.manualEvents, gManual.events),
        threads: listFromFile(isPackage ? data.manualChronicle?.threads : legacyManual.manualThreads, gManual.threads)
    };

    SaveManualChronicle();
    SaveNotes();
    SaveSettings();
    ApplyFontSize();
    ApplyCustomCss();
    return true;
}

async function ImportDataFromFile(file) {
    if (!file) return;

    try {
        const data = JSON.parse(await file.text());

        if (!ApplyImportedPackage(data)) {
            ShowToast("error", T("importInvalid"));
            return;
        }

        SyncSettingsControls();
        UpdateSettingsText();
        UpdateStatusDisplay();
        ReprocessChat();
        InjectPrompt();
        ShowToast("success", T("importDone"));
    } catch (error) {
        console.error("[MIB] Import failed:", error);
        ShowToast("error", T("importFail"));
    }
}

// ---- settings page --------------------------------------------------

// Every caption carries its text key, so one loop localises the whole page.
function UpdateSettingsText() {
    document.querySelectorAll("[data-mib-text]").forEach(element => {
        element.textContent = T(element.dataset.mibText);
    });
    document.querySelectorAll("[data-mib-opt]").forEach(element => {
        element.textContent = T(element.dataset.mibOpt);
    });
    document.querySelectorAll("[data-mib-title]").forEach(element => {
        element.title = T(element.dataset.mibTitle);
    });
    $("#mib_custom_css_input").attr("placeholder", T("customCssPlaceholder"));
}

function SyncSettingsControls() {
    $("#mib_enabled").prop("checked", gEnabled);
    $("#mib_lang").val(gLang);
    $("#mib_display_mode").val(gDisplayMode);
    $("#mib_dock_side").val(gDockSide);
    $("#mib_dock_push").prop("checked", gDockPush);
    $("#mib_inline_scope").val(gInlineScope);
    $("#mib_context_keep").val(String(gContextKeep));
    $("#mib_content_lang").val(gContentLang);
    $("#mib_hide_raw").prop("checked", gHideRaw);
    $("#mib_hide_thought_leaks").prop("checked", gHideThoughtLeaks);
    $("#mib_hide_chronicle_leaks").prop("checked", gHideChronicleLeaks);
    $("#mib_show_nsfw").prop("checked", gShowNsfw);
    $("#mib_chronicle_enabled").prop("checked", gChronicleEnabled);
    $("#mib_chronicle_limit").val(String(gChronicleLimit));
    $("#mib_relation_filter").val(gRelationFilter);
    $("#mib_rel_history").prop("checked", gRelHistory);
    $("#mib_custom_css_input").val(gCustomCss);
    $("#mib_font_size").val(gFontSize);
    $("#mib_thoughts_enabled").prop("checked", gThoughtsEnabled);
    $("#mib_inject_notes").prop("checked", gInjectNotes);

    SyncSettingsVisibility();
}

// Rows that only make sense for a panel type are hidden with that type.
function SyncSettingsVisibility() {
    const dock = gDisplayMode === "dock" || gDisplayMode === "inline_dock";
    const inline = gDisplayMode === "inline" || gDisplayMode === "inline_dock";
    document.querySelectorAll('[data-mib-requires="dock"]').forEach(row => { row.hidden = !dock; });
    document.querySelectorAll('[data-mib-requires="inline"]').forEach(row => { row.hidden = !inline; });
}

function UpdateStatusDisplay() {
    const $status = $("#mib_status");
    const $summary = $("#mib_state_summary");

    if (gEnabled) {
        $status.html(`<span class="mib-status-on">${EscapeHtml(T("active"))}</span>`);
        $summary.html(
            `${EscapeHtml(gState.scene.time)} | ${EscapeHtml(gState.scene.date)}<br>` +
            `${EscapeHtml(gState.scene.weather)}<br>` +
            `📍 ${EscapeHtml(gState.scene.loc)}<br>` +
            `${EscapeHtml(T("chars"))}: ${gState.chars.map(c => EscapeHtml(c.name)).join(", ") || "—"}`
        );
    } else {
        $status.html(`<span class="mib-status-off">${EscapeHtml(T("inactive"))}</span>`);
        $summary.text(T("disabledPrompt"));
    }
}

function RemoveAllPanels() {
    document.querySelectorAll(".mib-board-host").forEach(el => el.remove());
    RemoveFloating();
    RemoveDock();
    RemoveMobileDockPanel();
    UpdateDockPush();
}

function WireSettings() {
    const checked = function () { return $(this).is(":checked"); };
    const value = function () { return String($(this).val() ?? ""); };
    const bind = (id, handler) => {
        const $control = $(id);
        if (!$control.length) return;
        $control.on("change", function () {
            handler.call(this);
            UpdateStatusDisplay();
        });
    };

    bind("#mib_enabled", function () {
        gEnabled = checked.call(this);
        SaveSettings();
        InjectPrompt();

        if (gEnabled) {
            gReloadAfterGeneration = false;
            ReprocessChat();
        } else {
            const cleanedMessages = gHideRaw || gHideThoughtLeaks || gHideChronicleLeaks;
            RemoveAllPanels();
            // Messages shown without their XML get it back only when
            // SillyTavern renders them again. Never while a reply is being
            // written: the reload would run under the generation.
            if (cleanedMessages) {
                // SillyTavern also marks a running generation on the page itself.
                const generating = gIsGenerating || Boolean(document.body.dataset?.generating);
                if (generating) gReloadAfterGeneration = true;
                else GetContextSafe().reloadCurrentChat?.();
            }
        }
    });

    bind("#mib_lang", function () {
        gLang = value.call(this) || "ru";
        SaveSettings();
        UpdateSettingsText();
        RerenderAllPanels();
    });

    bind("#mib_display_mode", function () {
        gDisplayMode = value.call(this) || "inline";
        SaveSettings();
        SyncSettingsVisibility();
        ReprocessChat();
    });

    bind("#mib_dock_side", function () {
        gDockSide = value.call(this) || "right";
        SaveSettings();
        RenderDock();
    });

    bind("#mib_dock_push", function () {
        gDockPush = checked.call(this);
        SaveSettings();
        UpdateDockPush();
    });

    bind("#mib_inline_scope", function () {
        gInlineScope = value.call(this) || "all";
        SaveSettings();
        ReprocessChat();
    });

    bind("#mib_hide_raw", function () {
        gHideRaw = checked.call(this);
        SaveSettings();
        // Switching hiding off must bring the XML back into already rendered
        // messages; only SillyTavern can format them again.
        if (gHideRaw) ReprocessChat();
        else GetContextSafe().reloadCurrentChat?.();
    });

    bind("#mib_hide_thought_leaks", function () {
        gHideThoughtLeaks = checked.call(this);
        SaveSettings();
        if (gHideThoughtLeaks) ReprocessChat();
        else GetContextSafe().reloadCurrentChat?.();
    });

    bind("#mib_hide_chronicle_leaks", function () {
        gHideChronicleLeaks = checked.call(this);
        SaveSettings();
        if (gHideChronicleLeaks) ReprocessChat();
        else GetContextSafe().reloadCurrentChat?.();
    });

    bind("#mib_context_keep", function () {
        gContextKeep = Number(value.call(this)) || 0;
        SaveSettings();
    });

    bind("#mib_content_lang", function () {
        gContentLang = value.call(this) || "auto";
        SaveSettings();
        InjectPrompt();
    });

    bind("#mib_inject_notes", function () {
        gInjectNotes = checked.call(this);
        SaveSettings();
        InjectPrompt();
        RerenderAllPanels();
    });

    bind("#mib_show_nsfw", function () {
        gShowNsfw = checked.call(this);
        SaveSettings();
        RerenderAllPanels();
    });

    bind("#mib_chronicle_enabled", function () {
        gChronicleEnabled = checked.call(this);
        SaveSettings();
        InjectPrompt();
        ReprocessChat();
    });

    bind("#mib_chronicle_limit", function () {
        gChronicleLimit = parseInt(value.call(this), 10) || 10;
        SaveSettings();
        ReprocessChat();
    });

    bind("#mib_rel_history", function () {
        gRelHistory = checked.call(this);
        SaveSettings();
        ReprocessChat();
    });

    bind("#mib_font_size", function () {
        gFontSize = value.call(this) || "normal";
        SaveSettings();
        ApplyFontSize();
    });

    bind("#mib_thoughts_enabled", function () {
        gThoughtsEnabled = checked.call(this);
        SaveSettings();
        InjectPrompt();
        ReprocessChat();
    });

    bind("#mib_relation_filter", function () {
        gRelationFilter = value.call(this) || "top3";
        SaveSettings();
        RerenderAllPanels();
    });

    $("#mib_reset_state").on("click", async function () {
        if (!(await ConfirmAsync(T("resetConfirm")))) return;

        ResetChronicleEdits();
        ShowToast("success", T("resetDone"));
    });

    $("#mib_reprocess_chat").on("click", function () {
        ReprocessChat();
        InjectPrompt();
    });

    $("#mib_toggle_custom_css").on("click", function () {
        $("#mib_custom_css_block").toggle();
    });

    $("#mib_save_custom_css").on("click", function () {
        gCustomCss = $("#mib_custom_css_input").val() || "";
        SaveSettings();
        ApplyCustomCss();
    });

    $("#mib_clear_custom_css").on("click", function () {
        gCustomCss = "";
        $("#mib_custom_css_input").val("");
        SaveSettings();
        ApplyCustomCss();
    });

    $("#mib_export_data").on("click", function () {
        ExportData();
    });

    $("#mib_import_data").on("click", function () {
        $("#mib_import_file").trigger("click");
    });

    $("#mib_import_file").on("change", function (event) {
        const file = event.target.files?.[0];
        if (file) {
            ImportDataFromFile(file);
        }
        event.target.value = "";
    });

    $(".mib-css-preset").on("click", function () {
        InsertCustomCssPreset($(this).data("mibCssPreset"));
    });
}

// ---- theme catalog --------------------------------------------------
// The theme row of the style menu. Every theme is shown as a small sample of
// the board, drawn in the theme's own colours, fonts and decoration. The
// catalogue has a search by name, favourites and recently used themes.

const kRecentThemesMax = 6;
let gThemeCatalogFilter = "all";
let gThemeCatalogQuery = "";
let gThemeCatalogOpen = true;
let gThemeCatalogScroll = 0;

function LoadThemeList(key) {
    const list = StoreGet(key, []);
    return Array.isArray(list) ? list.filter(id => kThemeOptions.some(([value]) => value === id)) : [];
}

function SaveThemeList(key, list) {
    StoreSet(key, [...new Set(list)]);
    QueueSaveSettings();
}

function RememberRecentTheme(theme) {
    SaveThemeList("RecentThemes", [theme, ...LoadThemeList("RecentThemes").filter(item => item !== theme)].slice(0, kRecentThemesMax));
}

function ThemeLabel(theme) {
    return kThemeOptions.find(([value]) => value === theme)?.[1] || theme;
}

function ThemeCornerClass(theme) {
    if (gCornerStyle === "sharp") return "mib-corners-sharp";
    if (gCornerStyle === "round") return "mib-corners-round";
    return kSharpCornerThemes.has(theme) ? "mib-corners-sharp" : "mib-corners-auto";
}

// A small board. It carries the classes of a real one, so the theme and the
// bar style draw it the same way they draw the panel.
function RenderThemeThumb(theme) {
    const title = GetThemeTitleData(theme);

    return `
        <div class="mib-thumb mib-board mib-theme-${EscapeHtml(theme)} mib-bars-${EscapeHtml(gBarStyle)} ${ThemeCornerClass(theme)}" aria-hidden="true">
            <div class="mib-thumb-head">
                <span class="mib-title mib-thumb-title">${EscapeHtml(title?.main || ThemeLabel(theme))}</span>
                <span class="mib-thumb-tabs"><i></i><i></i><i></i></span>
            </div>
            <div class="mib-thumb-body">
                <div class="mib-thumb-scene">${GetThemeLocationIcon(theme)}<span>${EscapeHtml(T("thumbPlace"))}</span></div>
                <div class="mib-thumb-char">${GetThemeCharsIcon(theme)}<b>${EscapeHtml(T("thumbName"))}</b><i></i></div>
                <div class="mib-bar mib-thumb-bar"><div class="mib-bar-fill mib-bar-affection-pos" style="width:78%"></div></div>
                <div class="mib-bar mib-thumb-bar"><div class="mib-bar-fill mib-bar-trust-pos" style="width:46%"></div></div>
            </div>
        </div>`;
}

function RenderThemeCard([value, label]) {
    const active = value === gTheme;
    const favorites = LoadThemeList("FavoriteThemes");
    const favorite = favorites.includes(value);

    return `
        <div class="mib-theme-card ${active ? "mib-theme-card-active" : ""}" data-mib-card="${EscapeHtml(value)}">
            <button type="button" class="mib-theme-card-pick" data-mib-theme="${EscapeHtml(value)}" aria-pressed="${active}" title="${EscapeHtml(label)}">
                <span class="mib-theme-card-thumb">${RenderThemeThumb(value)}</span>
                <span class="mib-theme-card-name">${active ? '<i class="mib-theme-card-mark" aria-hidden="true">✓</i>' : ""}${EscapeHtml(label)}</span>
            </button>
            <button type="button" class="mib-theme-card-fav ${favorite ? "mib-theme-card-fav-on" : ""}" data-mib-fav="${EscapeHtml(value)}" aria-pressed="${favorite}" aria-label="${EscapeHtml(T(favorite ? "themeFavoriteRemove" : "themeFavoriteAdd"))}: ${EscapeHtml(label)}" title="${EscapeHtml(T(favorite ? "themeFavoriteRemove" : "themeFavoriteAdd"))}">
                <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>
            </button>
        </div>`;
}

function RenderThemeCatalog() {
    const query = gThemeCatalogQuery.trim().toLowerCase();
    const favorites = LoadThemeList("FavoriteThemes");
    const recent = LoadThemeList("RecentThemes");

    // Favourites come first, then the recently used themes, then the rest.
    const rank = value => (favorites.includes(value) ? 0 : recent.includes(value) ? 1 : 2);
    const themes = kThemeOptions.filter(([value, label]) => {
        if (gThemeCatalogFilter === "fav" && !favorites.includes(value)) return false;
        if (gThemeCatalogFilter === "recent" && !recent.includes(value)) return false;
        if (!query) return true;

        const preview = GetThemePreview(value);
        return `${value} ${label} ${preview?.label?.ru || ""} ${preview?.label?.en || ""}`.toLowerCase().includes(query);
    }).sort((first, second) => rank(first[0]) - rank(second[0]));

    const filters = [["all", "themeAll"], ["fav", "themeFavorites"], ["recent", "themeRecent"]];

    return `
        <div class="mib-theme-catalog ${gThemeCatalogOpen ? "" : "mib-theme-catalog-closed"}" data-mib-theme-catalog>
            <div class="mib-theme-catalog-tools">
                <input type="search" class="mib-theme-search" placeholder="${EscapeHtml(T("themeSearch"))}" value="${EscapeHtml(gThemeCatalogQuery)}" aria-label="${EscapeHtml(T("themeSearch"))}" />
                <div class="mib-theme-filter" role="group" aria-label="${EscapeHtml(T("themeCatalog"))}">
                    ${filters.map(([value, key]) => `
                        <button type="button" class="mib-theme-filter-btn ${gThemeCatalogFilter === value ? "mib-theme-filter-on" : ""}" data-mib-filter="${value}" aria-pressed="${gThemeCatalogFilter === value}">${EscapeHtml(T(key))}</button>
                    `).join("")}
                </div>
            </div>
            <div class="mib-theme-grid" data-mib-theme-grid>
                ${themes.length ? themes.map(RenderThemeCard).join("") : `<div class="mib-theme-catalog-empty">${EscapeHtml(T("themeNoMatch"))}</div>`}
            </div>
        </div>`;
}

// The theme row above the catalogue: a sample of the current theme, its name
// and description. The row folds and unfolds the catalogue.
function RenderThemeCurrent() {
    const preview = GetThemePreview(gTheme);
    const description = preview?.label?.[gLang] || preview?.label?.en || ThemeLabel(gTheme);

    return `
        <div class="mib-style-menu-row">
            <button type="button" class="mib-theme-current" data-mib-theme-current aria-expanded="${gThemeCatalogOpen}" title="${EscapeHtml(T(gThemeCatalogOpen ? "themeFold" : "themeExpand"))}">
                <span class="mib-theme-current-thumb">${RenderThemeThumb(gTheme)}</span>
                <span class="mib-theme-current-text">
                    <span class="mib-theme-current-label">${EscapeHtml(T("theme"))}: <b>${EscapeHtml(ThemeLabel(gTheme))}</b></span>
                    <span class="mib-theme-current-desc">${EscapeHtml(description)}</span>
                </span>
                <span class="mib-theme-current-chevron" aria-hidden="true">▾</span>
            </button>
        </div>
    `;
}

function ApplyCatalogTheme(theme) {
    if (!kThemeOptions.some(([value]) => value === theme)) return;

    gTheme = theme;
    SaveStyleChoice();
    RememberRecentTheme(theme);
    RerenderAllPanels();

    // The panel was drawn again together with its menu; the keyboard stays in the catalogue.
    document.querySelector(`.mib-style-menu .mib-theme-card-pick[data-mib-theme="${theme}"]`)?.focus({ preventScroll: true });
}

function WireThemeCatalog(menu) {
    const catalog = menu.querySelector("[data-mib-theme-catalog]");
    if (!catalog) return;

    catalog.querySelector(".mib-theme-search")?.addEventListener("input", event => {
        gThemeCatalogQuery = event.target.value;
        gThemeCatalogScroll = 0;
        RefreshThemeCatalog(menu);
        menu.querySelector(".mib-theme-search")?.focus();
        const search = menu.querySelector(".mib-theme-search");
        if (search) search.setSelectionRange(search.value.length, search.value.length);
    });

    catalog.querySelectorAll("[data-mib-filter]").forEach(button => {
        button.addEventListener("click", () => {
            gThemeCatalogFilter = button.dataset.mibFilter;
            gThemeCatalogScroll = 0;
            RefreshThemeCatalog(menu);
        });
    });

    catalog.querySelectorAll("[data-mib-fav]").forEach(button => {
        button.addEventListener("click", event => {
            event.stopPropagation();
            const theme = button.dataset.mibFav;
            const favorites = LoadThemeList("FavoriteThemes");
            SaveThemeList("FavoriteThemes", favorites.includes(theme) ? favorites.filter(item => item !== theme) : [...favorites, theme]);
            RefreshThemeCatalog(menu);
            menu.querySelector(`[data-mib-fav="${theme}"]`)?.focus({ preventScroll: true });
        });
    });

    catalog.querySelectorAll(".mib-theme-card-pick").forEach(button => {
        button.addEventListener("click", () => ApplyCatalogTheme(button.dataset.mibTheme));
    });

    catalog.querySelector("[data-mib-theme-grid]")?.addEventListener("scroll", event => {
        gThemeCatalogScroll = event.target.scrollTop;
    }, { passive: true });

    // The panel is drawn again on every change; the catalogue keeps its place.
    const grid = catalog.querySelector("[data-mib-theme-grid]");
    if (grid) grid.scrollTop = gThemeCatalogScroll;

    menu.querySelector(".mib-theme-current")?.addEventListener("click", () => {
        gThemeCatalogOpen = !gThemeCatalogOpen;
        gThemeCatalogScroll = 0;
        RefreshThemeCatalog(menu);
        menu.querySelector(gThemeCatalogOpen ? ".mib-theme-search" : ".mib-theme-current")?.focus({ preventScroll: true });
    });
}

// The theme row and the catalogue: one block inside the style menu.
function RenderThemePicker() {
    return `<div class="mib-theme-picker" data-mib-theme-picker>${RenderThemeCurrent()}${RenderThemeCatalog()}</div>`;
}

// Draws the theme row and the catalogue again; the rest of the menu (bar
// style, corners, binding) stays as it is.
function RefreshThemeCatalog(menu) {
    const picker = menu.querySelector("[data-mib-theme-picker]");
    if (!picker) return;

    picker.outerHTML = RenderThemePicker();
    WireThemeCatalog(menu);
}

// ---- panel chrome ---------------------------------------------------
// Line icons and the button group shared by the headers of every panel.

function PanelIcon(name) {
    const paths = {
        style: '<path d="M12 3a9 9 0 1 0 0 18h1.1a2.1 2.1 0 0 0 1.5-3.6c-.8-.9-.1-2.4 1.2-2.4H18a3 3 0 0 0 3-3A9 9 0 0 0 12 3z"/><circle cx="7.5" cy="11.5" r=".9"/><circle cx="10.5" cy="7.5" r=".9"/><circle cx="15" cy="7.5" r=".9"/>',
        dossier: '<path d="M4 6h16M4 12h16M4 18h10"/>',
        compact: '<path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7"/>',
        full: '<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>',
        code: '<path d="M9 7l-5 5 5 5M15 7l5 5-5 5"/>',
        fold: '<path d="M6 9l6 6 6-6"/>',
        open: '<path d="M6 15l6-6 6 6"/>'
    };

    return `<svg class="mib-icon" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${paths[name] || ""}</svg>`;
}

// Style, dossier, view mode and XML. The handlers are attached by class.
function RenderPanelButtons() {
    const compact = gSceneViewMode === "compact";
    const modeLabel = EscapeHtml(T(compact ? "sceneFull" : "sceneCompact"));

    return `
        <button type="button" class="mib-style-btn" title="${EscapeHtml(T("styleMenu"))}" aria-label="${EscapeHtml(T("styleMenu"))}">${PanelIcon("style")}</button>
        <button type="button" class="mib-dossier-btn" title="${EscapeHtml(T("dossier"))}" aria-label="${EscapeHtml(T("dossier"))}">${PanelIcon("dossier")}</button>
        <button type="button" class="mib-panel-mode-btn" data-mib-panel-mode="${compact ? "full" : "compact"}" title="${modeLabel}" aria-label="${modeLabel}">${PanelIcon(compact ? "full" : "compact")}</button>
        <button type="button" class="mib-debug-btn" title="${EscapeHtml(T("debugXml"))}" aria-label="${EscapeHtml(T("debugXml"))}">${PanelIcon("code")}</button>`;
}

// The name of the theme the way the board shows it, for the floating panel and the dock.
function RenderPanelHeading() {
    const titleData = GetThemeTitleData();

    return `
        <span class="mib-title mib-heading-main">${EscapeHtml(titleData.main)}</span>
        ${titleData.sub ? `<span class="mib-heading-sub">${EscapeHtml(titleData.sub)}</span>` : ""}`;
}

// ---- chat lifetime --------------------------------------------------

function OnChatChanged() {
    gCurrentChatId = GetChatId();
    CloseAllPopovers();
    gCollapsedRels.clear();

    // The drawn style starts from the shared one again, so a style bound to
    // the previous character does not leak into this one.
    LoadGlobalStyle();
    ApplyFontSize();
    ApplyCustomCss();

    if (gCurrentChatId && gCurrentChatId !== "default") {
        MigrateLegacyChatStore(LoadChatStoreRoot());
    }
    LoadNotes();
    LoadManualChronicle();
    LoadPinnedNpcs();

    UpdateStatusDisplay();

    if (gEnabled) {
        ReprocessChat();
    }
}

function OnGenerationStarted(type) {
    gIsGenerating = true;

    // Hidden and impersonated requests get neither the state nor the format
    // rules, which only apply to visible assistant replies.
    if (type === "quiet" || type === "impersonate") {
        GetContextSafe().setExtensionPrompt?.(kPromptInjectionId, "", 1, 0);
        return;
    }
    InjectPrompt();
}

// The observer sees this extension's own DOM changes in a microtask, so the
// flag is lifted in the next macrotask, after the observer has run.
function RunQuietly(fn) {
    gSuppressObserver = true;
    try {
        return fn();
    } finally {
        setTimeout(() => { gSuppressObserver = false; }, 0);
    }
}

let gChatObserver = null;
const gMessageTimers = new Map();

function ScheduleReprocessMessage(mesId) {
    clearTimeout(gMessageTimers.get(mesId));
    gMessageTimers.set(mesId, setTimeout(() => {
        gMessageTimers.delete(mesId);
        if (gEnabled) ReprocessMessage(mesId);
    }, 60));
}

// SillyTavern re-renders messages for many reasons; other extensions add media
// to them. Only the message that changed is looked at again.
function WatchChatDomForExternalRerenders() {
    const chatEl = document.getElementById("chat");
    if (!chatEl || gChatObserver) return;

    gChatObserver = new MutationObserver(mutations => {
        if (!gEnabled || gSuppressObserver) return;

        for (const mutation of mutations) {
            const target = mutation.target?.nodeType === Node.ELEMENT_NODE
                ? mutation.target
                : mutation.target?.parentElement;
            if (!target) continue;

            // Changes inside the extension's own panels are not chat changes.
            if (target.closest(".mib-board-host, .mib-board, #mib_floating_host, #mib_dock_host, #mib_mobile_panel_host")) continue;

            const mesNode = target.closest(".mes");
            if (!mesNode) continue;

            const mesId = Number(mesNode.getAttribute("mesid"));
            if (Number.isNaN(mesId)) continue;

            if (mutation.type === "childList" && !(mutation.addedNodes.length || mutation.removedNodes.length)) continue;
            ScheduleReprocessMessage(mesId);
        }
    });

    gChatObserver.observe(chatEl, {
        childList: true,
        subtree: true,
        characterData: true
    });
}

// ---- slash commands -------------------------------------------------

function RegisterSlashCommands() {
    const stContext = GetContextSafe();
    if (typeof stContext.registerSlashCommand !== "function") return;

    // The unnamed argument is the first string, wherever the core puts it.
    // SillyTavern calls a command as callback(args, value): "value" is the unnamed
    // text as one string, "args" is an object with the named arguments.
    const valueOf = item => (item && typeof item === "object" ? item.value : item);
    const argument = (args, list) => {
        const candidates = Array.isArray(list) ? [...list] : [list];
        if (args && typeof args === "object") {
            for (const key of ["0", "", "_0"]) {
                if (args[key] !== undefined) candidates.push(args[key]);
            }
        }
        return String(candidates.map(valueOf).find(item => typeof item === "string" && item.trim()) ?? "").trim().toLowerCase();
    };
    const register = (name, aliases, help, callback) => {
        try {
            stContext.registerSlashCommand(name, callback, aliases, help);
        } catch (error) {
            console.warn(`[MIB] /${name} was not registered:`, error);
        }
    };

    register("mib-panel", ["mib"], T("slashPanel"), (args, list) => {
        const action = argument(args, list) || "toggle";
        const isOpen = IsMobileView() ? IsMobilePanelOpen() : ShouldRenderFloating() ? !IsFloatingCollapsed() : !IsDockCollapsed();
        if (!["open", "close", "toggle"].includes(action) || (!ShouldRenderDock() && !ShouldRenderFloating())) {
            return T("slashNoPanel");
        }

        const next = action === "toggle" ? !isOpen : action === "open";
        if (IsMobileView()) {
            SetMobilePanelOpen(next);
            RenderMobileDockPanel();
        } else if (ShouldRenderFloating()) {
            SetFloatingCollapsed(!next);
            RenderFloating();
        } else {
            SetDockCollapsed(!next);
            RenderDock();
        }
        return "";
    });

    register("mib-tab", [], T("slashTab"), (args, list) => {
        const tab = argument(args, list);
        if (!["scene", "chronicle", "notes"].includes(tab)) return T("slashBadValue");

        gActiveTab = tab;
        StoreSet("ActiveTab", tab);
        QueueSaveSettings();
        RerenderAllPanels();
        return "";
    });

    register("mib-reset", [], T("slashReset"), async () => {
        if (await ConfirmAsync(T("resetConfirm"))) ResetChronicleEdits();
        return "";
    });

    register("mib-theme", [], T("slashTheme"), (args, list) => {
        const theme = argument(args, list);
        if (!kThemeOptions.some(([value]) => value === theme)) return T("slashBadValue");

        gTheme = theme;
        SaveStyleChoice();
        RememberRecentTheme(theme);
        RerenderAllPanels();
        return "";
    });

    // 2.2.2 kept the notes and chronicle edits of every group chat in one
    // shared entry. That entry is added to a chat only on request.
    register("mib-import-legacy", [], T("slashLegacy"), async () => {
        const legacy = PeekLegacyChatData();
        if (!legacy) return T("slashLegacyNone");

        const describe = () => [
            legacy.notes ? T("legacyWhatNotes") : "",
            legacy.dismissed.length ? `${T("legacyWhatHidden")} (${legacy.dismissed.length})` : "",
            legacy.manualEvents.length ? `${T("legacyWhatEvents")} (${legacy.manualEvents.length})` : "",
            legacy.manualThreads.length ? `${T("legacyWhatThreads")} (${legacy.manualThreads.length})` : ""
        ].filter(Boolean).join(", ");

        if (!(await ConfirmAsync(T("legacyImportConfirm").replace("{list}", describe())))) {
            return T("legacyImportCancelled");
        }

        const added = ImportLegacyChatData(legacy);
        const nothingNew = !added.notesAdded && !added.hiddenAdded && !added.eventsAdded && !added.threadsAdded;
        ShowToast("success", nothingNew ? T("legacyImportNothing") : T("legacyImportDone").replace("{list}", describe()));
        return "";
    });
}

// ---- start-up -------------------------------------------------------

jQuery(async () => {
    const stContext = GetContextSafe();

    try {
        // Resolved next to this file, so the extension folder may be renamed.
        const settingsHtml = await $.get(new URL("settings.html", import.meta.url).href);
        const $extensions = $("#extensions_settings");
        const $existing = $extensions.find(".mib-settings");

        if ($existing.length) {
            $existing.replaceWith(settingsHtml);
        } else {
            $extensions.append(settingsHtml);
        }
    } catch (error) {
        console.warn("[MIB] settings.html not loaded:", error);
    }

    LoadSettings();
    ApplyCustomCss();
    ApplyFontSize();

    SyncSettingsControls();
    UpdateSettingsText();
    UpdateStatusDisplay();
    WireSettings();

    const on = (name, handler) => {
        if (stContext.eventTypes?.[name]) stContext.eventSource.on(stContext.eventTypes[name], handler);
    };

    // The chat is saved by then; the reload only comes after the generation.
    const reloadAfterGeneration = () => {
        if (!gReloadAfterGeneration) return;
        gReloadAfterGeneration = false;
        if (!gEnabled) GetContextSafe().reloadCurrentChat?.();
    };

    on("GENERATION_STARTED", OnGenerationStarted);
    on("GENERATION_ENDED", () => {
        gIsGenerating = false;
        ScheduleReprocessChat();
        setTimeout(reloadAfterGeneration, 150);
    });
    on("GENERATION_STOPPED", () => {
        gIsGenerating = false;
        ScheduleReprocessChat();
        setTimeout(reloadAfterGeneration, 150);
    });
    on("CHAT_CHANGED", OnChatChanged);
    on("MESSAGE_RECEIVED", () => ScheduleReprocessChat());
    on("MESSAGE_EDITED", () => {
        ScheduleReprocessChat();
        SchedulePromptRefresh();
    });
    on("MESSAGE_SWIPED", () => ScheduleReprocessChat());
    on("MESSAGE_DELETED", () => ScheduleReprocessChat());
    on("MORE_MESSAGES_LOADED", () => ScheduleReprocessChat());
    on("CHARACTER_MESSAGE_RENDERED", mesId => {
        if (Number.isInteger(mesId) && mesId >= 0) ScheduleReprocessMessage(mesId);
    });

    WatchOutsideClicks();
    WatchChatDomForExternalRerenders();
    window.addEventListener("resize", Debounce(() => RenderFloatingOrDock(), 150));
    window.addEventListener("scroll", () => KeepFloatingInView(), { passive: true });
    RegisterSlashCommands();

    // Reads the chat-bound data and draws everything for the first time.
    OnChatChanged();

    console.log(`[MIB] Mom Infoblock ${kVersion} ready`);
});
