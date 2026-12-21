# Rizzume — UX Specification

This document defines the mobile-first user experience for Rizzume, aligned with `docs/rules.md`. Every screen follows a strict 360px-first layout, zero sign-up, single primary action, no banned copy ("AI-powered", "unlock", "elevate", "supercharge"), no emoji as icons, no sparkle icons, no glassmorphism, and no purple-blue gradients.

---

## Global Principles & Controls

### Under-60-Second Time Budget (No Sign-Up)

| Step | Target Time | Cumulative | Friction Removed |
| --- | --- | --- | --- |
| Landing | 5 s | 5 s | Above-the-fold proof + single start button |
| 18+ & consent check | 5 s | 10 s | Inline sheet or compact step, one tap to confirm |
| Upload (PDF/DOCX) or paste text | 15 s | 25 s | Drag/pick/paste immediately; no account gate |
| Pick role & experience level | 8 s | 33 s | Tap-friendly chips + optional custom role input |
| Loading / review generation | 10–18 s | 43–51 s | Real progress stages, zero dead spinner |
| Score reveal | 2 s | 45–53 s | Immediate animated score on arrival |

**Total target:** 45–55 seconds on a mid-range phone over 4G. No login, email prompt, or multi-field profile before the score.

### Plain Mode Toggle (Global)

- **Purpose:** Switches all UI copy, roasts, feedback labels, quiz prompts, rewards, and share card text between **Gen Z** (default: playful, warm, max one slang term per sentence) and **Plain** (direct, clear, zero slang or memes).
- **Placement:** Persistent top header bar on every screen as a compact segmented switch or labelled toggle button (`Plain mode` / `Gen Z`), minimum 44×44px touch target, with `aria-pressed` state.
- **Behavior:** Switching takes effect immediately on the current screen with zero page reload and no loss of uploaded resume, score, or quiz progress. All copy pairs live in a single copy file.
- **Storage:** Only the mode preference (`genz` or `plain`) may be stored in `localStorage`. Resume text, scores, and quiz answers stay in memory only and are never logged or stored.
- **Share card:** Respects the active mode when previewed and exported so users choose whether to share the Gen Z roast line or the Plain summary.

### Accessibility & Motion Baseline

- Touch targets at least 44×44px; primary buttons full width and 48–52px tall at 360px.
- Semantic HTML (`<main>`, `<header>`, `<nav>`, `<button>`, `<fieldset>`, `<legend>`).
- Only `transform` and `opacity` animated; animations lazy-loaded and disabled or reduced when `prefers-reduced-motion: reduce` is active.
- Custom monochrome line icons (Lucide, excluding sparkles) — never emoji as icons.
- Single clear progress indicator across setup screens (Steps 1–3) so users always know how close they are to their score.

### Global Navigation Shell at 360px

- **Top bar (56px height):** Left: compact wordmark (`Rizzume`). Right: Plain mode toggle. During post-score screens, a compact back button sits left of the wordmark or replaces the wordmark label.
- **Main container:** Full width with `16px` horizontal padding (`328px` content column), single-column vertical flow, zero horizontal overflow.
- **Sticky bottom action bar (optional per screen):** Anchors the single primary action within thumb reach with safe-area bottom padding (`env(safe-area-inset-bottom)`).

---

## Screen-by-Screen Specification

### 1. Landing

- **Goal:** Communicate what Rizzume does in one glance (specific resume feedback + interview practice) and get the user started immediately with zero sign-up.
- **One primary action:** `Review my resume` (navigates to 18+ & consent check).
- **Content:**
  - Left-aligned editorial headline (Gen Z vs. Plain) stating the benefit plainly — no centred hero with three feature cards, no stock illustrations.
  - Concrete before/after sample snippet rendered as a styled resume card showing one real line roast paired with its concrete fix (so value is visible instantly).
  - Three compact plain-text reassurance lines: no sign-up, resume never stored or logged, score in under 60 seconds.
  - Subtle secondary text link to jump straight to sample preview or see privacy details inline (disclosure, not a blocking modal).
