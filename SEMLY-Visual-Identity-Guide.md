# SEMLY Visual Identity Guide

**Phase 2 | Definitive design specification**  
**Date:** 10 December 2026  
**Direction:** Warm editorial minimalism, balanced between visual sophistication and everyday usability  
**Target:** Existing React + Tailwind CSS 4 application

## 1. Identity

SEMLY should feel like a calm academic companion: grounded, attentive and practical, with the warmth of a well-kept paper planner and the precision of a useful instrument. Its character comes from warm neutrals, ink-like text, a restrained olive action color, careful type hierarchy and clear spacing. Avoid ornamental gradients, glossy cards, oversized marketing typography and decoration around routine data.

1. **Tasks lead.** Put today's classes, next check-in and next useful action before secondary statistics.
2. **Structure comes from rhythm.** Use alignment and spacing first, surfaces second, dividers only where dense information needs them.
3. **One action color.** Olive marks the principal action and active navigation. Status colors describe status only. Clay is limited to calendar categorization.
4. **Numbers compare easily.** Use tabular numerals for times, percentages, counts and tables; keep units and labels adjacent.
5. **Themes are peers.** Dark mode uses warm charcoal and softened sage values, not a reversed light palette.
6. **Responsive behavior follows content.** A timetable becomes a day list before it becomes unreadable columns.
7. **Controls look and announce like controls.** Selected, focused, disabled and status states are visual and programmatic.

