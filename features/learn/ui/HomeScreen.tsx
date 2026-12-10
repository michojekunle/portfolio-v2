"use client";

import { useLang } from "./lang-context";
import { useEffect, useRef, useState, type ReactElement } from "react";
import { BookOpen, CalendarDays, Check, Flame, MessageSquare, Settings2, Snowflake, Users } from "lucide-react";
import { LEVELS, type Level } from "../domain/lessons";
import { STAGE_SHAPE, practiceStage, sessionsToNextStage } from "../domain/progression";
import { MAX_FREEZES } from "../domain/streak";
import { TRACKS, resolveFocusId, resolveTrackId, type TrackId } from "../domain/tracks";
import type { SessionPayload } from "../server/service";
import { ActionButton, OutlineButton, QuietButton, Trail } from "./primitives";
import { COMMITMENT_STEPS, toCommitment, type Commitment } from "../domain/commitment";
import { CommitmentPicker } from "./CommitmentPicker";
import { FirstRunSetup } from "./FirstRunSetup";
import { LevelUpNote } from "./LevelUpNote";
import { VoiceNotice } from "./VoiceNotice";
import { SettingsPanel } from "./SettingsPanel";
import { StreakCalendarModal } from "./StreakCalendarModal";
import { TrackPicker } from "./TrackPicker";
import type { PageStyle } from "./style-preference";
import type { InstallState } from "./use-install";

interface Props {
  readonly payload: SessionPayload;
  readonly onStart: () => void;
  readonly onPickLevel: (
    level: Level,
    goal?: { readonly track: TrackId; readonly goalFocus: string; readonly goalNote: string },
  ) => void;
  readonly onTrackChange: (next: {
    readonly track: TrackId;
    readonly goalFocus: string;
    readonly goalNote: string;
    readonly refreshToday?: boolean;
  }) => void;
  readonly onSignIn: () => void;
  readonly pickingLevel: boolean;
  readonly style: PageStyle;
  readonly onStyleChange: (next: PageStyle) => void;
  readonly install: InstallState;
  readonly onSignOut: () => void;
  readonly onCommitmentChange: (next: Commitment) => void;
  readonly onOpenWords: () => void;
  readonly onVariantChange: (variant: string) => void;
  readonly onOpenGroup: () => void;
  readonly onOpenRoleplay: () => void;
}

const LEVEL_HINT: Record<Level, string> = {
  A1: "Starting from zero",
  A2: "I know the basics",
  B1: "I can hold a conversation",
  B2: "I'm comfortable, want polish",
};

function localDate(locale: string, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long", timeZone }).format(new Date());
  } catch (error) {
    console.warn("[learn] invalid time zone for date", timeZone, error);
    return new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long" }).format(new Date());
  }
}

function isEvening(): boolean {
  const hour = new Date().getHours();
  return hour >= 18 || hour < 4;
}

function capitalise(text: string): string {
  return text.charAt(0).toLocaleUpperCase("fr") + text.slice(1);
}