- **Empty state:** N/A (landing always displays static copy and built-in sample card).
- **Loading state:** Initial HTML paints immediately (LCP < 2.5s); non-critical animation module lazy-loads after paint. No skeleton or splash screen.
- **Error state:** If JavaScript hydration or network check fails, a plain inline notice appears below the CTA with a retry button. Copy explains what failed without technical codes.
- **Layout at 360px:**
  - `56px` top bar (wordmark + Plain mode toggle).
  - Left-aligned H1 (`32px`, tight line-height) + 1–2 line subhead (`16px`).
  - Stacked resume sample card (`328px` wide) showing a crisp typographic "Before" line and "Fix" line.
  - Compact reassurance row (stack or 2-line wrap, monochrome check/shield icons).
  - Sticky bottom primary button (`328×52px`) directly in thumb zone, leaving content breathable above.

---

### 2. 18+ and Consent Check

- **Goal:** Confirm the user is 18 or older and obtains clear consent to process their resume text temporarily for this session before any file leaves the device.
- **One primary action:** `Continue to upload` (enabled only once both checkboxes are ticked).
- **Content:**
  - Short, honest heading explaining the check.
  - Checkbox 1: `I confirm I am 18 or older.`
  - Checkbox 2: `I agree to send my resume text once to generate my review and interview practice. Rizzume does not store or log it.`
  - Expandable inline link: `How we handle your resume` (opens a short `<details>` block covering: server-side processing only, no database, treated strictly as data, deleted from memory on refresh/close).
  - Helper text when disabled indicating what remains to tick.
- **Empty state:** Both checkboxes start unchecked; primary button is visibly disabled (high-contrast muted state, not invisible) with a one-line prompt.
- **Loading state:** Instant client-side state update; no spinner needed. Transition animates with `opacity` and subtle `transform` (`translateY`).
- **Error state:** If the user taps `Continue to upload` before ticking both boxes (or if under-18 option is shown/selected via a `I'm under 18` link), show a warm, non-judgmental inline message explaining Rizzume is for job seekers 18+ and keep the button disabled. No browser `alert()`.
- **Layout at 360px:**
  - Step label (`Step 1 of 3`) + slim progress bar at top of content.
  - Heading + concise 2-line privacy summary.
  - Two large tappable label rows (`min-height: 56px`, generous border, clear checked indicator) stacked with `12px` gap.
  - `<details>` privacy disclosure below.
  - Sticky bottom bar with `Continue to upload` full-width button.

---

### 3. Upload Resume (PDF or DOCX) or Paste Text

- **Goal:** Capture readable resume text with the lowest possible friction on both mobile phones (often no PDF handy) and desktop.
- **One primary action:** `Next: Pick target role` (enabled once valid text or parsed file content is ready).
- **Content:**
  - Mode tabs: `Upload file` and `Paste text` (default to `Upload file`, with a prominent one-tap switch right beside it — on mobile, paste text is a primary peer, not a hidden link).
  - **Upload panel:** Large dashed drop/tap zone accepting `.pdf` and `.docx` up to a clear size limit (e.g., 5 MB), showing accepted formats and size limit upfront.
  - **Paste panel:** Multi-line `<textarea>` with a plain label, character counter, and quick `Clear` button when populated.
  - Once loaded (file or paste): compact confirmation card showing filename (or `Pasted resume`), word count, and a `Replace` / `Remove` button — **never auto-dumping raw text into view unless the user opens a preview toggle**.
  - Subtle secondary helper: `No resume handy? Try a sample resume` so curious first-time users can test the flow in one tap.
