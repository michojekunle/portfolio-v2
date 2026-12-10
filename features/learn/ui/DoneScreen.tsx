"use client";

import { useLang } from "./lang-context";
import { useState, type ReactElement } from "react";
import { CalendarDays, Download, Flame, MessageSquare, Share, Snowflake, Sparkles } from "lucide-react";
import type { Stage } from "../domain/progression";
import { MAX_FREEZES } from "../domain/streak";
import { TRACKS, type SprintProgress, type TrackId } from "../domain/tracks";
import type { CompletePayload } from "../server/service";
import { ActionButton, OutlineButton, QuietButton } from "./primitives";
import type { Copy } from "./copy";
import { StreakCalendarModal } from "./StreakCalendarModal";
import { StreakCelebration } from "./StreakCelebration";
import type { InstallState } from "./use-install";

interface Props {
  /** `null` for a guest session, which isn't saved. */
  readonly result: CompletePayload | null;
  readonly today?: string;
  readonly onClose: () => void;
  readonly onSignIn: () => void;
  readonly install: InstallState;
  /** Set when this page moved the learner up a stage — tomorrow asks a little more. */
  readonly unlocked: Stage | null;
  readonly track?: TrackId;
  readonly sprintProgress?: SprintProgress;
  readonly onOpenRoleplay?: () => void;
}

/** What a new stage changes, in English; the headline comes from the language copy. */
const UNLOCK_COPY: Record<Stage, { readonly en: string }> = {
  1: { en: "" },
  2: { en: "From tomorrow you'll type a missing word instead of arranging tiles, and English hides until you ask." },
  3: { en: "From tomorrow you write a sentence of your own and get it corrected in red." },
};

/** Right after a finished page is when "one tap a day" is believable — ask then, once per fortnight at most. */
function InstallNudge({ install }: { readonly install: InstallState }): ReactElement | null {
  const { copy, pack } = useLang();
  if (!install.mode || install.snoozed) return null;
  return (
    <aside aria-label="Install the app" className="fr-enter mt-10 border-t border-(--fr-rule) pt-4">
      <p className="fr-print text-xl font-semibold leading-8 text-(--fr-ink)">Same time tomorrow?</p>
      {install.mode === "prompt" ? (
        <>
          <p className="fr-ui text-[15px] leading-6 text-(--fr-soft)">Put {pack.appName} on your home screen or dock — it opens straight to today&apos;s page.</p>
          <div className="mt-2 flex flex-wrap gap-x-6">
            <QuietButton onClick={() => void install.install()} className="text-(--fr-ink)">
              <Download className="size-4" aria-hidden="true" /> Install the app
            </QuietButton>
            <QuietButton onClick={install.snooze}>Not now</QuietButton>
          </div>
        </>
      ) : (
        <>
          <p className="fr-ui text-[15px] leading-6 text-(--fr-soft)">
            Add it to your home screen: tap <Share className="inline size-4 align-[-2px]" aria-label="Share" /> below, then{" "}
            <strong className="text-(--fr-ink)">Add to Home Screen</strong>.
          </p>
          <QuietButton onClick={install.snooze}>Got it</QuietButton>
        </>
      )}
    </aside>
  );
}

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

/** The teacher's verdict, written at the bottom of the page. */
function verdict(copy: Copy, recallRate: number | null): string {
  if (recallRate === null || recallRate >= 85) return copy.veryGood;
  if (recallRate >= 60) return copy.goodWork;
  return copy.keepGoing;
}

