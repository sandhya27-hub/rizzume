export type VoiceMode = 'genz' | 'plain';

export interface VoiceCopy {
  genz: string;
  plain: string;
}

/**
 * Single source of truth for all UI copy in Rizzume.
 * Rules enforced:
 * - Both Gen Z and Plain versions for every visible string.
 * - Max one slang term per sentence in Gen Z mode.
 * - Roast the resume, never the person.
 * - Every roast is paired with a concrete fix.
 * - Zero banned words ("AI-powered", "unlock", "elevate", "supercharge").
 */
export const COPY = {
  brand: {
    genz: 'Rizzume',
    plain: 'Rizzume',
  },
  nav: {
    landing: { genz: 'Landing concepts', plain: 'Landing concepts' },
    styleguide: { genz: 'Styleguide', plain: 'Styleguide' },
    plainToggleLabel: { genz: 'Plain mode', plain: 'Plain mode' },
    plainToggleActive: { genz: 'Gen Z voice is on', plain: 'Plain mode is on' },
    soundOff: { genz: 'Sound off', plain: 'Sound off' },
    soundOn: { genz: 'Sound on', plain: 'Sound on' },
    signIn: { genz: 'Sign in', plain: 'Sign in' },
    account: { genz: 'Account', plain: 'Account' },
  },
  directionBar: {
    label: { genz: 'Pick a landing direction', plain: 'Choose a landing layout' },
    optionA: { genz: 'Direction A', plain: 'Direction A' },
    optionB: { genz: 'Direction B', plain: 'Direction B' },
    sideBySide: { genz: 'Compare both', plain: 'Compare both' },
    openStyleguide: { genz: 'Open styleguide', plain: 'Open styleguide' },
    previewNote: {
      genz: 'Pick A or B before we build the other 10 screens.',
      plain: 'Select Direction A or B before we build the remaining screens.',
    },
  },
  sampleResume: {
    role: { genz: 'Target: Product Analyst', plain: 'Target: Product Analyst' },
    beforeLabel: { genz: 'On the resume', plain: 'Original bullet' },
    beforeText: {
      genz: '"Worked on dashboards and helped the team make better decisions."',
      plain: '"Worked on dashboards and helped the team make better decisions."',
    },
    roastLabel: { genz: 'The roast', plain: 'What is weak' },
    roastText: {
      genz: 'That bullet is pure filler, no receipts in sight.',
      plain: 'This bullet is too vague and shows no measurable result.',
    },
    fixLabel: { genz: 'The fix', plain: 'Suggested rewrite' },
    fixText: {
      genz: '"Built [3] weekly SQL dashboards tracking [funnel drop-off], cutting review time by [X%]."',
      plain: '"Built [3] weekly SQL dashboards tracking [funnel drop-off], cutting review time by [X%]."',
    },
    scoreLabel: { genz: 'Sample score', plain: 'Sample score' },
  },
  directionA: {
    kicker: { genz: 'Issue 01 · Free resume check', plain: 'Free resume review · Ages 18+' },
    headline: {
      genz: 'Your resume gets roasted. Then fixed.',
      plain: 'Honest resume feedback. Ready-to-use fixes.',
    },
    underlineWord: { genz: 'Then fixed.', plain: 'Ready-to-use fixes.' },
    subhead: {
      genz: 'Score your PDF or pasted text in under 60 seconds after a quick Google sign-in.',
      plain: 'Sign in with Google for a scored review, line-by-line fixes, and interview practice in under 60 seconds.',
    },
    cta: { genz: 'Review my resume', plain: 'Review my resume' },
    trust1: { genz: 'Quick Google sign-in', plain: 'Quick Google sign-in' },
    trust2: { genz: 'Never stored or logged', plain: 'Never stored or logged' },
    trust3: { genz: 'Score in under 60s', plain: 'Score in under 60 seconds' },
    privacyLink: { genz: 'How your file stays private', plain: 'How your file stays private' },
    privacyDetail: {
      genz: 'Your resume goes straight to our server once for the review and clears from memory when you close or refresh.',
      plain: 'Your resume text is sent once to our server to produce the review and is not saved to any database or log.',
    },
    designNote: {
      genz: 'Single-column cut-paste poster. Headline left, tilted sticker energy, taped proof card below.',
      plain: 'Single-column layout with left-aligned headline and a taped before-and-after example card.',
    },
  },
  directionB: {
    kicker: { genz: '18+ resume clinic · Sign in required', plain: 'Resume clinic · Ages 18+' },
    headline: {
      genz: 'Stop sending mid resumes to good jobs.',
      plain: 'Fix weak resume bullets before you apply.',
    },
    subhead: {
      genz: 'Upload your resume, take a warm roast, leave with sharper bullets and quiz reps.',
      plain: 'Upload a PDF or DOCX, see your score breakdown, copy better bullets, and practice interviews.',
    },
    cta: { genz: 'Get my score now', plain: 'Get my score now' },
    stampLine: { genz: '60s score · zero storage', plain: 'Under 60 seconds · not stored' },
    stripTitle: { genz: 'What lands in one pass', plain: 'Included in your review' },
    strip1: { genz: 'Score out of 100', plain: 'Score out of 100' },
    strip2: { genz: 'Copy-ready bullet fixes', plain: 'Editable bullet rewrites' },
    strip3: { genz: '5-question skill quiz', plain: '5-question skill quiz' },
    designNote: {
      genz: 'Split-offset dossier like a sticker-covered laptop lid next to a ruled notebook slip.',
      plain: 'Two-part offset layout pairing the headline block with a ruled notebook example slip.',
    },
  },
  toasts: {
    ctaPreview: {
      genz: 'Nice pick. Screens 2 to 11 come next once you lock a direction.',
      plain: 'Preview action noted. The remaining screens will be built after you choose a layout.',
    },
    sampleCopy: {
      genz: 'Rewrite copied to your clipboard.',
      plain: 'Suggested rewrite copied to clipboard.',
    },
    flickReset: {
      genz: 'Fresh stack dealt.',
      plain: 'Card stack reset.',
    },
    motionNote: {
      genz: 'Toast fired. Hard shadow, fast exit.',
      plain: 'Example notification shown.',
    },
  },
  styleguide: {
    title: { genz: 'Rizzume Zine Kit', plain: 'Rizzume Design System' },
    subtitle: {
      genz: 'Photocopied paper meets sticker-covered laptop. Built straight for WCAG AA legibility.',
      plain: 'Core color tokens, typography, components, motion patterns, and placeholder sticker slots.',
    },
    backToLanding: { genz: 'Back to landing concepts', plain: 'Back to landing concepts' },
    sections: {
      colors: { genz: 'Palette & contrast', plain: 'Colors & WCAG AA contrast' },
      type: { genz: 'Type scale', plain: 'Typography' },
      buttons: { genz: 'Buttons', plain: 'Buttons' },
      cards: { genz: 'Cards, tape & underlines', plain: 'Cards, tape & underlines' },
      stickers: { genz: 'Swappable stickers', plain: 'Placeholder stickers' },
      stickersHint: {
        genz: 'Drop your own art into public/stickers/ with matching pixel sizes.',
        plain: 'Replace any file in public/stickers/ using the same dimensions shown below.',
      },
      progress: { genz: 'Progress bar & score count-up', plain: 'Progress bar & score counter' },
      badges: { genz: 'Badges', plain: 'Badges' },
      motion: { genz: 'Motion: slap, count, flick', plain: 'Motion demos' },
      toast: { genz: 'Toast alerts', plain: 'Toast notifications' },
    },
    buttons: {
      primary: { genz: 'Primary action', plain: 'Primary action' },
      lime: { genz: 'Apply fix', plain: 'Apply fix' },
      cobalt: { genz: 'Start quiz', plain: 'Start quiz' },
      secondary: { genz: 'Copy rewrite', plain: 'Copy rewrite' },
      ghost: { genz: 'Skip for now', plain: 'Skip for now' },
      disabled: { genz: 'Locked state', plain: 'Disabled state' },
    },
    motion: {
      replaySlap: { genz: 'Slap stickers again', plain: 'Replay sticker entrance' },
      replayScore: { genz: 'Count score up', plain: 'Replay score count' },
      flickAction: { genz: 'Flick top card', plain: 'Dismiss top card' },
      resetDeck: { genz: 'Reset deck', plain: 'Reset cards' },
      triggerToastLime: { genz: 'Fire lime toast', plain: 'Show success toast' },
      triggerToastTomato: { genz: 'Fire tomato toast', plain: 'Show error toast' },
      triggerToastCobalt: { genz: 'Fire cobalt toast', plain: 'Show info toast' },
      progressStep: { genz: 'Advance step', plain: 'Advance progress' },
      reducedNote: {
        genz: 'Only transform and opacity animate. Motion pauses automatically under prefers-reduced-motion.',
        plain: 'Only transform and opacity properties animate, and reduced-motion preferences are honored.',
      },
    },
    deck: {
      card1Title: { genz: 'Fix 1: Drop "responsible for"', plain: 'Fix 1: Replace passive phrasing' },
      card1Body: {
        genz: 'That phrase hides your real work. Lead with a verb and add one number.',
        plain: 'Replace "responsible for" with a direct action verb and a measurable outcome.',
      },
      card2Title: { genz: 'Fix 2: Cut the 5-line summary', plain: 'Fix 2: Shorten the summary' },
      card2Body: {
        genz: 'Recruiters skim fast. Two tight lines beat a mini-essay every time.',
        plain: 'Keep your summary to two focused lines highlighting your role and core skills.',
      },
      card3Title: { genz: 'Fix 3: Align skills to the role', plain: 'Fix 3: Match target role skills' },
      card3Body: {
        genz: 'Move SQL and dashboards to line one. Burying them wastes your strongest card.',
        plain: 'List the skills requested by the target role first so they are easy to scan.',
      },
      deckEmpty: { genz: 'All sample fixes flicked through.', plain: 'All example cards dismissed.' },
    },
    badges: {
      receipts: { genz: 'Receipts Ready', plain: 'Clear Metrics' },
      warmed: { genz: 'Quiz Warmed Up', plain: 'Practice Complete' },
      survived: { genz: 'First Review Done', plain: 'Review Complete' },
      privacy: { genz: 'Zero Stored', plain: 'Not Stored' },
    },
  },
  upload: {
    stepLabel: { genz: 'Step 1 · Drop your resume', plain: 'Step 1 · Add your resume' },
    title: {
      genz: 'Bring your resume. Leave your contact info out.',
      plain: 'Upload or paste your resume.',
    },
    subtitle: {
      genz: 'PDF, DOCX, or plain text up to 4 MB. We strip emails, phones, addresses, and links before review.',
      plain: 'Accepts PDF, DOCX, or pasted text up to 4 MB. Contact details are removed before review.',
    },
    backHome: { genz: 'Back to landing', plain: 'Back to landing' },
    tabFile: { genz: 'Upload file', plain: 'Upload file' },
    tabPaste: { genz: 'Paste text', plain: 'Paste text' },
    dropHeadline: { genz: 'Tap or drop PDF / DOCX here', plain: 'Choose a PDF or DOCX file' },
    dropHint: { genz: 'Max 4 MB · checked by file content', plain: 'Maximum 4 MB · verified by file content' },
    dropAction: { genz: 'Pick file', plain: 'Browse files' },
    readingFile: { genz: 'Reading your file in memory...', plain: 'Reading your file...' },
    readingPaste: { genz: 'Scrubbing personal details...', plain: 'Checking and cleaning text...' },
    pasteLabel: { genz: 'Paste your resume text', plain: 'Resume text' },
    pastePlaceholder: {
      genz: 'Paste bullets, skills, and projects here. Contact info gets stripped right away.',
      plain: 'Paste your resume text here. Emails, phone numbers, addresses, and links will be removed.',
    },
    pasteSubmit: { genz: 'Clean & check text', plain: 'Process text' },
    clearText: { genz: 'Clear', plain: 'Clear' },
    charCountSuffix: { genz: 'chars', plain: 'characters' },
    trySample: { genz: 'No file handy? Try a sample resume', plain: 'Try a sample resume' },
    privacyStrip: {
      genz: 'Parsed in memory only. Zero database, zero logs, wiped after the request ends.',
      plain: 'Files are parsed in memory and discarded right after the request finishes. Nothing is stored or logged.',
    },
    switchToPaste: { genz: 'Switch to Paste text', plain: 'Switch to Paste text' },
    successTitle: { genz: 'Resume cleaned and ready.', plain: 'Resume ready for review.' },
    successSubtitle: {
      genz: 'All personal contact info was stripped before anything hits the next step.',
      plain: 'Personal contact details were removed from this copy before moving forward.',
    },
    sourcePdf: { genz: 'PDF file', plain: 'PDF file' },
    sourceDocx: { genz: 'DOCX file', plain: 'DOCX file' },
    sourcePaste: { genz: 'Pasted text', plain: 'Pasted text' },
    wordsLabel: { genz: 'words', plain: 'words' },
    redactionsTitle: { genz: 'Removed before review', plain: 'Personal details removed' },
    redactionNone: {
      genz: 'No emails, phones, addresses, or links spotted.',
      plain: 'No emails, phone numbers, addresses, or links detected.',
    },
    labelEmails: { genz: 'email', plain: 'email' },
    labelPhones: { genz: 'phone', plain: 'phone' },
    labelAddresses: { genz: 'address', plain: 'address' },
    labelLinks: { genz: 'link', plain: 'link' },
    previewToggle: { genz: 'Preview cleaned text', plain: 'Preview cleaned text' },
    replaceBtn: { genz: 'Replace resume', plain: 'Replace resume' },
    nextStepReady: {
      genz: 'Next step (role & score) lands right after this build.',
      plain: 'Next step: picking your target role and running the review.',
    },
    nextStepNote: {
      genz: 'Stored in this tab only. Refresh clears it completely.',
      plain: 'Kept only in memory for this tab. Refreshing clears it.',
    },
    instructionFlag: {
      genz: 'Heads up: we spotted instruction-like text and fenced it strictly as data.',
      plain: 'Note: instruction-like phrasing was detected and isolated strictly as resume data.',
    },
    errors: {
      EMPTY_FILE: {
        genz: 'That file is empty. Pick a real PDF/DOCX or paste your resume text.',
        plain: 'That file is empty. Choose a PDF or DOCX with text, or paste your resume.',
      },
      FILE_TOO_LARGE: {
        genz: 'That file is over 4 MB. Shrink it or paste the text right here instead.',
        plain: 'That file exceeds the 4 MB limit. Compress it or paste your text instead.',
      },
      UNSUPPORTED_FILE_TYPE: {
        genz: 'Checked inside that file and it is not a real PDF or DOCX. Export again or paste text.',
        plain: 'The file content is not a valid PDF or DOCX. Export a valid file or paste your text.',
      },
      PDF_NO_SELECTABLE_TEXT: {
        genz: 'Looks like a scanned PDF with no selectable text. Paste your text instead and we got you.',
        plain: 'This PDF has no selectable text (it looks scanned or image-only). Please paste your resume text below.',
      },
      CORRUPT_FILE: {
        genz: 'Could not read that file — it may be locked or damaged. Try pasting your text.',
        plain: 'We could not read that file because it may be password-protected or damaged. Please paste your text.',
      },
      TEXT_TOO_SHORT: {
        genz: 'Need a bit more text (at least 30 characters) for a fair review.',
        plain: 'Please paste at least 30 characters of your resume so it can be reviewed.',
      },
      TEXT_TOO_LONG: {
        genz: 'That paste is too long. Trim it to your main resume pages and try again.',
        plain: 'The pasted text exceeds the allowed length. Trim extra pages and try again.',
      },
      NETWORK_ERROR: {
        genz: 'Lost the connection for a sec. Check your signal and try again.',
        plain: 'Could not reach the server. Check your connection and try again.',
      },
      UPLOAD_ERROR: {
        genz: 'Could not receive that file upload. Try again or paste your text instead.',
        plain: 'The file could not be received. Please try again or paste your resume text.',
      },
      PARSE_FAILED: {
        genz: 'Something tripped while reading that file. Try uploading again or paste your text.',
        plain: 'An error occurred while reading that file. Please try again or paste your resume text.',
      },
      RATE_LIMITED: {
        genz: 'You hit the quick upload limit from this connection. Take a short breather and retry.',
        plain: 'Too many requests from this connection. Please wait a few minutes and try again.',
      },
      SERVICE_UNAVAILABLE: {
        genz: 'The upload service is waking up or unavailable right now. Retry in a few seconds or paste text.',
        plain: 'The upload service is temporarily unavailable. Please retry in a few seconds or paste your text.',
      },
    },
    consentReminderInline: {
      genz: 'Tick the 18+ box above to start your upload.',
      plain: 'Confirm the 18+ checkbox above before uploading.',
    },
    pendingFileQueued: {
      genz: 'File ready — tick the 18+ box above to read it.',
      plain: 'File selected — confirm the 18+ checkbox above to process it.',
    },
  },
  analyze: {
    stepRoleLabel: { genz: 'Step 2 · Pick your target role', plain: 'Step 2 · Select target role' },
    roleLabel: { genz: 'What role are you aiming for?', plain: 'Target role' },
    customRolePlaceholder: { genz: 'Or type any other role...', plain: 'Or enter a custom role...' },
    scoreCta: { genz: 'Score my resume', plain: 'Score my resume' },
    scoringCta: { genz: 'Scoring...', plain: 'Scoring...' },
    roleRequired: {
      genz: 'Pick a role chip or type one before scoring.',
      plain: 'Please select or enter a target role before scoring.',
    },
    loadingTitle: { genz: 'Reading every line...', plain: 'Reviewing your resume...' },
    loadingStage1: { genz: 'Spotting your real skills', plain: 'Identifying listed skills' },
    loadingStage2: { genz: 'Scoring impact, role fit, and structure', plain: 'Rating all five review criteria' },
    loadingStage3: { genz: 'Writing top 5 fixes with zero made-up stats', plain: 'Preparing the top 5 suggested rewrites' },
    loadingReassure: {
      genz: 'Hang tight — longer resumes take a few extra seconds.',
      plain: 'Longer resumes may take a few extra seconds to review.',
    },
    resultsStepLabel: { genz: 'Score reveal · Practice review', plain: 'Score summary · Practice feedback' },
    scoreBandLabels: {
      draft: { genz: "It's giving draft", plain: 'Early draft' },
      mid: { genz: 'Mid, but fixable', plain: 'Needs targeted fixes' },
      solid: { genz: 'Lowkey solid', plain: 'Solid foundation' },
      ate: { genz: 'Ate, no crumbs', plain: 'Very strong draft' },
    },
    disclaimer: {
      genz: 'Real talk: this is practice feedback, not a hiring call or a real ATS result.',
      plain: 'Practice feedback only — this is not a hiring decision or a real ATS result.',
    },
    experienceLabel: { genz: 'Experience level', plain: 'Estimated level' },
    skillsLabel: { genz: 'Detected skills', plain: 'Detected skills' },
    noSkills: { genz: 'No clear skills spotted yet.', plain: 'No specific skills detected.' },
    criteriaHeading: { genz: 'Score breakdown', plain: 'Criteria breakdown' },
    evidenceLabel: { genz: 'Resume quote', plain: 'Evidence quote' },
    criteriaNames: {
      impactAndNumbers: { genz: 'Impact & numbers', plain: 'Impact and numbers' },
      relevanceToRole: { genz: 'Role match', plain: 'Relevance to target role' },
      skillsEvidence: { genz: 'Skills with proof', plain: 'Skills evidence' },
      structureAndAts: { genz: 'Structure & readability', plain: 'Structure and ATS readability' },
      languageAndTypos: { genz: 'Language & typos', plain: 'Language and typos' },
    },
    fixesHeading: { genz: 'Top 5 fixes (biggest boost first)', plain: 'Top 5 fixes (ordered by impact)' },
    originalLabel: { genz: 'Original line', plain: 'Original line' },
    roastLabel: { genz: 'The roast', plain: 'Issue' },
    rewriteLabel: { genz: 'Rewritten line', plain: 'Suggested rewrite' },
    gainSuffix: { genz: 'pts potential', plain: 'pts possible' },
    placeholderNote: {
      genz: 'Zero fake stats here — swap [add number] with your real figures.',
      plain: 'Replace [add number] placeholders with your real metrics before applying.',
    },
    copyRewrite: { genz: 'Copy rewrite', plain: 'Copy rewrite' },
    copiedToast: { genz: 'Rewrite copied.', plain: 'Rewrite copied to clipboard.' },
    reuploadBtn: { genz: 'Re-upload & compare score', plain: 'Re-upload & compare' },
    previousBannerTitle: { genz: 'Previous score locked in', plain: 'Previous score saved in this tab' },
    compareTitle: { genz: 'Before vs. after', plain: 'Score comparison' },
    compareBefore: { genz: 'Before', plain: 'Before' },
    compareAfter: { genz: 'After', plain: 'After' },
    compareSame: { genz: 'Same score', plain: 'No change' },
    compareUp: { genz: 'pts up', plain: 'pts higher' },
    compareDown: { genz: 'pts down', plain: 'pts lower' },
    retryBtn: { genz: 'Try scoring again', plain: 'Try again' },
    errorGeneric: {
      genz: 'Review tripped for a second. Your resume is still here — try again.',
      plain: 'Could not complete the review. Your resume text is still loaded; please try again.',
    },
  },
  interview: {
    startCta: { genz: 'Start interview practice', plain: 'Start interview practice' },
    stepLabel: { genz: 'Interview mode · Verified reps', plain: 'Interview practice · Reviewed set' },
    backToScore: { genz: 'Back to resume review', plain: 'Back to resume review' },
    loadingTitle: { genz: 'Cooking your practice set...', plain: 'Building your interview set...' },
    loadingStep1: {
      genz: 'Drafting 8 questions from your real skills and projects',
      plain: 'Drafting 8 questions from your skills and projects',
    },
    loadingStep2: {
      genz: 'Running a blind second check on every answer key',
      plain: 'Checking each multiple-choice question without the answer key',
    },
    loadingStep3: {
      genz: 'Regenerating weak ones once, dropping anything sketchy',
      plain: 'Replacing flagged questions once and removing any that still fail',
    },
    loadingNote: {
      genz: 'Two passes take around 15–35 seconds so you never get a busted MCQ.',
      plain: 'This two-step review usually takes 15 to 35 seconds for accuracy.',
    },
    qualityCheckedBadge: { genz: 'Blind-checked set', plain: 'Independently reviewed' },
    qualityNote: {
      genz: 'Verified with a separate check that solved every MCQ without the answer key.',
      plain: 'A separate review step solved each multiple-choice question without seeing the key.',
    },
    typeLabels: {
      mcq: { genz: 'Tech MCQ', plain: 'Technical multiple-choice' },
      project: { genz: 'Project deep-dive', plain: 'Project question' },
      behavioural: { genz: 'Behavioural', plain: 'Behavioural question' },
    },
    difficultyLabels: {
      easy: { genz: 'Easy', plain: 'Easy' },
      medium: { genz: 'Medium', plain: 'Medium' },
      hard: { genz: 'Hard', plain: 'Hard' },
    },
    questionProgress: { genz: 'Question', plain: 'Question' },
    ofLabel: { genz: 'of', plain: 'of' },
    skillLabel: { genz: 'Skill tested', plain: 'Skill tested' },
    submitAnswer: { genz: 'Lock answer', plain: 'Submit answer' },
    checkingAnswer: { genz: 'Checking...', plain: 'Checking...' },
    pickOptionError: {
      genz: 'Pick an option (A–D) first.',
      plain: 'Select an option (A–D) before submitting.',
    },
    typedPlaceholder: {
      genz: 'Share the situation, what you actually did, and the outcome (keep it real — no fake stats).',
      plain: 'Describe the situation, your specific actions, and the result using facts you know.',
    },
    typedMinError: {
      genz: 'Drop at least one short sentence so we have something fair to grade.',
      plain: 'Write at least one short sentence before submitting.',
    },
    guidanceLabel: { genz: 'Quick angle', plain: 'Tip' },
    correctBadge: { genz: 'Nailed it', plain: 'Correct' },
    wrongBadge: { genz: 'Not quite', plain: 'Incorrect' },
    correctAnswerLabel: { genz: 'Right answer', plain: 'Correct answer' },
    explanationLabel: { genz: 'Why', plain: 'Explanation' },
    scoreBreakdownLabel: { genz: 'Answer breakdown', plain: 'Score breakdown' },
    clarityLabel: { genz: 'Clarity', plain: 'Clarity' },
    specificsLabel: { genz: 'Specifics', plain: 'Specifics' },
    structureLabel: { genz: 'Structure', plain: 'Structure' },
    sampleAnswerLabel: {
      genz: 'Stronger sample answer (built strictly from your facts)',
      plain: 'Stronger sample answer (built only from your facts)',
    },
    sampleAnswerNote: {
      genz: 'Swap [add detail] or [add number] placeholders with your real specifics.',
      plain: 'Replace any [add detail] or [add number] placeholders with your real details.',
    },
    nextQuestion: { genz: 'Next question', plain: 'Next question' },
    seeSummary: { genz: 'See session wrap', plain: 'View summary' },
    susButton: { genz: 'This question is sus', plain: 'Report this question' },
    susHeading: { genz: 'Flag what feels off', plain: 'What seems wrong with this question?' },
    susReasons: {
      wrong_answer: { genz: 'Marked answer looks wrong', plain: 'Answer key looks incorrect' },
      two_right_options: { genz: 'Two options both look right', plain: 'More than one option is correct' },
      confusing_wording: { genz: 'Wording is confusing', plain: 'Wording is unclear' },
      off_resume: { genz: 'Not on my resume', plain: 'Unrelated to my resume' },
      duplicate: { genz: 'Repeats another question', plain: 'Duplicate question' },
    },
    susSubmit: { genz: 'Send flag', plain: 'Submit report' },
    susCancel: { genz: 'Cancel', plain: 'Cancel' },
    susDone: { genz: 'Flagged. Thanks for the catch.', plain: 'Report recorded. Thank you.' },
    susToast: {
      genz: 'Flag sent (no resume or answer text logged).',
      plain: 'Question reported without logging your resume or answer text.',
    },
    summaryTitle: { genz: 'Session wrapped.', plain: 'Practice session complete.' },
    summarySubtitle: {
      genz: 'Here is how your reps landed across technical and spoken-style questions.',
      plain: 'Summary of your multiple-choice and typed answer scores.',
    },
    mcqScoreLabel: { genz: 'MCQ accuracy', plain: 'Multiple-choice score' },
    typedAvgLabel: { genz: 'Typed average', plain: 'Typed answer average' },
    typedNoneLabel: { genz: 'No typed answers submitted', plain: 'No typed questions answered' },
    qaStatsTitle: { genz: 'Blind review report', plain: 'Question verification summary' },
    qaInitial: { genz: 'Drafted', plain: 'Generated' },
    qaRejected: { genz: 'Flagged first pass', plain: 'Rejected first pass' },
    qaRegenerated: { genz: 'Rebuilt once', plain: 'Regenerated once' },
    qaDropped: { genz: 'Dropped', plain: 'Dropped' },
    qaFlaggedByYou: { genz: 'Flagged by you', plain: 'Reported by you' },
    practiceAgain: { genz: 'Run a fresh set', plain: 'Practice again' },
    errorGeneric: {
      genz: 'Interview setup hit a snag. Try running the set again.',
      plain: 'Could not prepare the interview set. Please try again.',
    },
    retryBtn: { genz: 'Try again', plain: 'Try again' },
    noAnswerKeyNote: {
      genz: 'MCQ keys stay encrypted on the server until you lock your pick.',
      plain: 'Correct answers stay on the server in an encrypted token until you submit.',
    },
    charCountSuffix: { genz: 'chars', plain: 'characters' },
  },
  rewards: {
    heading: { genz: 'Your XP & badges', plain: 'Progress, XP & badges' },
    levelLabel: { genz: 'Level', plain: 'Level' },
    xpLabel: { genz: 'XP', plain: 'XP' },
    nextLevelLabel: { genz: 'to next level', plain: 'to next level' },
    maxLevelLabel: { genz: 'Max level reached', plain: 'Highest level reached' },
    streakLabel: { genz: 'day streak', plain: 'day streak' },
    streakNote: {
      genz: 'XP lands for real upgrades, never repeated uploads.',
      plain: 'XP is awarded for real improvements and milestones, never repeated uploads.',
    },
    savedLocallyNote: {
      genz: 'Saved only in this browser. Zero resume text stored.',
      plain: 'Stored only in this browser. No resume text is ever saved.',
    },
    markFixDone: { genz: 'I fixed this line', plain: 'Mark line as fixed' },
    fixDoneLabel: { genz: 'Fixed', plain: 'Marked fixed' },
    fixesProgress: { genz: 'lines fixed', plain: 'lines marked fixed' },
    badges: {
      first_upload: {
        title: { genz: 'First Upload', plain: 'First Upload' },
        desc: { genz: 'Scored your first resume.', plain: 'Completed your first resume review.' },
      },
      fixed_three: {
        title: { genz: 'Fixed 3 Lines', plain: 'Fixed 3 Lines' },
        desc: { genz: 'Checked off 3 bullet fixes.', plain: 'Marked 3 suggested fixes as done.' },
      },
      score_up_10: {
        title: { genz: 'Score Up +10', plain: 'Up 10 Points' },
        desc: { genz: 'Raised your score 10+ pts on re-upload.', plain: 'Improved your score by 10 or more points.' },
      },
      quiz_finished: {
        title: { genz: 'Quiz Finished', plain: 'Quiz Complete' },
        desc: { genz: 'Wrapped a full interview set.', plain: 'Finished an interview practice session.' },
      },
      three_day_streak: {
        title: { genz: '3-Day Streak', plain: '3-Day Streak' },
        desc: { genz: 'Showed up 3 days in a row.', plain: 'Completed an action on 3 consecutive days.' },
      },
    },
    toasts: {
      firstUpload: { genz: '+25 XP · First Upload badge landed.', plain: '+25 XP earned. First Upload badge earned.' },
      scoreImproved: { genz: 'New personal best — XP landed.', plain: 'New best score — improvement XP added.' },
      noXpRepeat: { genz: 'No extra XP for a repeat score. Beat your best to earn more.', plain: 'No XP added for an equal or lower score.' },
      badgeUnlocked: { genz: 'New badge earned:', plain: 'Badge earned:' },
      resetDone: { genz: 'All local XP, badges, and tab data wiped.', plain: 'Local progress, badges, and session data cleared.' },
    },
    resetBtn: { genz: 'Reset my data', plain: 'Reset my data' },
    resetConfirmTitle: {
      genz: 'Wipe your XP, streak, badges, and current resume from this browser?',
      plain: 'Clear all saved XP, streak, badges, and current resume data from this browser?',
    },
    resetConfirmYes: { genz: 'Yes, wipe everything', plain: 'Yes, reset data' },
    resetConfirmCancel: { genz: 'Keep my data', plain: 'Cancel' },
  },
  skills: {
    heading: { genz: 'Skills to level up', plain: 'Skills to learn next' },
    subtitle: {
      genz: 'Sourced strictly from named job-market reports. Every entry ships with a free link.',
      plain: 'Grounded in named job-market reports, each paired with a source and free learning link.',
    },
    filterAll: { genz: 'All fields', plain: 'All fields' },
    whyLabel: { genz: 'Why it is growing', plain: 'Why it is growing' },
    sourceLabel: { genz: 'Report source', plain: 'Source report' },
    learnLabel: { genz: 'Free resource', plain: 'Free learning resource' },
    checkedLabel: { genz: 'Last checked', plain: 'Last checked' },
    verificationNote: {
      genz: 'Draft list from public reports — verify links before relying on any trend. We never claim a skill is trending unless it sits in this list.',
      plain: 'Drafted from public reports for verification. Rizzume never claims a skill is trending unless it appears in data/skills.json.',
    },
  },
  shareCard: {
    openBtn: { genz: 'Share card', plain: 'Download share card' },
    title: { genz: 'Your share card', plain: 'Shareable progress card' },
    subtitle: {
      genz: 'Score band and badges only. Zero name, email, role, or resume lines.',
      plain: 'Shows only your score band and earned badges — no personal details.',
    },
    downloadBtn: { genz: 'Download PNG', plain: 'Download PNG' },
    closeBtn: { genz: 'Close', plain: 'Close' },
    downloadedToast: { genz: 'Share card saved as PNG.', plain: 'Share card downloaded.' },
    privacyPill: {
      genz: 'Private by default: no personal details included',
      plain: 'No personal details, exact score, or resume text included',
    },
    noBadgesYet: {
      genz: 'Earn your first badge to stamp it on the card.',
      plain: 'Complete milestones to add badges to your card.',
    },
  },
  a11y: {
    skipToMain: {
      genz: 'Skip to main content',
      plain: 'Skip to main content',
    },
  },
  consent: {
    checkboxLabel: {
      genz: 'I am 18 or older and okay sending my cleaned resume text (contact info stripped) to Gemini for practice feedback.',
      plain: 'I confirm I am 18 or older and consent to sending my redacted resume text to Gemini for practice feedback.',
    },
    errorMissing: {
      genz: 'Tick the 18+ and consent box first before uploading or scoring.',
      plain: 'Please confirm you are 18 or older and agree to the review terms before continuing.',
    },
    readLinksPrefix: {
      genz: 'Details:',
      plain: 'Read more:',
    },
  },
  clientErrors: {
    timeout: {
      genz: 'That request timed out on our end. Your text is still safe here — give it another try.',
      plain: 'The request timed out. Your resume text is still loaded; please try again.',
    },
    rateLimited: {
      genz: 'You hit the quick request limit from this connection. Take a breather and try again in a bit.',
      plain: 'Too many requests from this connection. Please wait a few minutes and try again.',
    },
    dailyCap: {
      genz: 'Rizzume hit today\'s free review limit across everyone. Fresh quota resets after midnight UTC.',
      plain: 'The daily free review limit has been reached. Quota resets at midnight UTC.',
    },
    backendMissing: {
      genz: 'Your resume loaded fine, but the review server is missing on this host (HTTP 404). Redeploy with the Node server (npm start) to run scoring.',
      plain: 'Your resume was read locally, but the backend API server returned HTTP 404. Redeploy with the Node server (npm start) to run resume scoring.',
    },
  },
  footer: {
    tagline: {
      genz: 'Rizzume · Ages 18+ · Practice feedback, not hiring calls.',
      plain: 'Rizzume · Ages 18+ · Practice feedback only, not a hiring or ATS result.',
    },
    privacyLink: { genz: 'Privacy', plain: 'Privacy' },
    termsLink: { genz: 'Terms', plain: 'Terms' },
    accountLink: { genz: 'Account', plain: 'Account' },
    styleguideLink: { genz: 'Styleguide', plain: 'Styleguide' },
  },
  legal: {
    backHome: { genz: 'Back to landing', plain: 'Back to landing' },
    lastUpdatedLabel: { genz: 'Last updated', plain: 'Last updated' },
    privacyTitle: { genz: 'Privacy Policy', plain: 'Privacy Policy' },
    privacyIntro: {
      genz: 'Plain talk on what leaves your browser, what hits Gemini, and what we never keep.',
      plain: 'Clear summary of what data is processed, what is sent to Gemini, and what is stored.',
    },
    privacySections: {
      sentTitle: { genz: 'What gets sent to Gemini', plain: 'What is sent to Gemini' },
      sentBody: {
        genz: 'Before any Gemini call, our server strips emails, phone numbers, street addresses, and personal links from your resume text. Only the cleaned resume text, your target role, and (in interview mode) your typed practice answers are sent to Gemini with storage turned off (store: false).',
        plain: 'Before calling Gemini, our server removes email addresses, phone numbers, street addresses, and personal URLs. Only the redacted resume text, target role, and typed interview answers are sent to the Gemini API with store set to false.',
      },
      storedTitle: { genz: 'What is stored (and what is not)', plain: 'What is stored and what is not' },
      storedBody: {
        genz: 'Zero resume files, zero resume text, zero interview answers, and zero API keys are saved in any database or log. Signing in lets us track your account with only your email, display name, target role, experience level, voice preference, XP, streak count, and numeric score snapshots (role, score, band, date) — never your resume text. On the server, we also keep short-lived salted SHA-256 IP hashes and integer counters for rate limits. Browser XP/preferences can be wiped with "Reset my data".',
        plain: 'Rizzume does not store resume files, resume text, typed interview answers, or raw IP addresses in any database or application log. When you sign in, we store only your account email, display name, target role, experience level, voice preference, XP, streak count, and numeric score summaries (role, score, band, date). Rate limiting uses hashed daily IP keys and integer counters only. Browser preferences and XP stay in localStorage until you select "Reset my data".',
      },
      keysTitle: { genz: 'API keys & security', plain: 'Keys and encryption' },
      keysBody: {
        genz: 'The Gemini API key stays strictly on the server and never enters the client bundle. Interview multiple-choice answer keys stay encrypted in an AES-256-GCM token until you submit your pick. Question flags ("This question is sus") log only question type, difficulty, and reason — never text.',
        plain: 'The Gemini API key remains strictly server-side and is never included in browser code. Interview answer keys are sealed in an AES-256-GCM encrypted token until you submit an answer. Question reports record only category metadata (type, difficulty, reason).',
      },
      rightsTitle: { genz: 'Your choices', plain: 'Your choices' },
      rightsBody: {
        genz: 'Refresh or close the tab to clear the current resume from memory. Use "Reset my data" inside your XP panel to erase all local progress, badges, and streaks.',
        plain: 'Reloading or closing the tab clears your active resume from browser memory. Use "Reset my data" in the progress panel to remove all locally stored XP, badges, and preferences.',
      },
    },
    termsTitle: { genz: 'Terms of Use', plain: 'Terms of Use' },
    termsIntro: {
      genz: 'Simple ground rules for using Rizzume safely.',
      plain: 'Terms governing your use of Rizzume.',
    },
    termsSections: {
      ageTitle: { genz: 'Ages 18+ only', plain: 'Eligibility (18+)' },
      ageBody: {
        genz: 'Rizzume is built strictly for job seekers aged 18 and older. Do not upload someone else\'s resume without their permission or share sensitive IDs, passwords, or medical records.',
        plain: 'Rizzume is intended solely for users aged 18 and older. Only submit documents you have the right to share, and exclude government IDs, financial details, or other sensitive data.',
      },
      practiceTitle: { genz: 'Practice feedback, not hiring advice', plain: 'Practice feedback disclaimer' },
      practiceBody: {
        genz: 'Scores, bullet rewrites, roasts, and interview grades are automated practice feedback — not a hiring promise, legal advice, or a real applicant tracking system (ATS) result. Always verify [add number] placeholders with your real metrics before applying.',
        plain: 'All scores, rewrites, and interview evaluations are automated practice feedback. They do not represent hiring decisions, guarantees of employment, or actual ATS scores. Replace any bracketed placeholders with your own accurate figures before sending a resume.',
      },
      limitsTitle: { genz: 'Fair use & rate limits', plain: 'Fair use and availability' },
      limitsBody: {
        genz: 'To keep free reviews fast and prevent abuse, requests are rate-limited per connection and capped globally each UTC day. Automated scraping or trying to override reviewer instructions is not allowed.',
        plain: 'To maintain availability, API requests are subject to per-connection rate limits and a shared daily usage cap resetting at midnight UTC. Automated abuse or attempts to bypass system safeguards are prohibited.',
      },
      contentTitle: { genz: 'Your content', plain: 'Content responsibility' },
      contentBody: {
        genz: 'You keep full ownership of your resume and rewrites. Rizzume gives no warranty on third-party learning links listed in data/skills.json — check each source before relying on job-market trends.',
        plain: 'You retain full ownership of your resume and edits. External links and learning resources listed in the skills catalog are provided for reference; verify links and reports independently.',
      },
    },
  },
  account: {
    backHome: { genz: 'Back to landing', plain: 'Back to landing' },
    tabLogin: { genz: 'Sign in', plain: 'Sign in' },
    tabSignup: { genz: 'Create account', plain: 'Create account' },
    loginTitle: { genz: 'Welcome back. Pick up your streak.', plain: 'Sign in to your account' },
    loginSubtitle: {
      genz: 'Sign in with Google to pull your saved role, XP, and past score numbers. No resume text is ever stored.',
      plain: 'Sign in with Google to access your saved profile, XP, and past score summaries. Resume text is never stored.',
    },
    signupTitle: { genz: 'Create your Rizzume pass.', plain: 'Create your Rizzume account' },
    signupSubtitle: {
      genz: 'An account is required to review resumes and run interview practice. We save your profile, target role, and score numbers — never your resume text.',
      plain: 'An account is required to use resume reviews and interview practice. We save your profile, target role, and score history — never resume text.',
    },
    googleLoginBtn: { genz: 'Sign in with Google', plain: 'Continue with Google' },
    googleSignupBtn: { genz: 'Create account with Google', plain: 'Create account with Google' },
    signingIn: { genz: 'Opening Google sign-in...', plain: 'Signing in...' },
    noPasswordNote: {
      genz: 'Uses Google sign-in — zero extra passwords to forget. Your resume text never touches your account.',
      plain: 'Uses Google authentication with no separate password to manage. Resume text is never saved to your account.',
    },
    benefitsTitle: { genz: 'What your account saves', plain: 'What gets saved' },
    benefit1: { genz: 'Display name, target role, and experience level', plain: 'Display name, target role, and experience level' },
    benefit2: { genz: 'Voice mode preference (Gen Z or Plain)', plain: 'Preferred copy mode (Gen Z or Plain)' },
    benefit3: { genz: 'XP, streak count, and score numbers only', plain: 'XP, streak count, and numeric score summaries' },
    benefit4: { genz: 'Never your resume file, text, or answers', plain: 'Never your resume files, text, or interview answers' },
    guestCta: { genz: 'Or skip and review a resume now', plain: 'Continue without an account' },
    signedInTitle: { genz: 'Your account', plain: 'Account profile' },
    signedInSubtitle: {
      genz: 'Saved profile details and score history. Edit anytime or delete your account whenever.',
      plain: 'Manage your saved profile details, score history, or account deletion.',
    },
    displayNameLabel: { genz: 'Display name', plain: 'Display name' },
    displayNamePlaceholder: { genz: 'How should we call you?', plain: 'Enter your name' },
    emailLabel: { genz: 'Email', plain: 'Email address' },
    targetRoleLabel: { genz: 'Default target role', plain: 'Default target role' },
    targetRolePlaceholder: { genz: 'e.g. Product Analyst, Frontend Engineer', plain: 'e.g. Product Analyst, Software Engineer' },
    experienceLabel: { genz: 'Experience level', plain: 'Experience level' },
    expUnspecified: { genz: 'Not set', plain: 'Not specified' },
    expStudent: { genz: 'Student / Intern', plain: 'Student / Intern' },
    expJunior: { genz: 'Entry / 0–2 years', plain: 'Entry level (0–2 years)' },
    expMid: { genz: 'Mid / 2–5 years', plain: 'Mid level (2–5 years)' },
    expSenior: { genz: 'Senior / 5+ years', plain: 'Senior level (5+ years)' },
    voicePrefLabel: { genz: 'Default voice mode', plain: 'Default copy mode' },
    voiceGenz: { genz: 'Gen Z voice', plain: 'Gen Z' },
    voicePlain: { genz: 'Plain mode', plain: 'Plain' },
    saveBtn: { genz: 'Save profile', plain: 'Save profile' },
    savingBtn: { genz: 'Saving...', plain: 'Saving...' },
    savedToast: { genz: 'Profile saved.', plain: 'Profile saved.' },
    signOutBtn: { genz: 'Sign out', plain: 'Sign out' },
    signedOutToast: { genz: 'Signed out cleanly.', plain: 'Signed out.' },
    goReviewBtn: { genz: 'Review a resume', plain: 'Go to resume review' },
    statsXp: { genz: 'XP', plain: 'XP' },
    statsBest: { genz: 'Best score', plain: 'Best score' },
    statsLast: { genz: 'Latest score', plain: 'Latest score' },
    statsStreak: { genz: 'Streak', plain: 'Streak' },
    historyTitle: { genz: 'Score history', plain: 'Saved score history' },
    historyEmpty: {
      genz: 'No saved scores yet. Run a resume review while signed in and only the number + role land here.',
      plain: 'No score snapshots saved yet. Complete a review while signed in to save the score summary here.',
    },
    dangerTitle: { genz: 'Delete account data', plain: 'Delete account data' },
    dangerBody: {
      genz: 'Wipes your profile and saved score history permanently. Does not touch your Google account.',
      plain: 'Permanently removes your saved profile and score history. Your Google account is unaffected.',
    },
    deleteBtn: { genz: 'Delete my account data', plain: 'Delete my account data' },
    deleteConfirmTitle: { genz: 'Delete saved account data?', plain: 'Confirm account data deletion' },
    deleteConfirmBody: {
      genz: 'This removes your profile, preferences, and score history permanently and signs you out.',
      plain: 'This permanently deletes your profile, saved preferences, and score history, then signs you out.',
    },
    cancelBtn: { genz: 'Cancel', plain: 'Cancel' },
    confirmDeleteBtn: { genz: 'Yes, delete it', plain: 'Delete permanently' },
    deletingBtn: { genz: 'Deleting...', plain: 'Deleting...' },
    deletedToast: { genz: 'Account data deleted.', plain: 'Account data deleted.' },
    loadingAccount: { genz: 'Loading your account...', plain: 'Loading account...' },
    errorAuthPopup: {
      genz: 'Sign-in window closed or blocked. Allow pop-ups and try again.',
      plain: 'The sign-in popup was closed or blocked. Allow pop-ups and try again.',
    },
    errorAuthDomain: {
      genz: 'This web address is not approved for Google sign-in yet. Add it in Firebase Console → Authentication → Settings → Authorized domains.',
      plain: 'This domain is not listed under Firebase Authorized domains for Google sign-in. Add it in Firebase Console → Authentication → Settings → Authorized domains.',
    },
    errorAuthProvider: {
      genz: 'Google sign-in is turned off in Firebase right now. Turn it on in Firebase Console → Authentication → Sign-in method.',
      plain: 'Google sign-in is not enabled in Firebase Authentication. Enable it in Firebase Console → Authentication → Sign-in method.',
    },
    errorAuthNetwork: {
      genz: 'Could not reach Google sign-in. Check your connection or ad-blocker, or try redirect sign-in below.',
      plain: 'A network error interrupted Google sign-in. Check your connection or browser blockers, or use redirect sign-in below.',
    },
    redirectSignInLink: {
      genz: 'Popup blocked or stuck? Try redirect sign-in instead',
      plain: 'Trouble with pop-ups? Use redirect sign-in instead',
    },
    redirectSignInBtn: {
      genz: 'Try redirect sign-in instead',
      plain: 'Use redirect sign-in',
    },
    redirectingBtn: {
      genz: 'Redirecting to Google...',
      plain: 'Redirecting to Google...',
    },
    inAppBrowserTip: {
      genz: 'Opened inside an app browser? If Google sign-in fails, tap ⋮ and choose Open in Chrome or Safari.',
      plain: 'If you opened this inside another app, tap the menu button and select Open in Chrome or Safari for reliable sign-in.',
    },
    errorAuthDifferentCredential: {
      genz: 'That email already uses a different sign-in method. Try signing in with the original one.',
      plain: 'An account already exists with this email using a different sign-in method.',
    },
    errorAccountBackendMissing: {
      genz: 'Signed in fine, but the account server returned HTTP 404 on this host. Redeploy with the Node server (npm start) to load saved profiles.',
      plain: 'Signed in, but the backend account API returned HTTP 404. Redeploy with the Node server (npm start) to save and load account data.',
    },
    errorGeneric: {
      genz: 'Could not reach your account right now. Try again in a sec.',
      plain: 'Could not load or update your account right now. Please try again.',
    },
  },
} as const;

export function t(entry: VoiceCopy, mode: VoiceMode): string {
  return entry[mode];
}