- **Empty state:** Empty upload target showing a monochrome upload icon, accepted formats (`PDF or DOCX, max 5 MB`), and an invitation to switch to `Paste text` or try a sample. Empty textarea shows realistic placeholder formatting (without personal data).
- **Loading state:** While extracting text from a PDF or DOCX client-side, the drop zone shows an inline progress label (`Reading your PDF...`) and disables the primary button so double-submits cannot happen.
- **Error state:** Clear, specific inline banner directly below the input for:
  - Unsupported file type (`.jpg`, `.png`, `.pages`, `.doc`): prompt to export as PDF/DOCX or paste text.
  - File too large (> 5 MB): state limit and suggest pasting text.
  - Scanned/image-only PDF or empty text extracted: warm message explaining no selectable text was found, with a direct button to switch to `Paste text`.
  - Corrupted/password-protected file: prompt to remove password or paste text.
  - Too short pasted text (e.g., under 50 characters): explain a full resume is needed for a fair score.
- **Layout at 360px:**
  - Step label (`Step 2 of 3`) + progress bar.
  - Two-column segmented tab bar (`Upload file` | `Paste text`, each `44px` tall).
  - Upload zone (`min-height: 180px`, `328px` wide) or `<textarea>` (`min-height: 200px`).
  - Inline error/status box directly underneath (prevents layout jump by reserving space or smooth collapse).
  - Sample resume text button below the card.
  - Sticky bottom primary button (`Next: Pick target role`).

---

### 4. Pick Target Role and Experience Level

- **Goal:** Give the reviewer just enough context to make scores, roasts, fixes, and interview questions specific — in under 8 seconds.
- **One primary action:** `Score my resume` (submits the resume text + role + level to the server).
- **Content:**
  - **Target role section:** Quick-select chip grid of common entry/early/mid roles (e.g., Software Engineer, Product Manager, Data Analyst, Designer, Marketing, Operations, Sales, Finance) plus a crisp text input (`Other role`) for anything custom. Selecting a chip fills the role cleanly; typing clears the chip selection.
  - **Experience level section:** Single-select radio cards with clear definitions (no jargon):
    - `Student / Intern` (0 years, coursework or projects)
    - `Fresher / Entry` (0–1 year)
    - `Early career` (1–3 years)
    - `Mid-level` (3–6 years)
    - `Senior+` (6+ years)
  - Optional one-line reminder that resume text is treated as data only and never stored.
- **Empty state:** Neither role nor experience level is pre-selected by force (or if user returns from error, previous selections are preserved). Helper text gently names whichever field is still missing.
- **Loading state:** On tap of `Score my resume`, button switches to a disabled pressed state (`Sending...`) while transitioning immediately to the Loading screen so perceived response stays under 200ms (INP).
- **Error state:** Inline validation message above the missing field if submitted without a role or experience level. If role text is overly long or contains invalid input, show a short correction hint.
- **Layout at 360px:**
  - Step label (`Step 3 of 3`) + full progress bar.
  - Compact role chip wrap (2 chips per row where short, generous `44px` height, `8px` gap) + full-width `Other role` text input directly beneath.
  - Experience level stacked as 5 compact single-row radio cards (`min-height: 48px`).
  - Sticky bottom `Score my resume` button.

---

### 5. Loading

- **Goal:** Hold attention calmly while the server scores the resume and prepares the review, making wait time feel short, honest, and transparent.
- **One primary action:** `Cancel review` (subtle secondary/quiet action if taking longer than expected; no forward primary button exists while loading).
- **Content:**
  - Rotating real-feeling stage checklist (not fake random percentages):
    1. `Reading sections and skills`
    2. `Scoring clarity, impact, and structure`
    3. `Writing concrete fixes`
    4. `Preparing interview practice`
  - Animated monochrome progress bar / pulsing line using only `transform: scaleX(...)` and `opacity`.
  - One rotating tip per stage (respects Gen Z vs. Plain mode — warm, never sarcastic about wait time).
