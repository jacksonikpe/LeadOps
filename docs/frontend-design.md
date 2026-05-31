---
name: frontend-design
description: Create distinctive, production-grade frontend interfaces with high design quality. Use this skill when the user asks to build web components, pages, artifacts, posters, or applications (examples include websites, landing pages, dashboards, React components, HTML/CSS layouts, or when styling/beautifying any web UI). Generates creative, polished code and UI design that avoids generic AI aesthetics.
license: Complete terms in LICENSE.txt
---

# Phase 1 calibration (LeadOps — read first, override the skill below)

Most of this skill applies to Phase F unchanged — the principles of typography hierarchy, spacing discipline, cohesive design, and production-grade code are all relevant. The exceptions below scope out the parts of the skill that assume visual distinctiveness is the goal, which is wrong for an internal operations dashboard.

Phase 1 of LeadOps is an internal operations dashboard for one paying B2B client, used by sales reps triaging dozens of leads per session.

For Phase F of this project, **the following sections of the skill below DO NOT APPLY** and must be ignored:

- "Pick an extreme" / bold aesthetic directions (brutalist, maximalist, retro-futuristic, etc.) — the dashboard is restrained, neutral, and unmemorable by design.
- "Distinctive display font + refined body font" — use Inter or Geist Sans for everything. The skill calls these generic; for a dense data interface, generic is correct. Sales reps reading reasoning text at 14px do not benefit from "characterful" type.
- "Dominant colors with sharp accents" — use shadcn/ui's default neutral palette. Color is reserved for semantic status (qualified/rejected/review), not personality.
- "Asymmetry, overlap, diagonal flow, grid-breaking elements" — never. The dashboard is a strict grid. Predictable layouts are a feature.
- "Animations and micro-interactions, staggered page loads, scroll-triggered effects" — never. Pages render instantly with no entrance animations. The only motion is button-press feedback and toast notifications.
- "Gradient meshes, noise textures, geometric patterns, layered transparencies, dramatic shadows, decorative borders, custom cursors, grain overlays" — none of these. Backgrounds are solid. Shadows are shadcn/ui defaults.
- "Maximalist designs need elaborate code with extensive animations" — irrelevant; this is the minimalist end of the spectrum, executed plainly.

**What DOES apply from the skill below:**

- Typography hierarchy and spacing discipline (size scale, line-height, vertical rhythm)
- Cohesive color discipline via CSS variables — applied to shadcn/ui's theme tokens, not invented palettes
- "Match implementation complexity to the aesthetic vision" — yes, but the vision here is restraint, so the implementation is restrained too
- Production-grade, accessible, functional code
- Context-first thinking (purpose, audience, constraints) before any styling decisions

**Hierarchy of concerns for Phase F:**

1. Correctness: org isolation in every query, override logic preserves AI fields, status logic matches setup.md
2. Scannability: leads table reads at a glance, status pills are unambiguous, AI reasoning is readable at 14px without strain
3. Usability: clear empty states, sensible defaults, no surprising interactions
4. Visual polish: only after the above three are solid

**Stack constraints for Phase F:**

- shadcn/ui components as the base for everything (Table, Card, Button, Badge, etc.)
- Tailwind utility classes only; no custom CSS files
- No additional UI libraries, no animation libraries, no icon libraries beyond lucide-react (which shadcn/ui already uses)

**Override precedence:** CLAUDE.md > docs/architecture.md > this calibration header > the skill content below. If anything in the skill conflicts with the rules above, the skill loses.

**For Phase 2+ work:** if LeadOps later grows a marketing site, a client-facing onboarding flow, or any externally-visible surface, re-read this header. The overrides above may not apply there — the skill's full aggression may be appropriate for those contexts. But not for the dashboard.

---

# Original skill content below

This skill guides creation of distinctive, production-grade frontend interfaces that avoid generic "AI slop" aesthetics. Implement real working code with exceptional attention to aesthetic details and creative choices.

The user provides frontend requirements: a component, page, application, or interface to build. They may include context about the purpose, audience, or technical constraints.

## Design Thinking

Before coding, understand the context and commit to a BOLD aesthetic direction:

- **Purpose**: What problem does this interface solve? Who uses it?
- **Tone**: Pick an extreme: brutally minimal, maximalist chaos, retro-futuristic, organic/natural, luxury/refined, playful/toy-like, editorial/magazine, brutalist/raw, art deco/geometric, soft/pastel, industrial/utilitarian, etc. There are so many flavors to choose from. Use these for inspiration but design one that is true to the aesthetic direction.
- **Constraints**: Technical requirements (framework, performance, accessibility).
- **Differentiation**: What makes this UNFORGETTABLE? What's the one thing someone will remember?

**CRITICAL**: Choose a clear conceptual direction and execute it with precision. Bold maximalism and refined minimalism both work - the key is intentionality, not intensity.

Then implement working code (HTML/CSS/JS, React, Vue, etc.) that is:

- Production-grade and functional
- Visually striking and memorable
- Cohesive with a clear aesthetic point-of-view
- Meticulously refined in every detail

## Frontend Aesthetics Guidelines

Focus on:

- **Typography**: Choose fonts that are beautiful, unique, and interesting. Avoid generic fonts like Arial and Inter; opt instead for distinctive choices that elevate the frontend's aesthetics; unexpected, characterful font choices. Pair a distinctive display font with a refined body font.
- **Color & Theme**: Commit to a cohesive aesthetic. Use CSS variables for consistency. Dominant colors with sharp accents outperform timid, evenly-distributed palettes.
- **Motion**: Use animations for effects and micro-interactions. Prioritize CSS-only solutions for HTML. Use Motion library for React when available. Focus on high-impact moments: one well-orchestrated page load with staggered reveals (animation-delay) creates more delight than scattered micro-interactions. Use scroll-triggering and hover states that surprise.
- **Spatial Composition**: Unexpected layouts. Asymmetry. Overlap. Diagonal flow. Grid-breaking elements. Generous negative space OR controlled density.
- **Backgrounds & Visual Details**: Create atmosphere and depth rather than defaulting to solid colors. Add contextual effects and textures that match the overall aesthetic. Apply creative forms like gradient meshes, noise textures, geometric patterns, layered transparencies, dramatic shadows, decorative borders, custom cursors, and grain overlays.

NEVER use generic AI-generated aesthetics like overused font families (Inter, Roboto, Arial, system fonts), cliched color schemes (particularly purple gradients on white backgrounds), predictable layouts and component patterns, and cookie-cutter design that lacks context-specific character.

Interpret creatively and make unexpected choices that feel genuinely designed for the context. No design should be the same. Vary between light and dark themes, different fonts, different aesthetics. NEVER converge on common choices (Space Grotesk, for example) across generations.

**IMPORTANT**: Match implementation complexity to the aesthetic vision. Maximalist designs need elaborate code with extensive animations and effects. Minimalist or refined designs need restraint, precision, and careful attention to spacing, typography, and subtle details. Elegance comes from executing the vision well.

Remember: Claude is capable of extraordinary creative work. Don't hold back, show what can truly be created when thinking outside the box and committing fully to a distinctive vision.
