# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary: high-school and college students who use The Human Text to make AI-assisted drafts sound natural and in their own voice. They arrive with a block of text, pick the voice that fits them, rewrite it, and copy the result back into their work.

Secondary: Arabic-speaking students, who get a full Arabic (Modern Standard Arabic, RTL) mode.

## Product Purpose

The Human Text turns AI-generated text into natural, human-sounding writing that keeps the original meaning, facts, names, numbers, quotes, length and paragraph structure. Success means a student pastes a draft, gets back text that sounds like a real person in the voice they chose, and comes back or subscribes once their free words run out.

## Positioning

An all-in-one writing toolkit for students: a humanizer, an AI detector and a citation formatter in one place, with one shared word balance. Competitors mostly offer just one of these tools.

## Operating Context

- Students paste text copied from an AI chat or a document, then copy the result back into their assignment.
- Each session is short and task-focused: paste → choose a style → humanize → copy.
- Supports English and Arabic. Switching language changes the text direction and the set of available styles.

## Capabilities and Constraints

- **Humanizer (live):** English styles: Normal, Formal, Student, Writer, Old style, Southern. Arabic has a single MSA style. Long inputs are split into chunks and rewritten in parallel.
- **AI detection and citation formatting (planned, both confirmed):** future design must leave room for a three-tool product. Settings already have `detectEnabled` and `citeEnabled` flags.
- **Word-based metering:** guests get 60 free words (tracked by cookie and IP). Signing in with Google adds a 90-word signup bonus. Free users can send up to 1,000 words per request. Trial and Pro users can send up to 3,000 per request.
- **Plans:** Free; 3-day trial at $1.99 (3,000 words); Pro at $9.99/month (20,000 words/month). Trial users can upgrade to Pro early. Billing is handled by Stripe Checkout and the Stripe customer portal.
- **Redeemable codes** add bonus words.
- **Admin panel** (`/admin`): stats, codes, users, settings, including a kill switch for each tool and a daily cap on AI spend.
- **Privacy:** usage logs store counts only, never the user's text.
- **Error copy promises** "Your words were not charged" when a rewrite fails (words are refunded).
- **Stack:** Next.js 16, React 19, Convex, Better Auth (Google), Stripe, Tailwind 4.

## Brand Commitments

- Name: **The Human Text** / **النص البشري**.
- English-first: English is the default and main experience. Arabic is an important, fully supported second language, including proper RTL.
- Pricing copy must stay explicit and honest (trial fee, renewal price, "Cancel anytime").

## Evidence on Hand

- No testimonials, usage numbers, detector-bypass claims or press exist. Do not make them up.
- No logo or brand assets yet (`public/` holds only Next.js starter SVGs).

## Product Principles

1. **Paste to copy, fast.** The core loop is short. Nothing should get in the way of paste → humanize → copy.
2. **Honest about cost.** Word balances, limits and prices are always visible and plain. No surprise charges.
3. **One toolkit, one balance.** New tools join a single coherent product; they shouldn't feel bolted on.
4. **Bilingual for real.** Arabic is a first-class mode with correct RTL, not a translated afterthought.

## Accessibility & Inclusion

- Must work correctly in both LTR and RTL.
- No specific standard has been set yet. Treat WCAG 2.2 AA as the working baseline (open decision).