- **Empty state:** N/A (only entered with valid resume payload in memory).
- **Loading state:** Active stage uses a crisp indicator icon; completed stages show a monochrome check. After 15 seconds, a calm reassurance line appears (`Longer resumes take a few extra seconds`).
- **Error state:** If the request times out (> 30s), drops offline, returns a 429 rate-limit, or fails Zod validation on the response:
  - Replace the checklist with an error card stating what happened in plain language (never raw stack traces or JSON errors).
  - Show a primary `Try again` button (resends in-memory payload without re-uploading) and a secondary `Edit resume` button.
- **Layout at 360px:**
  - Vertically balanced single column (`padding: 24px 16px`), preventing jump when stage lines update (`min-height` reserved for the rotating tip).
  - Simple horizontal progress rail (`4px` height).
  - 4 stacked stage rows (`min-height: 40px` each).
  - Quiet `Cancel` link anchored at bottom once active.

---

### 6. Score Reveal

- **Goal:** Deliver the emotional payoff fast — show the overall score, category breakdown, and one punchy roast + immediate fix headline so users feel seen and motivated to improve.
- **One primary action:** `See my fix list` (scrolls/navigates to Fix List).
- **Content:**
  - **Overall score badge:** Large tabular number (e.g., `74 / 100`) with a crisp verdict tier label (Gen Z vs. Plain, e.g., `Solid draft, needs receipts` vs. `Good foundation, needs measurable results`).
  - **Headline roast + immediate pairing:** One playful, warm, resume-focused line paired immediately with a one-sentence concrete direction (never roasting the person, name, college, gaps, or identity).
  - **Sub-score bars (4 categories):** Impact & Numbers, Clarity & Readability, Role Match, Structure & ATS Hygiene — each with score out of 25 (or 100) and a crisp bar animated via `transform: scaleX`.
  - **Top 3 detected skills** rendered as clean neutral tags (tappable later in quiz/next skills).
  - Secondary text links beneath primary CTA: `Jump to interview quiz` and `Edit resume`.
- **Empty state:** If a malformed URL or refresh lands here with no score in memory, show a friendly state (`Your review isn't saved after refresh`) with a single button back to `Upload resume`.
- **Loading state:** Arrives once data is ready; score counter animates quickly via CSS/Motion `opacity` + `transform` (skipped cleanly under `prefers-reduced-motion`). No layout shift — final box dimensions are reserved before animation starts.
- **Error state:** If partial optional fields are missing, degrade gracefully (hide empty sub-score card rather than crashing) and show a quiet notice if retrying could restore full detail.
- **Layout at 360px:**
  - Compact top summary block: big tabular score (`56px`) centered left alongside tier label and target role pill-free tag (flat rectangular badge).
  - Roast + Fix paired callout card with a sharp left accent border (`3px`).
  - 4 stacked sub-score rows with thin horizontal progress rails (`6px`).
  - Detected skills wrap nicely in 1–2 rows.
  - Sticky bottom primary button (`See my fix list`).

---

### 7. Fix List

- **Goal:** Turn the score into actionable, line-by-line edits the user can copy, check off, and apply right away.
- **One primary action:** `Start interview quiz` (moves forward once user has reviewed fixes; accessible at any time from the sticky bar).
- **Content:**
  - Compact progress tracker at top: `X of Y fixes reviewed` + estimated score lift summary (conservative plain note, e.g., `Fixing these targets Impact and Clarity`).
  - Ordered list of fix cards (highest impact first, grouped or tagged by Priority: `High`, `Medium`, `Quick win`).
  - **Each fix card contains:**
    - Section label (e.g., `Summary`, `Experience bullet`, `Skills`, `Formatting`).
    - Roast line (Gen Z mode) or direct issue statement (Plain mode).
    - Concrete fix explanation (always paired immediately after the roast).
    - `Before` snippet (quoted from resume) and suggested `After` rewrite with placeholder brackets like `[X%]` when metrics are unknown — never fabricating numbers.
    - `Copy rewrite` button (shows brief `Copied` confirmation) and `Mark done` checkbox toggle.
  - Filter row: `All`, `High priority`, `Done` (simple text underline tabs, not noisy pills).