The visual signature is parchment (#F6F4EE), limestone (#EFEDE4), charcoal (#191B16), olive (#52623B)/sage (#B7C795), restrained typography and compact editorial date cues. No illustration is needed for core workflows.

## 2. Semantic color specification

All values are sRGB HEX. Components use semantic tokens only, never raw values or palette-step names. Keep token names stable across themes and change them under a single .dark class. Do not also switch tokens through prefers-color-scheme; the app theme setting owns that choice.

### Foundation and accent tokens

| Token | Purpose | Light | Dark |
| --- | --- | --- | --- |
| --color-bg-canvas | Main app background | #F6F4EE | #191B16 |
| --color-bg-subtle | Grouped regions, secondary navigation | #EFEDE4 | #20231C |
| --color-bg-sunken | Inputs, recessed wells, preview ground | #EAE7DD | #171912 |
| --color-bg-surface | Default content surface | #FFFEFA | #24271F |
| --color-bg-raised | Dialogs and popovers | #FFFFFF | #2C3027 |
| --color-text-primary | Main text and headings | #292B24 | #F1EFE5 |
| --color-text-secondary | Supporting copy, values, labels | #55574E | #CBC9BA |
| --color-text-muted | Metadata/helper text; never disabled text | #6C6F64 | #A5A595 |
| --color-text-on-accent | Text/icon on solid action | #FFFFFF | #202719 |
| --color-border-subtle | Quiet boundaries and separators | #E7E4D9 | #34372D |
| --color-border-default | Group boundary where needed | #D6D3C7 | #42463A |
| --color-border-control | Input boundary and selected outline | #8A887B | #74796A |
| --color-accent-solid | Principal action and strong selection | #52623B | #B7C795 |
| --color-accent-solid-hover | Hover on hover-capable pointers | #43512F | #C5D2AA |
| --color-accent-subtle | Selected navigation/row fill | #E7EBDD | #333A2A |
| --color-accent-text | Accent text/icon on neutral or subtle fill | #40502D | #CBD8B0 |
| --color-accent-secondary-text | Limited calendar/editorial marker | #8A4F37 | #D5A084 |
| --color-accent-secondary-subtle | Surface behind secondary marker | #F4E9E2 | #3B2C25 |

### Status tokens

Use each status family only for its stated meaning. Pair color with a visible word, icon or both.

| Token | Purpose | Light | Dark |
| --- | --- | --- | --- |
| --color-success-text | Credited, complete, saved | #2F6548 | #A7CEA8 |
| --color-success-bg | Surface behind success text | #E5F0E7 | #293A2D |
| --color-warning-text | Uncertain, at-risk, needs attention | #72520E | #E8C778 |
| --color-warning-bg | Surface behind warning text | #F4EBD1 | #40351F |
| --color-danger-text | Missed, failed, destructive | #873D37 | #E4A09A |
| --color-danger-bg | Surface behind danger text | #F4E6E2 | #422C2A |
| --color-info-text | Informational / physically attended, not credited | #345B70 | #A3C6D7 |
| --color-info-bg | Surface behind information text | #E5EEF1 | #283A42 |
| --color-neutral-status-text | Pending, cancelled, not recorded | #55574E | #CBC9BA |
| --color-neutral-status-bg | Surface behind neutral status | #EFEDE4 | #34372D |

Attendance mapping: Credited = success (“Credited”/“Attended”); physically attended but not credited = info (“Not recorded”/“Not taken”); missed = danger (“Missed”); uncertain = warning (“Uncertain”); exception cancellation = neutral (“Cancelled” plus context); pending = neutral (“Pending check-in”). Below-target uses warning/danger only per explicit threshold rule and shows percentage plus next-step count. On-track uses success and text. Physical and credited attendance are different; subject identity color never means eligibility.

### Contrast verification

Ratios calculated from exact HEX values using WCAG 2 sRGB relative luminance, rounded to two decimals. Small text target is 4.5:1; meaningful control boundaries target 3:1.

| Pair | Light | Dark | Requirement |
| --- | ---: | ---: | --- |
| Primary text / canvas | 13.03:1 | 15.06:1 | 4.5:1 |
| Secondary text / surface | 7.28:1 | 9.10:1 | 4.5:1 |
| Muted text / surface | 5.08:1 | 6.08:1 | 4.5:1 |
| Action label / solid accent | 6.63:1 | 8.51:1 | 4.5:1 |
| Accent text / subtle accent | 7.21:1 | 7.86:1 | 4.5:1 |
| Success text / success surface | 5.84:1 | 6.93:1 | 4.5:1 |
| Warning text / warning surface | 6.03:1 | 7.37:1 | 4.5:1 |
| Danger text / danger surface | 6.27:1 | 6.03:1 | 4.5:1 |
| Info text / info surface | 6.20:1 | 6.55:1 | 4.5:1 |
| Secondary accent text / its surface | 5.41:1 | 5.84:1 | 4.5:1 |
| Control border / default surface | 3.53:1 | 3.38:1 | 3:1 |

These are token-pair calculations, not browser verification of final components. Re-measure rendered pairs in both themes after opacity, focus and overlays are applied. Never put text on alpha/translucent colors without measuring each possible backdrop. Decorative dividers may be lower contrast; meaningful control boundaries may not.

### CSS and Tailwind 4 mapping example

Specification example only. Semantic variables remain the source of truth. Map utilities to roles, such as bg-canvas, bg-surface, text-ink, text-muted, border-border, bg-accent and text-danger.

    :root { color-scheme: light; --color-bg-canvas: #F6F4EE; --color-bg-surface: #FFFEFA; --color-text-primary: #292B24; --color-accent-solid: #52623B; }
    .dark { color-scheme: dark; --color-bg-canvas: #191B16; --color-bg-surface: #24271F; --color-text-primary: #F1EFE5; --color-accent-solid: #B7C795; }
    @theme inline { --color-canvas: var(--color-bg-canvas); --color-surface: var(--color-bg-surface); --color-ink: var(--color-text-primary); --color-muted: var(--color-text-muted); --color-border: var(--color-border-default); --color-accent: var(--color-accent-solid); --color-on-accent: var(--color-text-on-accent); }

Brand action is the accent role; ink is the main text role. Keep Tailwind aliases distinct from underlying variables to avoid self-references. Avoid raw hue utilities in components.

## 3. Typography

No font dependency is required. Keep the local Space Grotesk, Plus Jakarta Sans and JetBrains Mono files after confirming actual weight coverage. Avoid synthesized weights. A later performance pass may use local subset WOFF2; no remote fonts.

| Role | Family | Size / line-height | Weight | Tracking / use |
| --- | --- | --- | --- | --- |
| Display/greeting | Space Grotesk | 2rem/1.1 desktop; 1.75rem/1.15 mobile | 600 | -0.02em; one concise opening |
| Page title | Space Grotesk | 1.75rem/1.2 desktop; 1.5rem/1.2 mobile | 600 | -0.02em |
| Section heading | Space Grotesk | 1.25rem/1.25 | 600 | -0.01em |
| Component heading | Space Grotesk | 1.0625rem/1.3 | 600 | -0.01em |
| Body/form value | Plus Jakarta Sans | 1rem/1.5 | 400; emphasis 500-600 | normal |
| Compact control | Plus Jakarta Sans | 0.875rem/1.4 | 500 | buttons, tabs, menus |
| Caption/metadata | Plus Jakarta Sans | 0.8125rem/1.4 | 400 or 500 | no long explanations |
| Overline/short code | Plus Jakarta Sans | 0.75rem/1.3 | 600 | uppercase 0.05em, short only |
| Numeric/schedule data | JetBrains Mono | 0.875rem/1.4 | 400-500 | tabular figures: time, percent, ID/count |
| Key metric | Plus Jakarta Sans | 2rem/1.15 | 600 | tabular numerals; include label/unit |

Use rem sizes and unitless line-height; no weight below 400 under 18px. Use balanced headings and pretty paragraphs. Cap help/disclosure measure near 70ch. Do not truncate needed names/errors without a way to see the full value. Space Grotesk is headings only; JetBrains Mono is limited to aligned data. On mobile reduce page title one step, keep body size stable and inputs at least 16px.

## 4. Spacing and layout

4px base scale:

| Token | Value | Use |
| --- | ---: | --- |
| space-1 | 4px | icon/label micro-gap |
| space-2 | 8px | tight internals, label/control |
| space-3 | 12px | related chips and compact rows |
| space-4 | 16px | mobile margin, related controls |
| space-6 | 24px | mobile card padding, content groups |
| space-8 | 32px | desktop section gap |
| space-10 | 40px | major section separation |
| space-12 | 48px | page-level breathing |
| space-16 | 64px | rare context separation |

Separate-group gap is at least 2x within-group gap. Use 8px inside a control group and at least 16px between groups.

| Area | Specification |
| --- | --- |
| Content max width | 80rem/1280px, excluding desktop rail |
| Page margins | 16px below 40rem; 24px from 40rem to below 64rem; 32px at/above 64rem |
| Main content | min-width:0, flexible; descendants may not widen viewport |
| Desktop rail | 15rem/240px fixed, full height |
| Nav below 64rem | Compact top bar plus fixed five-destination bottom nav, safe-area aware |
| Mobile top bar | 56px minimum; brand/status fit |
| Mobile bottom nav | 64px + safe-area inset; targets at least 44x44px |
| Card padding | 24px desktop; 16px mobile, only when surface aids grouping |
| Field spacing | 16px between fields; 8px label/control; 24px between groups |
| Section spacing | 32px desktop; 24px mobile |

Responsive rules:
- Below 40rem/640px: one column, 16px margins, mobile nav, 16px inputs; timetable shows one day; meals stack; forms/dialog actions wrap.
- 40rem-63.99rem/640-1023px: 24px margins; two-column grids only with at least 18rem per column; no rail plus narrow content strip.
- At/above 64rem/1024px: desktop rail; grid decisions use actual content width, not device width.
- Use container queries where parent width controls a reusable component. Set min-width:0 on flex text and minmax(0,1fr) on shrinkable grid tracks. Use logical properties.
- Horizontal scroll is for sequential day/chip rails or wide tables. Show a 16-24px next-item peek; make otherwise non-focusable scrollers keyboard reachable and named.
- At 320px and 200% zoom all tasks remain reachable without page-level sideways scrolling. Test long German strings and pseudo-localization. Never shrink body text globally to fit.

Density: related rows use 12px internal spacing and 16px between groups. Dense tables may use 44px rows; default schedule/settings rows target 48-56px. Text aligns start, numbers align end. Do not compress type to fit a broken layout.

## 5. Components

### Shape and elevation

| Role | Radius | Boundary/elevation |
| --- | ---: | --- |
| Badge/chip | 6px | none by default; semantic outline only if useful |
| Input/button/tab | 10px | 1px border only where needed |
| Grouped surface | 14px | optional 1px border; no shadow by default |
| Dialog/bottom sheet | 20px | raised surface; restrained light shadow/dark outline |
| True circle/avatar | 50% | circular geometry only |

Nested surfaces follow outer radius = inner radius + padding + border. Shadows are for overlays/temporary elevation, not every card.

### Buttons, fields and selects

Primary button uses accent-solid/text-on-accent, 10px radius; one principal action per view. Secondary uses bg-subtle + primary text. Outline uses surface + border-control only as needed. Ghost is low priority in a stable action zone. Destructive uses danger soft/text; use solid danger only for an explicit confirmation. Destructive actions name action/object and have confirm or undo.

Targets: 44px min touch, 40px desktop. Compact may be 36px only if target-size criteria still pass. Horizontal padding 16px (compact 12px), icon gap 8px. One filled accent action per view. Hover only for hover-capable pointers. Optional press scale 0.98/120ms, excluding disabled. Explicit transitions only.

Fields: 44px minimum, 16px mobile text, 10px radius, 12px inline padding. Use sunken/surface fill and visible labels. Placeholder is an example, not a label. Focus: 2px accent ring + 2px offset and clear border change; verify both themes and forced colors. Errors use danger text, aria-invalid, aria-describedby and recovery instructions. Prefer native selects/date/time/number when useful. Custom dropdowns support arrows, Escape, selected announcement and focus restoration. Use correct name/type/autocomplete; never block password paste.

### Cards, tables, schedules and statuses

- Cards group cohesive, selectable or elevated information; do not wrap every datum in a card. Routine lists use spacing and, only if compact, one separator.
- Clickable card is native button/link or contains a named action. Static card must not look interactive.
- Subject identity can use a 3px marker/short label repeated in schedule/analytics; never signifies status.
- Table header 12-13px medium, rows 14-16px; 44px dense minimum, 48-56px default. Prefer subtle row separators over boxed grids.
- Time uses JetBrains Mono/tabular figures in a stable gutter. Subject name leads; code, room and type trail. Numeric columns align end.
- Seven-day grid requires 144px per day plus 12px gaps. When it does not fit, use two-column day groups; below 40rem, one selected day at a time.
- Session type is text. No saturated full-cell lecture/lab coloring.
- Badges are 24-28px tall, 8px inline padding, 6px radius, 12-13px text, 500-600 weight. Use status token pair and label/icon.
- Attendance percentage is text with %, tabular figures; key metric can be 28-32px. Keep credited units, physical units, target and next-step count nearby. Progress needs text equivalent.

### Tabs and navigation

Active uses accent text + subtle fill or 2px underline; never color alone. Expose aria-current, aria-pressed or correct tab pattern. Real tabs use one Tab stop, arrow keys, selected state and associated panel; otherwise use buttons with pressed state.

Desktop rail is 240px; item target 44px, 10px radius, 12px padding. Active uses accent-subtle/accent-text. Mobile nav has visible icon and label, 44px target minimum, 8px item gap, safe-area padding; no tooltip dependency. Day selector 40-44px; rail shows next-day peek and supports keyboard scrolling.

### Dialogs, popovers and toasts

Dialog 32-40rem wide, max-height min(90dvh,48rem), 20px radius, 24px desktop padding. Mobile is full-width bottom sheet, max 90dvh, safe-area aware, scrollable. Prefer native dialog. Associate title; move focus inside; contain Tab; close Escape; restore focus; make background inert. Scroll uses overscroll-behavior:contain. Keep sticky actions visible.

Popover stays anchored, has intentional transform origin and closes on Escape/outside click without losing focus. Toast uses raised surface, 12px radius, 16px padding and status icon; stays within margins above mobile nav. Passive success/info may dismiss after 4-6s. Errors/actionable toasts stay until dismissed. Announce updates through a stable role=status region; urgent errors use role=alert only when appropriate.

### Empty/loading/error/success

- Empty: short noun-led title, one sentence, one next action; small icon only when helpful.
- Loading: preserve layout with static skeleton; small spinner only for short indeterminate work. Long AI work gets text and labeled stages.
- AI stages: Preparing document > Extracting > Checking schedule > Ready to review. Determinate progress only when actual progress is known. Allow safe cancellation/back.
- Clarification: one question per group, context and affected subjects nearby, clear selected answers, keyboard-operable.
- Preview distinguishes source/extraction; warnings state severity and recovery; edits allowed; one Save timetable/menu action and secondary review/back.
- Error says what failed, what was preserved and recovery. Success says what saved and where; no celebration effect.

## 6. Screen-specific guidance

### Home
1. Greeting/date and one short academic context line.
2. One dominant Today group: next class or no more classes, with Daily Check-in action/state.
3. One concise attendance signal with target and subjects needing attention.
4. One next meal/favourite signal.
5. Upcoming exceptions as a compact labeled list.

Use one prominent summary, not three overview cards plus more cards. Keep daily action above the fold on common phones.

### Academic and calendar
Daily: time in a stable gutter; subject name strongest; code, location, instructor support; session type as text; actions in a separate zone. Weekly: seven columns only at 144px per day; otherwise two-column day groups; below 40rem one selected day. Subjects: name/code first, then instructor/room/target. Delete is separated and confirmed/undoable. Calendar exceptions put date/title/type first, add a text label and identify affected classes.

### Attendance
Daily check-in precedes analytics. Ask “Did you attend?” then “Was it recorded?” explicitly. Yes/No/Not sure/Cancelled choices share dimensions and stable order; selected state is visible and programmatic. Avoid four saturated choices. Subject summaries show percentage, credited units, physical units, target and next-step calculation consistently. Use calm warning for at-risk; danger for confirmed missed/critical states. Explain calculation in language, not only a bar.

### Mess and favourites
Day nav immediately above meals. On mobile use labeled day rail with next-day cue or date picker. Meal/time lead; dish names wrap as list, not clipped chips. Favourite uses subtle filled heart plus accessible pressed state; alert switch is separately named. Do not color whole meal.

### AI workflow
Before selection state supported type/size and concise local/cloud explanation. Processing uses labeled stages and retry, no unbounded generic spinner. Clarification uses neutral surfaces, explicit selected outline and context. Preview distinguishes document/data/edits; one confirmation action; conflicts show recovery.

### Profile, settings and onboarding
Two-column forms only when each column has room; stack on mobile. Separate profile, appearance, notifications, sync and data by 24-32px. Theme options are mutually exclusive and announced; explain system follows device. Notification label/description stay together and switch has 44px action area/associated name. Isolate reset; confirm or undo. Onboarding shows “Step n of 3”, one form group per step, one primary Next/Finish. Do not prefill personal data unless supplied by user/profile.

## 7. Motion and interaction

| Interaction | Motion | Timing |
| --- | --- | --- |
| Hover-capable button | Color/border only | 120ms ease-out |
| Press feedback | Optional scale to 0.98 | 120ms ease-out; no disabled scaling |
| Tab/day selection | Instant, optional opacity | 120ms ease-out |
| Dialog enter | Opacity + 8px movement | 180ms ease-out |
| Dialog exit | Opacity + 6px toward origin | 140ms ease-out |
| Toast | Opacity + 4px rise | 160ms ease-out |
| Progress | Only actual changing progress | Linear |
| Skeleton | Static by default | None |

Use explicit properties, never transition all. No parallax, loops, scroll-triggered decoration or stagger on frequent screens. Under prefers-reduced-motion remove travel/scale, retain instant state or brief opacity. Color/icon/text state remains after movement. Never hide actions on hover alone.

## 8. Accessibility requirements

Release requirements:
- WCAG 2.2 AA: normal text 4.5:1, large 3:1, meaningful boundaries/graphics 3:1. Measure rendered pairs in both themes.
- No color-only status/selection. Visible label/icon and programmatic state accompany color.
- Every control has an accessible name; visible labels associate with fields/switches; icon-only controls name action/object.
- Pointer actions work by keyboard. Focus visible; dialogs manage entry, containment, Escape and restoration; no traps.
- Touch targets 44x44px where practical; never below 24x24px without valid exception; avoid collisions.
- Reflow at 320px/200% zoom without lost task content or page-level horizontal scroll.
- Mobile inputs at least 16px; do not lock zoom. Sticky chrome does not cover focus/anchors.
- Scrollers are keyboard reachable, named where needed and visibly indicate overflow.
- Errors identify recovery; dynamic status is announced; long loading has meaningful text.
- Honor reduced motion and retain boundaries/focus in forced colors.
- Correct document language/direction, logical layout properties and bidi-safe mixed-direction values.

## 9. Theme behavior

Light: parchment canvas, warm white surfaces, ink text, dark olive action and pale high-contrast status fills. Dark: warm charcoal canvas, lifted warm surfaces, bone text, light sage accent and muted status fills. Use lightness steps, not shadows; avoid pure black/neon.

A token keeps the same meaning in both themes. Muted text remains readable metadata, not disabled text. Do not fade components containing meaningful text. Inputs use sunken surface and visible edge. Overlays are opaque enough for stable contrast. Suppress global transitions during a theme switch, then restore next frame. Existing theme preference owns choice; System follows OS only when selected. Test key screens in both themes.

## 10. Implementation checklist

### Foundation
- [ ] Replace old literals with semantic tokens and one .dark switching mechanism.
- [ ] Map semantic variables into Tailwind 4; no raw hue literals in components.
- [ ] Confirm local font weight coverage; add no external font dependency.
- [ ] Define spacing, role typography, radii and control heights centrally.

### Shared and product surfaces
- [ ] Constrain shell with min-width:0/minmax(0,1fr); confirm no route clips.
- [ ] Implement shared buttons, fields, badges, cards, tabs, switches, dialogs, toasts and state surfaces.
- [ ] Add visible focus, selected states, named controls, dialog focus and live announcements.
- [ ] Measure text/surface, statuses, primary action, focus ring and control border in both themes.
- [ ] Rework Home into a daily overview with fewer containers.
- [ ] Adapt timetable to seven-day, grouped-day and single-day layouts.
- [ ] Distinguish credited/physical attendance; keep Mess dishes readable.
- [ ] Specify AI processing, clarification, preview, confirmation and recovery.
- [ ] Reflow settings/auth/onboarding forms on small screens.

### Validation
- [ ] Render at 1440, 1024, 768, 390 and 320px; test 200% zoom.
- [ ] Check translation, touch, keyboard, screen-reader names, dialogs, reduced motion and forced colors.
- [ ] Validate empty/loading/error/success and AI flows with synthetic documents.
- [ ] Remeasure browser-rendered contrast after surfaces, opacity and focus are final.

## 11. Basis and status

Starting point: [SEMLY Comprehensive Design Audit](/C:/Users/mujah/Downloads/semly/SEMLY-Comprehensive-Design-Audit.md). This guide addresses its main findings: content shrink/layout rules, measured contrast-passing pairs, named switches and selected states, keyboard-accessible subject history, and fewer repeated cards.

The palette is a proposed design decision. Listed pairs were mathematically checked but have not been browser-rendered, production tested or implemented. This is a specification only; no application source, dependency or behavior was changed.

