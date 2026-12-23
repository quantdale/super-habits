# expressive-simplicity Specification

## Purpose

Make the primary job of each mounted V2 surface immediately usable without sacrificing the worlds, accessible controls or advanced tools.

## Requirements

### Requirement: One primary purpose per view

Each in-scope view SHALL lead with its job, not a slogan, duplicate summary, competing primary actions or standalone art panel. Artwork SHALL explain real state, progression or a choice; rich scenes and detail SHALL remain discoverable without blocking routine actions.

#### Scenario: Compare compact and wide layouts

- **WHEN** the same busy day is opened on a phone and a desktop at least 980px wide
- **THEN** work leads in visual and reading order on both; the desktop uses available width for complementary columns rather than stretching a phone layout or duplicating actions.
- **AND** habit monuments and task plants still reflect real progress, with fuller views on demand.

#### Scenario: Accessible density

- **WHEN** titles are long, text is enlarged, motion is reduced or a keyboard or screen reader is used in light or dark themes
- **THEN** text reflows or full content remains accessible, controls have distinct usable touch targets and names, state is conveyed beyond color or motion, and contrast and visible focus are preserved.
- **AND** traversal follows the work, dialogs have reachable exits and return focus, and no keyboard, dock, safe area or overlay strands a control.

### Requirement: Today supports both kinds of work

Today SHALL prioritize direct check-ins and task completion. A whole row includes its identifying text, state and operable action, fully inside the unobscured viewport at normal text size. Preview limits SHALL NOT limit counts or access to remaining items.

#### Scenario: A busy first view

- **WHEN** both lists have outstanding work at 390×844, even with many habits and long titles
- **THEN** before scrolling, at least one whole due habit and one whole actionable task are visible together above the dock and each can be completed in place.
- **AND** each section leads directly to its full list.

#### Scenario: Empty, one-sided and finished days

- **WHEN** neither section has work, only one has work, or the last item is completed
- **THEN** the view distinguishes nothing scheduled from work completed, offers relevant creation or review, and does not push available work down with empty panels or demand irrelevant activity.

#### Scenario: Honest progress

- **WHEN** a due habit advances from 1/3 to 2/3, an overdue task is checked or reopened, or the local day changes
- **THEN** habit totals count only scheduled actionable habits meeting their effective target; task totals count local-day completions against those completions plus open undated, overdue and due-today tasks.
- **AND** counts agree across views of the same scope; future open tasks, rest days and older completions do not inflate today's checklist, and activity scores, XP and collection progress are separate.

### Requirement: Habits and Tasks are lists first

Habits and Tasks SHALL lead with actionable rows and accessible creation. Filters, history and management SHALL be discoverable without occupying the list with expanded options by default.

#### Scenario: Scan and manage long lists

- **WHEN** each default list contains two or more actionable items at 390×844
- **THEN** at least two whole rows in each respective view are visible without scrolling, with long names distinguishable and actions unobscured.
- **AND** users can reach the last row, inspect details, change filters, review completed items and reverse eligible actions without losing access to creation.

#### Scenario: Preserve depth and integrity

- **WHEN** a user manages a habit or task beyond checking it off
- **THEN** habit counts, units, schedules, rest days and history remain accurate; task notes, priority, recurrence, ordering, Focus and guarded deletion remain available where supported.
- **AND** a loading or failed read is not a false empty or completed list, and a failed write gives actionable feedback without false success, lost input or duplicate rewards.

#### Scenario: A save succeeds but the list cannot be re-read

- **WHEN** a habit, task, meal or workout is written and the refresh that follows fails
- **THEN** the app says that the change was saved and that the list could not be refreshed, and offers a retry of the read alone; it does not report the save as failed or invite a second save.
- **AND** a read that started before a newer save, or before local midnight, never replaces newer or current-day data.

#### Scenario: Progress is announced once

- **WHEN** several habits or tasks are completed in quick succession, or an item is completed through a linked action
- **THEN** every stage, maturity and collection message matches the saved progress, is shown once and is not lost because another completion was still being saved.
- **AND** the finished-day celebration appears at most once per local day.

### Requirement: Nutrition and Passport reveal depth in context

Nutrition SHALL prioritize food logging and today's intake. Passport SHALL prioritize earned progress and collection browsing rather than repeating the daily checklist.

#### Scenario: Log and review nutrition

- **WHEN** the diary is empty or contains many meals
- **THEN** logging and daily totals are readily available, with detailed nutrients, pantry, hydration, meal review and guarded removal reachable; quick calorie entry does not invent macros.

#### Scenario: Explore a collection

- **WHEN** a new or established user explores Passport
- **THEN** earned, in-progress and undiscovered items are distinguishable, with accurate counts and access to Almanac, Festivals, Conservatory, Rhythm, history and details without duplicate awards.

### Requirement: Themes and Settings form a coherent transition

The shell SHALL identify the world picker as Themes. Settings SHALL retain its existing groups and distinguish the scope of appearance choices without implying one selection changes an unrelated preference.

#### Scenario: Change appearance and return

- **WHEN** a user changes a world theme, opens Settings, changes appearance and returns or reloads
- **THEN** the selected states and their effects are clear and persisted, all existing choices remain reachable, and the modal transition preserves legibility, hierarchy and recognizable controls.

#### Scenario: Backup and optional assistant stay private

- **WHEN** users open Settings or the existing assistant destination without requesting a provider action
- **THEN** accessibility, feedback, backup and recovery, defaults, optional assistant configuration and diagnostics remain discoverable; no assistant request, secret disclosure or automatic data sharing occurs.
- **AND** core tracking and portable backup work offline, cloud backup remains opt-in and one-way, and assistant use requires explicit user action with existing consent, credential and history safeguards intact.

### Requirement: Recorded values keep their meaning

The app SHALL store what the user recorded with the unit and name it was recorded under. It SHALL NOT convert, reinterpret or rename history whose original intent cannot be established.

#### Scenario: The weight unit changes during a workout

- **WHEN** a user starts a workout in one weight unit and changes the training unit before finishing
- **THEN** the session keeps the unit it started with in its labels and in every saved set; the next session uses the new unit, and earlier workouts are unchanged.
- **AND** if the unit setting cannot be read, the app reports it and offers a retry instead of assuming kilograms.

#### Scenario: A meal name looks like a portion

- **WHEN** a user types a meal name that ends in "×2"
- **THEN** the name is kept as typed and stays separate from the same food without the ending; only portions that the app itself wrote are grouped as portions.

### Requirement: Enlarged text stays usable

The mounted shell and its studios SHALL support text enlarged to 200% in light and dark themes by reflowing, without hiding content or shrinking the text.

#### Scenario: Open each studio at 200% text

- **WHEN** a user opens the studios, Settings and dialogs at 200% text on a phone-width screen
- **THEN** there is no horizontal page overflow, words are not split across lines while a whole-word layout fits, navigation labels and dialog titles are readable, and every action and dialog exit is reachable.
- **AND** first-screen priorities at ordinary text size are unchanged.