- **Empty state:** If a resume somehow scores near-perfect with zero major fixes, show a positive state highlighting 1–2 optional polish suggestions and direct access to `Start interview quiz`.
- **Loading state:** Instant client-side render from already-fetched review payload. Filtering/checking items updates immediately with smooth `transform`/`opacity` feedback.
- **Error state:** If clipboard copy fails (unsupported browser context), show an inline selected text box with `Press and hold to copy` rather than failing silently.
- **Layout at 360px:**
  - Review counter + horizontal underline filter tabs (`All` | `High` | `Done`, horizontal scroll-safe within `328px`).
  - Single-column stack of fix cards (`12px` vertical gap, `16px` internal padding).
  - `Before` and `After` stacked vertically inside each card (never cramped side-by-side at 360px).
  - Card footer row: `Copy rewrite` (secondary button, `44px` tall) + `Mark done` toggle (`44px` tall).
  - Sticky bottom primary button (`Start interview quiz`).

---

### 8. Interview Quiz

- **Goal:** Run short, practical interview practice tailored directly to the skills found on the user's resume so they build confidence before real interviews.
- **One primary action:** Changes per state cleanly — `Submit answer` while answering, then `Next question` (or `See my rewards` on the final question).
- **Content:**
  - Question progress indicator (`Question 1 of 5`) + skill tag being tested (e.g., `Testing: SQL`).
  - Question prompt tailored to the target role, experience level, and extracted resume skill.
  - Answer mode: **3–4 multiple-choice options** for rapid mobile play OR optional **short free-text response** tab (`Type my answer`) so users can practice phrasing out loud/in writing. (Defaulting to quick-choice keeps completion high on a phone.)
  - Instant per-question feedback block appearing right after submission:
    - Verdict (`Nailed it` / `Close` / `Needs work` in Gen Z, or `Strong answer` / `Partial` / `Needs work` in Plain).
    - Specific explanation of *why* the answer works or misses.
    - Concrete one-sentence sample answer tip.
- **Empty state:** If no resume skills were extracted, fall back to general role-specific behavioral/fundamentals questions and note it plainly (`Using core [Role] questions`).
- **Loading state:** If free-text answers are graded server-side, show inline button state (`Checking answer...`) and lock inputs during request. Multiple-choice grading is instant client-side.
- **Error state:** If a free-text grading call fails or times out, show an inline retry option plus a button to reveal the model answer tips immediately so the user is never stuck.
- **Layout at 360px:**
  - Question counter + slim progress rail.
  - Skill/question type flat label above the question heading (`20px`, generous line-height).
  - Answer options stacked vertically (`min-height: 52px`, `10px` gap, clear left letter indicator `A`, `B`, `C`, `D` — no emoji).
  - Feedback block slides/fades in below choices before the sticky bottom button changes to `Next question`.
  - Free-text mode provides a `min-height: 120px` textarea with a short word-count cue.

---

### 9. Rewards

- **Goal:** Celebrate real effort (completing the review, checking off fixes, finishing the quiz) with playful, specific badges and streak/session points — without hollow dark patterns or fabricated prizes.
- **One primary action:** `See skills to learn next`.
- **Content:**
  - Session summary header: Quiz score (`4 / 5`), fixes reviewed (`3 / 6`), and total session points earned.
  - **Earned badge cards (1–3 crisp monochrome-icon geometric badges):** e.g., `Receipts Ready` / `Clear Metrics` (checked off fixes), `Interview Warmed Up` (completed quiz), `First Roast Survived` / `Review Complete` (reached score). Each badge includes one concrete sentence about *what the user actually did*.
  - Locked/next milestone shown subtly (only if achievable inside the current session, e.g., `Mark 2 more fixes done to earn this badge`) — zero fake accounts or paywalls.
  - Respects Gen Z vs. Plain mode copy.
