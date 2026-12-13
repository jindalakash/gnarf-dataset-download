# Changelog

All notable changes to the GNARF Form Download app are documented here.
Versions follow [Semantic Versioning](https://semver.org/). The version in
`package.json` is the single source: it is written into the app manifest
(`manifest.webapp`) and the build file name, and shown in the app footer and
on every PDF page.

## [1.1.2] - 2026-12-13

### Changed
- Blank forms: answer options are back as a plain "Answer options:" list,
  each line led by its question number (e.g. "1.1", "5.5.1", "10.1") instead
  of the full question text, so it is clear which list belongs to which
  question. The same number shows at the start of the question in the table.

## [1.1.1] - 2026-12-13

### Changed
- Languages are listed by their own names (English, Español, Français,
  Português, Русский) instead of in the user's interface language, where
  English appeared as "anglais" for French users.

## [1.1.0] - 2026-12-12

### Added
- Language picker for the PDF, using the translations stored in DHIS2
  (data set, sections, questions, age/sex columns, answer options,
  organisation units, header/footer texts). Only languages GNARF is
  translated into are offered (currently English, French, Spanish,
  Portuguese, Russian).
- Default language is the user's own DHIS2 language (database locale,
  else interface locale), marked "(your language)"; English if GNARF has
  no translation for it.
- PDF wording (cover labels, Yes/No, page numbers, "Answer options") in
  English, French, Spanish and Portuguese.
- Embedded Noto Sans font (SIL Open Font License) so Russian/Cyrillic and
  all accented text print correctly.

### Changed
- Blank forms list answer options as a "Question | Answer options" table
  under each grid section, so each option list is shown next to its
  question (for example 2.1) instead of as an unlabelled list.
- Grid layout (Country progress) is worked out from the original form
  names, so differently worded translations cannot break rows or columns.

### Fixed
- Non-breaking hyphens and similar characters printed as "?" (for example
  "non?governmental").

## [1.0.0] - 2026-11-18

### Added
- Data set picker (NTD GNARF by default; any data set with a
  `d2-autogen-forms` configuration, such as NTD GNARF-APVD, can be chosen).
- Organisation unit (country) and year selection.
- Tab selection: full data set (all tabs open for the country) or selected
  tabs, with an option to also pick tabs that are not open.
- Tabs open/closed from the Introduction answers, using the same
  dataStore rules as the data entry form.
- PDF download with data, or as a blank form, keeping the form layout:
  tab order, section titles, header/footer texts, age/sex grids, the
  detailed/basic age group switch, greyed cells and Country progress
  disease columns.
- Manifest developer: Filoi Private Limited.