export function DoneScreen({ result, today, onClose, onSignIn, install, unlocked, track = "general", sprintProgress, onOpenRoleplay }: Props): ReactElement {
  const { copy, pack } = useLang();
  const [celebrating, setCelebrating] = useState(() => result !== null && !result.alreadyCompleted);
  const [calendarOpen, setCalendarOpen] = useState(false);

  if (result === null) {
    return (
      <div className="fr-sheet">
        <main className="fr-enter flex flex-1 flex-col justify-center py-10">
          <p className="fr-mark text-[40px] leading-[48px]">
            <span className="fr-underline-drawn">{copy.veryGood}</span>
          </p>
          <h1 className="fr-print mt-6 text-[40px] font-semibold leading-[48px] tracking-[-0.02em] text-(--fr-ink)">That was a whole page.</h1>
          <p className="fr-ui mt-4 max-w-[38ch] text-base leading-8 text-(--fr-soft)">
            About ten minutes, and you used what you learned straight away. Guest pages aren&apos;t kept; with a free account, every page from your next one on
            remembers your words, your mistakes and your streak.
          </p>
          <div className="mt-10 space-y-2">
            <ActionButton onClick={onSignIn} meta="free →">
              {copy.keepProgress}
            </ActionButton>
            <QuietButton onClick={onClose} className="w-full">
              Not now
            </QuietButton>
          </div>
          <InstallNudge install={install} />
        </main>
      </div>
    );
  }

  const { streak, stats, tomorrowDue, streakCalendar } = result;
  const recallRate = stats.reviews > 0 ? Math.round((stats.recalled / stats.reviews) * 100) : null;
  const todayStr =
    today ??
    [...streakCalendar.thisWeek.days]
      .reverse()
      .find((d) => d.status === "done" || d.status === "today_pending")?.date ??
    streakCalendar.thisWeek.days[0]?.date ??
    new Date().toISOString().slice(0, 10);

  return (
    <div className="fr-sheet">
      {celebrating ? (
        <StreakCelebration
          previousCurrent={streak.previousCurrent}
          current={streak.current}
          longest={streak.longest}
          previousFreezes={streak.previousFreezes}
          freezes={streak.freezes}
          freezeEarned={streak.freezeEarned}
          earnedReason={streak.earnedReason}
          freezesUsed={streak.freezesUsed}
          perfectWeekUnlocked={streak.perfectWeekUnlocked}
          calendar={streakCalendar}
          today={todayStr}
          onContinue={() => setCelebrating(false)}
          onOpenCalendar={() => {
            setCelebrating(false);
            setCalendarOpen(true);
          }}
        />
      ) : null}
      {calendarOpen ? (
        <StreakCalendarModal
          today={todayStr}
          streak={streak}
          calendar={streakCalendar}
          onClose={() => setCalendarOpen(false)}
        />
      ) : null}
      <main className="fr-enter flex flex-1 flex-col justify-center py-10">
        <p className="fr-ui text-sm leading-8 text-(--fr-soft)">{result.alreadyCompleted ? "Extra page — saved, streak unchanged." : "Page saved."}</p>
        <p className="fr-mark text-[40px] leading-[48px]">
          <span className="fr-underline-drawn">{verdict(copy, recallRate)}</span>
        </p>

        <div className="fr-row mt-8 flex items-baseline gap-3">
          <span className="fr-note leading-[64px]" aria-hidden="true">
            <Flame className="ml-auto size-5" />
          </span>
          <p className="fr-print text-[64px] font-semibold leading-16 tracking-[-0.03em] text-(--fr-ink)">{streak.current}</p>
          <p className="fr-ui text-base text-(--fr-soft)">
            day{streak.current === 1 ? "" : "s"} in a row{streak.current === 1 ? " — the first is the hardest" : ""}
          </p>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <OutlineButton onClick={() => setCalendarOpen(true)} className="text-xs">
            <CalendarDays className="size-3.5" aria-hidden="true" />
            {streakCalendar.thisWeek.isPerfectWeek
              ? "Perfect Week 7/7"
              : streakCalendar.thisWeek.perfectWeekPossible
                ? `${streakCalendar.thisWeek.doneCount}/7 this week · ${streakCalendar.thisWeek.remainingCount} left`
                : `${streakCalendar.thisWeek.doneCount}/7 this week · streak alive`}
            {" · "}
            {streak.freezes}/{MAX_FREEZES} freezes
          </OutlineButton>
          <QuietButton onClick={() => setCelebrating(true)} className="text-xs">
            <Sparkles className="size-3.5 text-(--fr-mark)" aria-hidden="true" /> Replay celebration
          </QuietButton>
        </div>

        <p className="fr-hand mt-6 max-w-[30ch] text-[22px] leading-8">
          {copy.newCards(stats.newWords)}
          {recallRate !== null ? `, ${copy.recalled(recallRate)}` : ""}. {copy.cardsTomorrow(tomorrowDue)}.
        </p>
        <p className="fr-ui text-sm leading-6 text-(--fr-soft)">
          {stats.newWords} new card{stats.newWords === 1 ? "" : "s"} (words plus any corrections)
          {recallRate !== null ? `, ${recallRate}% recalled` : ""}; {tomorrowDue} card{tomorrowDue === 1 ? "" : "s"} due tomorrow.
        </p>

        {streak.freezesUsed > 0 ? (
          <p className="fr-ui mt-6 flex items-center gap-2 text-[15px] leading-6 text-(--fr-soft)">
            <Snowflake className="size-4 shrink-0" aria-hidden="true" /> A streak freeze covered {plural(streak.freezesUsed, "missed day", "missed days")}.
          </p>
        ) : null}
        {streak.freezeEarned ? (
          <p className="fr-ui mt-6 flex items-center gap-2 text-[15px] leading-6 text-(--fr-ink)">
            <Snowflake className="size-4 shrink-0 text-(--fr-key)" aria-hidden="true" /> You earned a streak freeze — a missed day won&apos;t break your run.
          </p>
        ) : null}

        {unlocked && unlocked > 1 ? (
          <div className="fr-enter mt-8 border-t border-(--fr-rule) pt-4">
            <p lang={pack.id} className="fr-mark text-[22px] leading-8">{copy.unlocked[unlocked]}</p>
            <p className="fr-ui text-[15px] leading-6 text-(--fr-soft)">{UNLOCK_COPY[unlocked].en}</p>
          </div>
        ) : null}

        {sprintProgress && track !== "general" ? (
          <p className="fr-ui mt-6 text-xs text-(--fr-soft)">
            <strong className="text-(--fr-ink)">{TRACKS[track].label}</strong> · {sprintProgress.currentSprintTitle} ({sprintProgress.sprintCompleted}/{sprintProgress.sprintTotal})
          </p>
        ) : null}

        <div className="mt-12 space-y-2">
          <ActionButton onClick={onClose} meta="→">
            {copy.seeYouTomorrow.replace(/\.$/, "")}
          </ActionButton>
          {onOpenRoleplay ? (
            <QuietButton onClick={onOpenRoleplay} className="w-full justify-center">
              <MessageSquare className="size-4" aria-hidden="true" /> Practise live simulation (4–6 turns)
            </QuietButton>
          ) : null}
        </div>
        <InstallNudge install={install} />
      </main>
    </div>
  );
}