- **Empty state:** If the user skips straight to Rewards with 0 quiz answers and 0 fixes checked, show the completion badge for getting their resume scored plus two clear jump-back links (`Review fixes`, `Take quiz`).
- **Loading state:** Instant client-side calculation from session state; badge entrance animates with `transform: scale/translateY` and `opacity` (skipped under `prefers-reduced-motion`).
- **Error state:** N/A (purely deterministic client calculation). If session state was cleared by a refresh, show the standard session-reset recovery card linking to `Upload resume`.
- **Layout at 360px:**
  - Summary metrics strip (3 compact columns: `Score`, `Fixes`, `Quiz`).
  - Earned badges stacked as clean horizontal cards (`icon box 48×48` + title + 1-line reason).
  - Quiet secondary `Back to fixes` link.
  - Sticky bottom primary button (`See skills to learn next`).

---

### 10. Skills to Learn Next

- **Goal:** Close the loop with 3–5 realistic, role-relevant skills missing or weak on the resume, each paired with a concrete first action so the user knows what to study this week.
- **One primary action:** `Create share card`.
- **Content:**
  - Concise heading tied to the target role (e.g., `Next skills for Data Analyst`).
  - 3–5 skill recommendation cards, each containing:
    - Skill name + priority label (`Core gap`, `Nice to have`, `Differentiator`).
    - Why it matters for the target role (1 sentence, specific).
    - One concrete 15–30 minute starter action (e.g., `Build one small pivot-table report answering a sales question and add the takeaway line to your projects section`).
    - `Save to my list` / `Got it` check toggle (in-memory only, lets users leave with a short checklist; optional `Copy checklist` button).
- **Empty state:** If the resume already covers core role skills, present 2–3 advanced/adjacent differentiator skills so the screen stays genuinely useful.
- **Loading state:** Instant render from the initial review payload (no extra wait).
- **Error state:** If skill gaps were omitted from a degraded response, display an inline note and a `Refresh suggestions` button (or clean fallback link straight to `Create share card`).
- **Layout at 360px:**
  - Single-column list of 3–5 skill cards (`12px` gap).
  - Each card uses clear typographic hierarchy: priority tag, bold skill title, 1-sentence reason, subtle divider, starter action, and `Copy checklist` / check toggle.
  - Sticky bottom primary button (`Create share card`).

---

### 11. Share Card

- **Goal:** Give users a clean, screenshot- and download-ready summary card they are genuinely proud to share — containing **zero personal information** from their resume (no name, email, phone, company, or college).
- **One primary action:** `Download card image`.
- **Content:**
  - Live preview of the shareable graphic (`4:5` portrait ratio, crisp high-contrast flat editorial style — no purple-blue gradients, no glassmorphism, no emoji spam).
  - **Card displays only:** `Rizzume` wordmark, target role, score (`74 / 100`), tier verdict, 1 short roast/summary line (switches automatically with the active Plain mode toggle), top earned badge name, and a concise prompt to try it.
  - Explicit privacy badge/caption below preview: `No name, email, or resume text appears on this card.`
  - Secondary actions (visually quieter): `Copy share text` and `Start a new review` (resets in-memory state cleanly).
  - Toggle directly above/below preview: `Gen Z` / `Plain` (syncs with global Plain mode toggle).
- **Empty state:** If accessed with no score in memory (e.g., after page reload), display the reset notice with `Upload resume`.
- **Loading state:** While generating the PNG canvas download on device, button switches to `Preparing image...` for a moment (`transform`/`opacity` safe, disabled against double tap).
- **Error state:** If canvas/image download is blocked by a mobile in-app browser, display an inline fallback message (`Press and hold the card above, or take a screenshot to save`) and keep `Copy share text` prominent.
- **Layout at 360px:**
  - Share card preview centered at `296px–328px` width (`4:5` aspect ratio) so the entire card fits cleanly above the sticky CTA on most phones.
  - Privacy note (`12px`) right below the preview.
  - Compact style/mode toggle row.
  - Secondary text actions (`Copy share text`, `Start a new review`) stacked or side-by-side cleanly (`44px` height).
  - Sticky bottom primary button (`Download card image`).

