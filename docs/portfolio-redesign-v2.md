# Portfolio redesign v2 — Implementation specification

## Purpose
Deliver a calmer, more professional, genuinely responsive portfolio. The existing refresh feels oversized and visually crowded: project cards consume too much space, the hero gives decorative initials more weight than the owner's identity, and incomplete project rows do not compose well. Preserve the existing vanilla HTML/CSS/JavaScript architecture, JSON-driven projects, filters, tabs, dialogs, links and GitHub Pages deployment.

## Identity and hero
- The primary visual identity must read exactly **MarcMeRu**. Do not use initials, abbreviated marks or an isolated “M.” as the hero identity.
- Use MarcMeRu as the large, prominent hero heading and as the smaller navigation wordmark.
- Remove the decorative giant M mark and its vertical caption. Avoid blinking decorative accents.
- Place the professional descriptor and a short, factual summary below the name, followed by restrained project/contact actions.
- Use a compact, content-led hero. Do not force a full viewport-height section; use a fluid min-height and natural content height.
- Keep the page title and Open Graph title consistent with “MarcMeRu | Software Developer”.

## Responsive design system
- Use a fluid-first system, not a collection of device-specific fixed dimensions.
- Define centralized tokens for color, spacing, typography, container width, card dimensions and radii.
- Prefer rem for text and spacing; %, fr, minmax() and max-width for layout; clamp() for fluid scales; ch for readable text measure. Reserve px for fine borders and small details.
- Use a centered container that fills available width with fluid side gutters and a sensible maximum measure.
- Avoid fixed heights for content. Use aspect-ratio for imagery and min-height only where it improves composition.
- Ensure long words, titles and tech labels wrap without widening the viewport.
- Breakpoints should respond to content pressure rather than target specific device models.

## Typography and density
- Reduce oversized headings, card titles, buttons and section spacing.
- Use a restrained typographic hierarchy: large but bounded hero name, modest section headings, readable body copy and compact metadata.
- Limit paragraph line length with ch/max-width.
- Avoid using the decorative display font for long navigation labels, descriptions or technical metadata.
- Keep normal body text comfortably readable; compact should not mean tiny.

## Project cards and grids
- Reduce card padding, image height, heading scale, tag size, border radius and excessive internal whitespace.
- Use consistent image aspect ratios and object-fit: cover; preserve source images without distortion.
- Use one shared card component and one shared layout system for Featured and All Projects.
- Use a responsive wrapping layout that centers incomplete final rows and caps each card's width. A flex-wrap layout with justify-content:center is appropriate; CSS Grid is also acceptable only if its final row is centered without brittle item-count selectors.
- Expected composition when room permits: 3 cards in a full row; 4 = 3 + 1 centered; 5 = 3 + 2 centered; 6 = 3 + 3; 7 = 3 + 3 + 1 centered.
- On narrower screens, let available width determine two columns or one column; never force a 350px minimum that causes horizontal overflow.
- Ensure hidden filtered cards do not leave gaps.
- Maintain stable card heights through natural flex layout rather than arbitrary fixed heights.
- Preserve clickable cards, keyboard activation, focus indicators, lazy image loading and descriptive alt text.

## Navigation and sections
- Keep the header compact, with MarcMeRu left and concise links right.
- The mobile menu must fit narrow viewports, remain keyboard accessible, and close after navigation.
- Reduce section padding and avoid making every section look like a huge isolated panel.
- About and education may share a two-column layout when space allows and stack naturally on narrow screens.
- Skills should use a compact responsive grid with clear category hierarchy.
- Keep contact actions visible, appropriately sized and not oversized.

## Modal and accessibility
- Keep project modal and lightbox responsive with viewport-relative max dimensions and internal scrolling for long content.
- Preserve focus restoration, Escape handling, keyboard operation and visible focus styles.
- Respect prefers-reduced-motion.
- Use semantic elements and ARIA state only where needed; ensure tab panels and buttons remain operable.

## Quality assurance
Test widths at 320, 375, 480, 768, 1024, 1280, 1440 and 1920 CSS pixels, plus 200% browser zoom.
Verify incomplete rows with 3, 4, 5, 6 and 7 cards; category filters; missing project images; long titles and tag lists; modal overflow; mobile navigation; keyboard access; reduced motion; and absence of horizontal scrolling.
Run HTML validation, JSON parsing, JavaScript syntax checks and any existing automated checks. Review the rendered result in a real browser at desktop and mobile sizes before considering the redesign fully approved.

## Scope constraints
Do not rewrite project descriptions, alter project links, remove projects, change project data schema or replace the current stack. Do not merge this pull request automatically. Treat this PR as a separately reviewable design iteration.

## Acceptance criteria
1. The most prominent text on the opening screen is exactly “MarcMeRu”.
2. No isolated M/M. abbreviation is used as the hero identity.
3. Hero and sections no longer force oversized full-screen compositions.
4. Card spacing and imagery are compact, consistent and readable.
5. Incomplete card rows are centered and card widths remain bounded.
6. Both project tabs use identical responsive card behavior.
7. No horizontal overflow from 320px to 1920px.
8. Existing project features and content remain intact.
9. CSS remains maintainable, token-driven and free of override accumulation.
10. Desktop and mobile visual QA is completed before release.
