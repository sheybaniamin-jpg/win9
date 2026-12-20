import type { OrganizationId } from './types';

export interface LocalizedText {
  readonly en: string;
  readonly fa: string;
}

export interface CaseTrace {
  readonly id: string;
  readonly position: readonly [number, number];
  readonly location: LocalizedText;
  readonly title: LocalizedText;
  readonly reliability: 'uncertain' | 'corroborated' | 'verified';
  readonly summary: LocalizedText;
  readonly analysis: LocalizedText;
  readonly organizationHint?: OrganizationId;
}

/** Authored opening case. It is static, not an AI-generated match story. */
export const FIRST_CASE_TRACES: readonly CaseTrace[] = [
  {
    id: 'entry-ledger',
    position: [3.4, 9.3],
    location: { en: 'Entrance Vestibule', fa: 'دهلیز ورودی' },
    title: { en: 'The Caretaker’s Ledger', fa: 'دفتر سرایدار' },
    reliability: 'verified',
    summary: {
      en: 'The exterior lock was untouched. A fresh smear of wax marks the inner bolt, as if someone sealed the door from the hall side.',
      fa: 'قفل بیرونی دست‌نخورده است. روی چفت داخلی موم تازه‌ای دیده می‌شود؛ انگار کسی در را از سمت تالار مهر کرده باشد.',
    },
    analysis: {
      en: 'No one forced their way in. Someone already inside wanted the house to appear sealed from the outside.',
      fa: 'کسی با زور وارد نشده است. فردی از داخل می‌خواسته خانه از بیرون مُهر و موم‌شده به‌نظر برسد.',
    },
  },
  {
    id: 'bell-fragment',
    position: [-0.5, -1.7],
    location: { en: 'Grand Hall', fa: 'تالار بزرگ' },
    title: { en: 'The Bell That Was Not Struck', fa: 'ناقوسی که نواخته نشد' },
    reliability: 'corroborated',
    summary: {
      en: 'The brass clapper is missing. Fine dust inside the bell has settled in an unbroken ring, yet three witnesses wrote down the same note: F sharp.',
      fa: 'زبانۀ برنجی ناقوس ناپدید شده است. غبار درون آن حلقه‌ای بی‌گسست ساخته، اما سه شاهد یک نت یکسان ثبت کرده‌اند: فا دیز.',
    },
    analysis: {
      en: 'The sound did not come from a moving clapper. The note may have been a signal carried through the walls.',
      fa: 'صدا از زبانۀ متحرک نیامده است. شاید نت، علامتی بوده که از میان دیوارها عبور کرده.',
    },
  },
  {
    id: 'catalogue-leaf',
    position: [-11.1, 0.3],
    location: { en: 'The Library', fa: 'کتابخانه' },
    title: { en: 'A Cut From the Catalogue', fa: 'صفحه‌ای بریده از فهرست' },
    reliability: 'uncertain',
    summary: {
      en: 'A line naming the eastern threshold has been cut cleanly from the Archive’s catalogue. The surrounding ink is dry; the cut is recent.',
      fa: 'سطر مربوط به آستانۀ شرقی با دقت از فهرست آرشیو بریده شده است. جوهر اطراف خشک است؛ بریدگی تازه است.',
    },
    analysis: {
      en: 'The Archive wanted the threshold erased from the record. That is motive, but not proof they opened it.',
      fa: 'آرشیو می‌خواسته آستانه از اسناد حذف شود. این انگیزه است، نه مدرکی که ثابت کند آن را گشوده‌اند.',
    },
    organizationHint: 'archive',
  },
  {
    id: 'field-meter',
    position: [11, 3.7],
    location: { en: 'East Foyer', fa: 'سرسرای شرقی' },
    title: { en: 'The Veil’s Field Meter', fa: 'سنجۀ میدانیِ محفل حجاب' },
    reliability: 'verified',
    summary: {
      en: 'The containment meter recorded a pressure pulse at 02:17. Its battery was removed before the bell rang, but the needle still moved.',
      fa: 'سنجۀ مهار، جهش فشاری را در ساعت ۰۲:۱۷ ثبت کرده است. باتری پیش از نواختن ناقوس بیرون آورده شده بود، اما عقربه باز هم حرکت کرده.',
    },
    analysis: {
      en: 'The Veil anticipated a breach and hid its monitoring. The pulse began inside the eastern wall, not at the entrance.',
      fa: 'حجاب انتظار رخنه را داشته و پایش خود را پنهان کرده است. جهش از درون دیوار شرقی آغاز شده، نه از ورودی.',
    },
    organizationHint: 'veil',
  },
  {
    id: 'threshold-letter',
    position: [0.2, -10.2],
    location: { en: 'North Gallery', fa: 'نگارخانۀ شمالی' },
    title: { en: 'A Letter Without a Signature', fa: 'نامه‌ای بی‌امضا' },
    reliability: 'verified',
    summary: {
      en: '“At 02:17, unbar the eastern threshold. The house has waited long enough to hear its name.” The page is pressed with a three-knot wax seal.',
      fa: '«ساعت ۰۲:۱۷، آستانۀ شرقی را بگشایید. خانه به‌اندازۀ کافی منتظر مانده تا نامش را بشنود.» مُهر مومیِ سه‌گره‌ای روی کاغذ نقش بسته است.',
    },
    analysis: {
      en: 'The three-knot seal belongs to the Covenant. Their doctrine calls the mansion a living threshold. This is direct evidence, but it does not explain what they heard.',
      fa: 'مُهر سه‌گره‌ای از آنِ پیمان است. در باورشان، عمارت آستانه‌ای زنده است. این مدرکی مستقیم است، اما نمی‌گوید آن‌ها چه صدایی شنیده‌اند.',
    },
    organizationHint: 'covenant',
  },
] as const;

export const REQUIRED_TRACES_TO_ACCUSATION = 3;
export const CASE_CREDIBILITY = 2;
export const FIRST_CASE_SOLUTION: OrganizationId = 'covenant';

export type AccusationResult =
  | { readonly status: 'locked'; readonly errors: number }
  | { readonly status: 'correct'; readonly errors: number }
  | { readonly status: 'incorrect'; readonly errors: number }
  | { readonly status: 'failed'; readonly errors: number };

/** Pure case gate/result logic; the browser story uses it locally in M1, not as server authority. */
export function evaluateFirstCaseAccusation(
  organizationId: OrganizationId,
  evidenceIds: readonly string[],
  previousErrors: number,
): AccusationResult {
  const knownIds = new Set(FIRST_CASE_TRACES.map(({ id }) => id));
  const uniqueKnownEvidence = new Set(evidenceIds.filter((id) => knownIds.has(id)));
  if (uniqueKnownEvidence.size < REQUIRED_TRACES_TO_ACCUSATION) {
    return { status: 'locked', errors: Math.min(previousErrors, CASE_CREDIBILITY) };
  }
  if (organizationId === FIRST_CASE_SOLUTION) return { status: 'correct', errors: Math.min(previousErrors, CASE_CREDIBILITY) };
  const errors = Math.min(previousErrors + 1, CASE_CREDIBILITY);
  return { status: errors >= CASE_CREDIBILITY ? 'failed' : 'incorrect', errors };
}