export function HomeScreen({ payload, onStart, onPickLevel, onTrackChange, onSignIn, pickingLevel, style, onStyleChange, install, onSignOut, onCommitmentChange, onOpenWords, onVariantChange, onOpenGroup, onOpenRoleplay }: Props): ReactElement {
  const { copy, pack } = useLang();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const sheetEnd = useRef<HTMLDivElement>(null);
  const [onboardingGoal, setOnboardingGoal] = useState<{ readonly track: TrackId; readonly focus: string; readonly goalNote: string }>({
    track: payload.profile.track,
    focus: payload.profile.goalFocus,
    goalNote: payload.profile.goalNote ?? "",
  });

  useEffect(() => {
    // The panel opens below the fold; bring it into view.
    if (settingsOpen) sheetEnd.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [settingsOpen]);

  const { streak, due, lesson, estimatedMinutes, guest, profile } = payload;
  const needsLevel = !guest && profile.isNew;
  const activeTrack = TRACKS[profile.track];
  const activeFocus = activeTrack.focuses.find((f) => f.id === resolveFocusId(profile.track, profile.goalFocus));

  useEffect(() => {
    if (!needsLevel) return;
    // Carry over any track/focus the learner previewed as a guest before signing in.
    let storedTrack: TrackId = profile.track;
    let storedFocus: string = profile.goalFocus;
    try {
      const savedTrack = window.localStorage.getItem(`${pack.id}-track`);
      const savedFocus = window.localStorage.getItem(`${pack.id}-focus`);
      if (savedTrack) {
        storedTrack = resolveTrackId(savedTrack);
        storedFocus = resolveFocusId(storedTrack, savedFocus);
      }
    } catch {}
    setOnboardingGoal({ track: storedTrack, focus: storedFocus, goalNote: profile.goalNote ?? "" });
  }, [needsLevel, pack.id, profile.track, profile.goalFocus, profile.goalNote]);
  const greetingText = streak.completedToday ? copy.seeYouTomorrow : isEvening() ? copy.greetingEvening : copy.greetingMorning;
  const reviewCount = due.length;
  const done = streak.completedToday;

  const completed = streak.totalCompletions;
  const stage = practiceStage(profile.level, completed);
  const shape = STAGE_SHAPE[stage];
  const lines = Math.min(shape.sentences, lesson.sentences.length);
  const words = Math.min(shape.newWords, lesson.vocab.length);
  // Guests can't get AI corrections, so free writing becomes the checkable exercise for them.
  const writeKind = shape.write === "free" && guest ? "gap" : shape.write;
  const WRITE_WHY = {
    tiles: "Rebuild one sentence from its words. No typing yet.",
    gap: "Fill in one missing word from today.",
    free: "One sentence of your own, corrected in red. Mistakes become tomorrow's cards.",
  } as const;
  const NEXT_UNLOCK = { 1: "fill in missing words", 2: "write your own sentences" } as const;

  const extras = COMMITMENT_STEPS[toCommitment(profile.dailyMinutes)];
  const plan = [
    reviewCount > 0 ? { label: copy.steps.review, why: `${reviewCount} word${reviewCount === 1 ? "" : "s"} you're about to forget.` } : null,
    { label: copy.steps.learn, why: `A short scene, ${lines} lines, ${words} new words.` },
    extras.listen ? { label: copy.steps.listen, why: "The scene at real speed, and how it's really pronounced." } : null,
    { label: copy.steps.speak, why: stage === 1 ? "Say one line out loud." : "Answer one question out loud, in your own words." },
    { label: copy.steps.write, why: WRITE_WHY[writeKind] },
    extras.dictation ? { label: copy.steps.dictation, why: "Hear one sentence, write it exactly." } : null,
  ].filter((row): row is { label: string; why: string } => row !== null);

  // After a few days the routine is known: stop explaining it, just show today's numbers.
  const familiar = !guest && completed >= 3;
  const toNext = guest ? null : sessionsToNextStage(profile.level, completed);

  return (
    <div className="fr-sheet">
      <header className="fr-head flex min-h-12 items-center justify-between gap-3 pb-1">
        <p className="fr-hand min-w-0 text-[clamp(15px,4.4vw,19px)] leading-8">{capitalise(localDate(pack.speechLocale, profile.timezone))}</p>
        {guest ? (
          <QuietButton onClick={onSignIn} className="shrink-0 whitespace-nowrap">
            Sign in
          </QuietButton>
        ) : (
          <button
            type="button"
            onClick={() => setCalendarOpen(true)}
            className="fr-ui flex min-h-10 items-center gap-3 rounded-lg px-2 py-1 text-sm font-bold text-(--fr-ink) transition-colors hover:bg-[color-mix(in_srgb,var(--fr-key)_8%,transparent)]"
            title="Open streak calendar & freeze guide"
            aria-label={`${streak.current} day streak and ${streak.freezes} of ${MAX_FREEZES} streak freezes. Open streak calendar and freeze rules.`}
          >
            <span className="flex items-center gap-1">
              <Flame className={`size-4 ${streak.current > 0 ? "text-(--fr-mark)" : "text-(--fr-soft)"}`} strokeWidth={2} aria-hidden="true" />
              {streak.current}
            </span>
            <span className="flex items-center gap-1 text-(--fr-soft)">
              <Snowflake className="size-4 text-(--fr-key)" strokeWidth={2} aria-hidden="true" />
              {streak.freezes}/{MAX_FREEZES}
            </span>
          </button>
        )}
      </header>

      <div className="fr-trail-preview">
        <Trail items={plan.map((row) => ({ label: row.label, state: "todo" as const }))} />
      </div>

      <main className="fr-enter flex flex-1 flex-col pt-8">
        <h1
          className={`fr-greeting fr-print font-semibold tracking-[-0.025em] md:text-[76px] md:leading-[88px] ${
            // Keep the greeting on one line on phones: "Buenas noches." needs less size than "Bonsoir.".
            greetingText.length > 10 ? "text-[clamp(36px,11vw,56px)] leading-[1.15]" : "text-[56px] leading-16"
          }`}
        >
          {greetingText}
        </h1>

        {done ? (
          <p className="fr-ui mt-4 max-w-[34ch] text-base leading-8 text-(--fr-soft)">
            Today&apos;s page is done. Your cards are scheduled — come back tomorrow and they&apos;ll be waiting.
          </p>
        ) : (
          <>
            <p className="fr-hand mt-4 text-[22px] leading-8">
              {copy.today} <span lang={pack.id}>{lesson.title}</span>
            </p>
            {!needsLevel ? (
              <p className="fr-ui mt-1 text-xs leading-5 text-(--fr-soft)">
                {activeTrack.label}
                {activeFocus ? ` · ${activeFocus.label}` : ""}
                {lesson.contextBrief ? ` — ${lesson.contextBrief}` : ""}
                {!guest && profile.track !== "general"
                  ? ` · ${payload.sprintProgress.currentSprintTitle} (${payload.sprintProgress.sprintCompleted}/${payload.sprintProgress.sprintTotal})`
                  : ""}
                {guest ? (
                  <>
                    {" · "}
                    <button
                      type="button"
                      onClick={() => setSettingsOpen(true)}
                      className="underline decoration-(--fr-rule) underline-offset-4 hover:text-(--fr-ink)"
                    >
                      Try another focus
                    </button>
                  </>
                ) : null}
              </p>
            ) : null}
          </>
        )}

        {!guest && !needsLevel ? (
          <button
            type="button"
            onClick={() => setCalendarOpen(true)}
            className="mt-5 w-full rounded-xl border border-(--fr-rule) bg-[color-mix(in_srgb,var(--fr-key)_3%,transparent)] p-3 text-left transition-colors hover:border-(--fr-ink)"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="fr-ui flex items-center gap-1.5 text-xs font-bold text-(--fr-ink)">
                <CalendarDays className="size-3.5 text-(--fr-mark)" aria-hidden="true" />
                {payload.streakCalendar.thisWeek.isPerfectWeek
                  ? "Perfect Week complete (7/7) ★"
                  : payload.streakCalendar.thisWeek.perfectWeekPossible
                    ? `${payload.streakCalendar.thisWeek.doneCount} done · ${payload.streakCalendar.thisWeek.remainingCount} day${payload.streakCalendar.thisWeek.remainingCount === 1 ? "" : "s"} left for a perfect week`
                    : `${payload.streakCalendar.thisWeek.doneCount}/7 this week · ${payload.streakCalendar.thisWeek.upcomingCount} day${payload.streakCalendar.thisWeek.upcomingCount === 1 ? "" : "s"} left`}
              </span>
              <span className="fr-ui shrink-0 text-[11px] font-semibold text-(--fr-key)">
                Calendar & freezes →
              </span>
            </div>
            <div className="mt-2.5 grid grid-cols-7 gap-1.5">
              {payload.streakCalendar.thisWeek.days.map((d) => {
                const isDone = d.status === "done";
                const isFrozen = d.status === "frozen";
                return (
                  <div
                    key={d.date}
                    className={`flex flex-col items-center rounded-md border py-1 ${
                      isDone
                        ? "border-(--fr-mark) bg-(--fr-mark) text-white"
                        : isFrozen
                          ? "border-(--fr-key) bg-[color-mix(in_srgb,var(--fr-key)_14%,transparent)] text-(--fr-key)"
                          : d.status === "today_pending"
                            ? "border-(--fr-mark) text-(--fr-ink)"
                            : "border-(--fr-rule) text-(--fr-soft)"
                    }`}
                  >
                    <span className="fr-ui text-[9px] font-bold">{d.shortLabel}</span>
                    {isDone ? (
                      <Check className="mt-0.5 size-3" strokeWidth={3} aria-hidden="true" />
                    ) : isFrozen ? (
                      <Snowflake className="mt-0.5 size-3" aria-hidden="true" />
                    ) : (
                      <span className="fr-ui text-[10px] leading-3 mt-0.5">{d.dayNumber}</span>
                    )}
                  </div>
                );
              })}
            </div>
          </button>
        ) : null}

        {!guest && !needsLevel && completed === 0 && !done ? (
          <section className="fr-enter mt-8 border-y border-(--fr-rule) py-4" aria-labelledby="fr-goal">
            <h2 id="fr-goal" lang={pack.id} className="fr-print text-xl font-semibold leading-8 text-(--fr-ink)">
              {copy.goal}
            </h2>
            <p className="fr-ui mb-1 text-[15px] leading-6 text-(--fr-soft)">How much time can you give most days? You can change it any time.</p>
            <CommitmentPicker value={profile.dailyMinutes} busy={pickingLevel} onChange={onCommitmentChange} />
          </section>
        ) : null}

        {/* Signed-in first run gets the two-tap setup; everyone else sees the voice hint only when their device voice is poor. */}
        {!guest && !needsLevel && completed === 0 && !done ? <FirstRunSetup /> : <VoiceNotice />}

        {payload.levelSuggestion && !needsLevel ? (
          <LevelUpNote suggestion={payload.levelSuggestion} busy={pickingLevel} onAccept={onPickLevel} />
        ) : null}

        {needsLevel ? (
          <div className="mt-8 space-y-6">
            <section aria-labelledby="fr-onboarding-goal">
              <h2 id="fr-onboarding-goal" className="fr-print text-xl font-semibold leading-8 text-(--fr-ink)">
                What are you learning {pack.name} for?
              </h2>
              <p className="fr-ui mb-3 text-sm leading-6 text-(--fr-soft)">
                Pick your real-world focus so Day 1 scenes, vocabulary, and register fit your goal.
              </p>
              <TrackPicker
                track={onboardingGoal.track}
                focus={onboardingGoal.focus}
                goalNote={onboardingGoal.goalNote}
                disabled={pickingLevel}
                onChange={setOnboardingGoal}
              />
            </section>

            <fieldset disabled={pickingLevel}>
              <legend className="fr-print text-xl font-semibold leading-8 text-(--fr-ink)">{copy.whereAreYou}</legend>
              <p className="fr-ui text-sm leading-6 text-(--fr-soft)">This sets how hard your daily scenes are. You can change both any time under {copy.settings}.</p>
              <div className="mt-4 grid gap-2">
                {LEVELS.map((level) => (
                  <OutlineButton
                    key={level}
                    onClick={() =>
                      onPickLevel(level, {
                        track: onboardingGoal.track,
                        goalFocus: onboardingGoal.focus,
                        goalNote: onboardingGoal.goalNote,
                      })
                    }
                    className="justify-start gap-4 text-left"
                  >
                    <span className="fr-print w-8 text-xl text-(--fr-key)">{level}</span>
                    <span className="font-normal">{LEVEL_HINT[level]}</span>
                  </OutlineButton>
                ))}
              </div>
            </fieldset>
          </div>
        ) : familiar ? (
          <p className="fr-ui mt-6 text-[15px] leading-8 text-(--fr-soft)">
            {plan.map((row) => row.label).join(" · ")}
            {reviewCount > 0 ? ` — ${reviewCount} to review, ${words} new` : ` — ${words} new words`}
          </p>
        ) : (
          <section className="mt-8" aria-labelledby="fr-plan">
            <h2 id="fr-plan" className="fr-ui text-sm font-bold leading-8 text-(--fr-ink)">
              {copy.plan} <span className="font-normal text-(--fr-soft)">· today&apos;s plan</span>
            </h2>
            <ol className="mt-2">
              {plan.map((row, i) => (
                <li key={row.label} className="fr-row py-2">
                  <span className="fr-note leading-8">{i + 1}</span>
                  <span lang={pack.id} className="fr-print text-xl font-semibold leading-8 text-(--fr-ink)">
                    {row.label}
                  </span>
                  <p className="fr-ui text-[15px] leading-6 text-(--fr-soft)">{row.why}</p>
                </li>
              ))}
            </ol>

            <details className="group mt-4">
              <summary className="fr-quiet cursor-pointer list-none">Why this order works</summary>
              <div className="fr-ui mt-2 space-y-3 text-[15px] leading-6 text-(--fr-soft)">
                <p>
                  <strong className="text-(--fr-ink)">Recall before you reread.</strong> Pulling a word out of memory, right before you&apos;d forget it,
                  makes it stick far longer than seeing it again. That&apos;s what the review schedule does.
                </p>
                <p>
                  <strong className="text-(--fr-ink)">Hear real sentences, not lists.</strong> Words learned inside a little story come back with their
                  grammar attached.
                </p>
                <p>
                  <strong className="text-(--fr-ink)">Produce something every day.</strong> Saying and writing one line is where you find out what you
                  can&apos;t do yet — and that&apos;s the part worth fixing.
                </p>
                <p>No magic multiplier: about ten focused minutes, every day, is what moves you.</p>
              </div>
            </details>
          </section>
        )}

        {needsLevel ? null : (
          <div className="fr-dock mt-auto">
              {streak.atRisk && !done ? (
                <p className="fr-mark mb-3 text-[17px] leading-8">Your {streak.current}-day streak ends tonight.</p>
              ) : null}
              <ActionButton onClick={onStart} meta={`≈ ${estimatedMinutes} min →`}>
                {done ? copy.startAgain : copy.start}
              </ActionButton>
              {guest ? (
                <p className="fr-ui mt-3 text-center text-sm leading-6 text-(--fr-soft)">No account needed to try. Sign in after to keep your words.</p>
              ) : null}
              {toNext !== null && stage < 3 && !done ? (
                <p className="fr-ui mt-3 text-center text-sm leading-6 text-(--fr-soft)">
                  {toNext} more page{toNext === 1 ? "" : "s"} until you {stage === 1 ? NEXT_UNLOCK[1] : NEXT_UNLOCK[2]}.
                </p>
              ) : null}
          </div>
        )}
      </main>

      <footer className="fr-ui mt-8 border-t border-(--fr-rule) pt-1 text-xs text-(--fr-soft)">
        <div className="-ml-1 flex flex-wrap items-center gap-x-3">
          {!guest && !needsLevel ? (
            <>
              <QuietButton onClick={onOpenRoleplay} className="text-xs">
                <MessageSquare className="size-4" aria-hidden="true" /> Live simulation
              </QuietButton>
              <QuietButton onClick={onOpenGroup} className="text-xs">
                <Users className="size-4" aria-hidden="true" /> {copy.myGroup}
              </QuietButton>
              <QuietButton onClick={onOpenWords} className="text-xs">
                <BookOpen className="size-4" aria-hidden="true" /> {copy.myWords}
              </QuietButton>
            </>
          ) : null}
          <QuietButton
            onClick={() => setSettingsOpen((open) => !open)}
            aria-expanded={settingsOpen}
            aria-controls="fr-settings"
            className="text-xs"
          >
            <Settings2 className="size-4" aria-hidden="true" /> {copy.settings}
          </QuietButton>
        </div>
        <p className="pb-1">
          Level {profile.level} · {profile.dailyMinutes === 60 ? "1 h" : `${profile.dailyMinutes} min`}/day · {streak.longest > 0 ? `best run ${streak.longest} days` : "day one starts today"}
        </p>
        {settingsOpen ? (
          <SettingsPanel
            id="fr-settings"
            style={style}
            onStyleChange={onStyleChange}
            guest={guest}
            level={profile.level}
            canChangeLevel={!guest && !needsLevel}
            pickingLevel={pickingLevel}
            onPickLevel={(level) => onPickLevel(level)}
            track={profile.track}
            lessonTrack={lesson.track}
            goalFocus={profile.goalFocus}
            goalNote={profile.goalNote}
            completedToday={done}
            remainingTodayRefreshes={payload.remainingTodayRefreshes}
            onTrackChange={onTrackChange}
            install={install}
            onSignIn={onSignIn}
            onSignOut={onSignOut}
            plus={payload.plus ?? false}
            variant={profile.variant}
            onVariantChange={onVariantChange}
            commitment={profile.dailyMinutes}
            onCommitmentChange={onCommitmentChange}
          />
        ) : null}
      </footer>
      <div ref={sheetEnd} aria-hidden="true" />
      {calendarOpen ? (
        <StreakCalendarModal
          today={payload.today}
          streak={streak}
          calendar={payload.streakCalendar}
          onClose={() => setCalendarOpen(false)}
        />
      ) : null}
    </div>
  );
}
