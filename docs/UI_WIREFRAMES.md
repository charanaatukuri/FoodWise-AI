# FoodWise AI mobile-first wireframes

Text wireframes for implementation review. Placeholders and sample results are mock content. Guest entry is immediate. Scans guide the user with buttons and short questions.

## Navigation

```mermaid
flowchart TD
  Entry["Web / NFC / QR / PWA shortcut"] --> Locale{"Explicit or saved language?"}
  Locale -->|No| Choose["Choose English, Telugu or Hindi"]
  Locale -->|Yes| Destination["Requested screen or Home"]
  Choose --> Destination
  Destination --> Home["Standard or assisted Home"]
  Destination --> Label["Packaged food scanner"]
  Destination --> Produce["Freshness scanner"]
  Home --> Voice["Voice / visual choices"]
  Home --> Label
  Home --> Produce
  Voice --> Label
  Voice --> Produce
  Label --> Review["Review OCR or enter manually"]
  Review --> Report["Ingredients & nutrition"]
  Report --> Portion["Consumption calculator"]
  Report --> Alternatives["Alternatives"]
  Alternatives --> Compare["Compare portions"]
  Produce --> Visible["Visible condition"]
  Visible --> Store["Optional storage and weather"]
  Store --> Guidance["Storage guidance"]
```

All main screens have Home, Back where meaningful, language and mode controls. Back preserves in-memory scan input. Home or New scan asks before discarding unsaved corrections. Voice choices return to the originating screen when dismissed. Public links support /, /scan/ingredients, /scan/freshness, /assisted and /install. /access/nfc opens the accessible entry page and can use allowlisted public destinations. Language query takes precedence over saved locale. Keep the intended destination through first-visit language choice.

## Layout and visual system

Design for a 320 px wide viewport and test 360–430 px phones, landscape, keyboard, and up to 200% text. Use one content column with 16 px side padding, clear headings and action groups. Use the project forest green, emerald, ivory, amber and charcoal palette, with contrast verified before release. Minimum planned touch targets are 48 × 48 CSS px, with larger full-width assisted actions. Keep focus visible, text contrasted, and order in the DOM aligned with the screen. Use icons with labels and simple action verbs. Provide text equivalents for charts, live announcements for loading and errors, and always respect reduced motion. Keep an important primary action visible where practical without covering content or trapping focus.

## Home and language

```text
LANGUAGE / FIRST VISIT               STANDARD HOME
┌──────────────────────┐             ┌──────────────────────┐
│ FoodWise AI          │             │ FoodWise AI  Language │
│ Choose your language │             │ [ Assisted mode ]    │
│ [ English ]  [Hear]  │             │ Scan packaged food    │
│ [ తెలుగు   ]  [Hear]  │             │ [ Scan label ]        │
│ [ हिन्दी    ]  [Hear]  │             │ Check food freshness  │
│ [ Continue ]         │             │ [ Scan produce ]      │
│                      │             │ [ Speak ]   [ Help ]  │
└──────────────────────┘             └──────────────────────┘
```

```text
ASSISTED HOME                        CAREGIVER SETUP
┌──────────────────────┐             ┌──────────────────────┐
│ FoodWise AI          │             │ ‹ Back   Setup       │
│ [ Scan packaged food]│             │ Language [ Change ]  │
│ [ Check freshness  ]│             │ Text size [−] [+]    │
│ [ Speak to FoodWise ]│             │ Speech  [ On / Off ]  │
│ [ Change language  ]│             │ Speed  [ Test voice ] │
│ [ Help             ]│             │ Default mode / scan   │
└──────────────────────┘             │ [ Save on device ]   │
                                     └──────────────────────┘
```

## Packaged-food workflow

```text
LABEL SCANNER                        CONFIRM LABEL
┌──────────────────────┐             ┌──────────────────────┐
│ ‹ Back  Scan label   │             │ ‹ Back  Review label │
│ Show the back label  │             │ [Photo & text crop]  │
│ [ camera / preview ] │             │ Allergen [ edit    ] │
│ [ Capture ]          │             │ Sugar [ value ][unit]│
│ [ Upload photo ]     │             │ Basis [ per 100 g ▾] │
│ [ Enter manually ]   │             │ [ Hear and review ]  │
│ [ Add another photo ]│             │ [ Confirm and view ] │
│ [ Hear instructions ]│             │ [ Retake or upload ] │
└──────────────────────┘             └──────────────────────┘
```

Request camera permission on Capture. Before uploading, show local thumbnails with retake/remove and count the images. Upload remains available after denied camera access. The OCR confirmation view groups allergens, amounts and basis first, followed by ingredients and identity. Display source snippets, highlight uncertainty with an icon and text, distinguish missing from blank and zero, and allow correction before confirmation. Let a user mark a field unreadable and continue to a partial report. Read warnings and changed values on request. Manual entry uses the same confirmation screen.

```text
INGREDIENTS AND NUTRITION            CONSUMPTION CALCULATOR
┌──────────────────────┐             ┌──────────────────────┐
│ ‹ Back  Food report  │             │ How much will you eat│
│ [ Read aloud ]       │             │ [ Full ] [ Half ]    │
│ Allergen findings    │             │ [ Serving ] [Custom] │
│ Product / label basis│             │ [ Multiple packets ] │
│ Nutrition summary    │             │ Quantity [ 30 ][g ▾] │
│ [ Change portion ]   │             │ Sugar       3 g      │
│ ▸ Ingredients        │             │ Sodium    Unavailable│
│ ▸ Sources and limits │             │ Fibre        0 g     │
│ [ See alternatives ] │             │ [ Back to report ]   │
└──────────────────────┘             └──────────────────────┘
```