---

## Likely Drop-Off Points & Fixes

| Drop-Off Point | Why Users Leave | Concrete UX Fix |
| --- | --- | --- |
| **Landing → Consent** | Distrust of handing a resume to an unknown site; fear of spam or account walls. | Lead with an honest sample roast + fix, state "no sign-up, never stored or logged" right above the button, keep consent to 2 plain checkboxes with expandable privacy details. |
| **Consent → Upload (mobile)** | Many phone users do not have a PDF/DOCX saved locally, or get stuck in file pickers. | Make `Paste text` a co-equal tab right next to `Upload file` (not a tiny link), add a one-tap `Try a sample resume` option, and explain accepted formats/size limits before selection. |
| **Upload → Failed Parse** | Scanned image PDFs, `.pages` files, or password-locked PDFs produce blank text and dead-end frustration. | Detect empty/scanned extraction immediately, explain *why* in warm plain words, and place a single `Switch to Paste text` button directly inside the error box. |
| **Pick Role & Level** | Over-engineered dropdowns or long forms kill the under-60-second promise. | Limit to 2 inputs (role chips + optional text field, and 5 single-tap experience cards). Never ask for industry, location, salary, or job link in v1. |
| **Loading Screen (>10s)** | Silent spinners feel broken on mobile connections; users hit back or close the tab. | Transition instantly (<200ms), show honest stage-by-stage checklist updates, add a calm reassurance message after 15s, and preserve in-memory payload for instant one-tap retry on error. |
| **Score Reveal (Tone Mismatch)** | Some users want humor; others feel anxious about job hunting and hate slang or memes. | Provide a persistent, zero-reload `Plain mode` toggle on every screen, cap slang to one term per sentence, roast only the resume, and pair every roast immediately with a concrete fix. |
| **Fix List (Wall of Text)** | Long AI critiques overwhelm phone screens and feel too hard to apply. | Break fixes into scannable cards with `Before`, `After` rewrite, one-tap `Copy rewrite`, `Mark done` progress counter, and a `High priority` filter. |
| **Interview Quiz (Typing Fatigue)** | Open-ended text boxes feel like homework on a 360px keyboard. | Default to quick multiple-choice questions built from the resume's skills; offer `Type my answer` only as an optional toggle. Keep quizzes short (5 questions max). |
| **Share Card (Privacy Fear)** | Job seekers refuse to post anything online that could expose personal info or embarrass them with an employer. | Guarantee zero personal info on the card, state that plainly right below the preview, and let users switch the card line between Gen Z and Plain mode before downloading. |
| **Page Refresh / Back Navigation** | No database means refreshing wipes the review unexpectedly. | Keep navigation in-app cleanly between post-score screens without clearing state; show a gentle warning only if clicking `Start a new review` (or use a 2-step inline confirm) and a calm recovery screen after refresh. |

---

## Acceptance Checklist for Design & Implementation

- [ ] A new user can go from Landing to Score Reveal in under 60 seconds with no login or email.
- [ ] Every screen works cleanly at 360px width with zero horizontal scrolling and all touch targets >= 44×44px.
- [ ] Every screen defines empty, loading, and error states (no silent failures, no browser `alert()`).
- [ ] Plain mode toggle is visible on every screen, swaps 100% of copy between Gen Z and Plain from a single copy file, and preserves state.
- [ ] Resume text is never logged, stored, or rendered on the share card.
- [ ] Zero banned words ("AI-powered", "unlock", "elevate", "supercharge"), zero sparkle icons, zero emoji as icons, zero purple-blue gradients, zero glassmorphism, zero centred hero with three feature cards, and zero stock illustrations.
- [ ] Animations use only `transform` and `opacity`, lazy-load cleanly, and honor `prefers-reduced-motion`.