The report puts allergen findings first, distinguishes declared/may contain/inferred/unknown, and groups cards with purpose, additive code, evidence, affected population and uncertainty. Calculator updates from the validated result as the user selects presets or adjusts quantities. Show the chosen amount and basis. While a lookup is pending, mark old results as updating and ignore stale responses. Readiness and invalid quantity messages sit beside their controls.

```text
ALTERNATIVES                         COMPARISON
┌──────────────────────┐             ┌──────────────────────┐
│ ‹ Back  Alternatives │             │ ‹ Back  Compare      │
│ [ Edit preferences ] │             │ Current     Option   │
│ Roasted makhana      │             │ [ 30 g ]    [ 30 g ]  │
│ Why suggested ›      │             │ Nutrient     A    B  │
│ Portion • data gaps  │             │ Sugar        3g   —  │
│ [ Compare with scan ]│             │ [ Chart ] [ Table ]  │
│ More options ↓       │             │ ▸ Reasons & sources  │
└──────────────────────┘             └──────────────────────┘
```

Show restrictions and comparable portions, and explain missing-value markers in text. Let visitors compare two items on mobile, with additional items reachable through a clearly labeled selector. Show ingredient provenance and estimates where relevant. No default winner or universal health rating.

## Freshness workflow

```text
PRODUCE SCANNER                      RESULT AND STORAGE
┌──────────────────────┐             ┌──────────────────────┐
│ ‹ Back  Check produce│             │ ‹ Back  Photo result │
│ Pick the food        │             │ [Photo]  Apple       │
│ [ Apple ] [ Banana ] │             │ Visible condition    │
│ [ camera / preview ] │             │ Uncertain • retake   │
│ [ Capture ] [Upload] │             │ [ Retake ] [ Hear ]  │
│ [ Hear instructions ]│             │ [ Add storage info ] │
│ [ Check photo ]      │             │ ▸ Storage guidance   │
└──────────────────────┘             │ ▸ Outdoor weather    │
                                     │ ▸ Sources and limits │
                                     └──────────────────────┘
```

Guide focus and lighting before upload. If the crop is outside model coverage, show an unsupported state with a link to change crop and general guidance where available. Ask optional questions separately for whole/cut, age, storage method and actual measured temperature. Offer city or explicit permission for coarse location, plus Skip. Display outdoor weather in its own timestamped block. Show conditional ranges only where supported and keep visible condition separate from food safety. Provide general sourced guidance when feasible after an uncertain result.

## Voice and access states

```text
VOICE ASSISTANCE                     INSTALL / ACCESS HELP
┌──────────────────────┐             ┌──────────────────────┐
│ Speak to FoodWise  × │             │ ‹ Back   Open the app│
│ [ Hold to speak ]    │             │ [ Install if ready ] │
│ Listening…   [ Stop ]│             │ [ How to install ]   │
│ [ Scan packaged food]│             │ [ Show QR code ]     │
│ [ Check freshness  ]│             │ [ NFC instructions ] │
│ [ Read result      ]│             │ [ Hear guidance ]    │
└──────────────────────┘             └──────────────────────┘
```

Ask for microphone permission only on the voice action. Show and announce listening, processing, clarification and failure. Always keep visual choices. Include stop/replay for narration. Honor saved speech speed and locale. NFC and QR open ordinary HTTPS links. PWA direct shortcuts enter the intended scanner with the same language and guest rules. Offer manual install instructions when there is no browser prompt. Offline mode serves the accessible shell and explains when to reconnect for analysis. Avoid caching private uploads or results.

| State | Display and recovery |
|---|---|
| Uploading / analyzing | State the current operation in plain language, show determinate progress only when known, offer Cancel, announce completion and move focus to the heading. |
| Image too large / unreadable | Localized explanation with a retake or upload button. Label flow also offers manual entry. |
| No camera or microphone access | Explain the specific permission state and surface upload or visual choices immediately. |
| Offline / service unavailable | Keep scan edits in memory, show retry when online and route to Home or Help. Weather failure retains available storage guidance. |
| OCR ambiguity | Mark field and source area with a text warning. Allow confirmation, edit or unknown. |
| Freshness uncertain / unsupported | State what could not be assessed, offer retake or supported crop selection, and retain separately available storage guidance. |

## Language samples and review

| UI label | English | Telugu | Hindi |
|---|---|---|---|
| Language | Choose your language | మీ భాషను ఎంచుకోండి | अपनी भाषा चुनें |
| Assisted action | Scan packaged food | ప్యాక్ చేసిన ఆహారాన్ని స్కాన్ చేయండి | पैकेट वाले खाने को स्कैन करें |
| Assisted action | Check freshness | తాజాదనాన్ని తనిఖీ చేయండి | ताज़गी जाँचें |
| Assisted action | Speak to FoodWise | ఫుడ్‌వైజ్‌తో మాట్లాడండి | फ़ूडवाइज़ से बात करें |
| Assisted action | Change language | భాష మార్చండి | भाषा बदलें |
| Assisted action | Help | సహాయం | सहायता |

These strings are drafts for native-speaker review. The localization inventory includes all buttons, permission prompts explained by the app, status messages, error codes, report templates, recommendation reasons, safety language, install instructions and accessible names. Keep original evidence in its source language, announce translated sections only where reviewed, and update the document language on switching. Have Members 2 and 6 sign off every guest journey in all three locales and record screen-reader, zoom, Telugu/Hindi speech, and physical NFC/QR results.
