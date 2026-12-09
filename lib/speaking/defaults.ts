import { getCurriculumDay } from "./curriculum";
import type {
  DailySession,
  SeriesTypeId,
  SessionGoalId,
  VoiceBlueprintRecord,
} from "./types";

export function inferDefaultSeriesType(dayNumber: number): SeriesTypeId {
  // Week 3 & Week 5 & technical teaching -> Discovery; Weeks 1-2, 6, 9, 10 -> Trust; Weeks 4, 7, 8, 11-13 -> Authority
  if ((dayNumber >= 15 && dayNumber <= 21) || dayNumber === 31 || dayNumber === 32 || dayNumber === 36 || dayNumber === 82 || dayNumber === 86) {
    return "discovery";
  }
  if ((dayNumber >= 22 && dayNumber <= 30) || (dayNumber >= 33 && dayNumber <= 39) || (dayNumber >= 45 && dayNumber <= 60) || (dayNumber >= 75 && dayNumber <= 90)) {
    return "authority";
  }
  return "trust";
}

export function inferDefaultSessionGoal(series: SeriesTypeId): SessionGoalId {
  switch (series) {
    case "discovery":
      return "explain_clearly";
    case "trust":
      return "build_trust";
    case "authority":
      return "share_conviction";
  }
}

export function createEmptySession(dayNumber: number): DailySession {
  const day = getCurriculumDay(dayNumber);
  const seriesType = inferDefaultSeriesType(dayNumber);
  return {
    dayNumber,
    status: "not_started",
    prepCompleted: false,
    firstTakeCompleted: false,
    firstRecordingUrl: "",
    firstRecordingDuration: "",
    firstRecordingMinutes: 0,
    reviewCompleted: false,
    secondTakeCompleted: false,
    secondRecordingUrl: "",
    secondRecordingDuration: "",
    finalRecordingUrl: "",
    preparationNotes: "",
    premPoint: "",
    premReason: "",
    premExample: "",
    premMeaning: "",
    selectedAudience: day?.recommendedAudience ?? "mixed",
    selectedFormat: day?.recommendedFormat ?? "conversational_talk",
    seriesType,
    sessionGoal: inferDefaultSessionGoal(seriesType),
    xTakesCount: 0,
    xTakes: [],
    dailyLearningSummary: "",
    linkedBuildingIds: [],
    linkedBookIds: [],
    linkedLearningIds: [],
    linkedProjectIds: [],
    carouselSlides: [],
    practiceOnly: false,
    isPublic: false,
    audienceInteractionsCount: 0,
    reflectionWhatWorked: "",
    reflectionWeakest: "",
    reflectionLostTrain: "",
    reflectionImproveTomorrow: "",
    reflectionWhatLearned: "",
    reflectionNotes: "",
    completedAt: null,
    updatedAt: null,
  };
}

export function createDefaultVoiceBlueprint(): VoiceBlueprintRecord {
  return {
    positioning: "Engineer. Writer. Builder.",
    targetAudience:
      "Engineers, founders, ambitious students, and curious builders who care about systems thinking and honest craft.",
    storyFourLines: "",
    industryContrarian: "",
    startingPoint: "",
    anchorStories: [
      {
        id: "story-1",
        title: "Zamir — turning written emotion into music across 10 languages",
        lesson: "Distribution and emotional resonance matter as much as clean code.",
        summary: "",
      },
      {
        id: "story-2",
        title: "CoinSafe — abstracting passkeys & gas for ordinary users",
        lesson: "Good engineering hides complexity rather than showcasing it.",
        summary: "",
      },
      {
        id: "story-3",
        title: "Learning Rust & systems programming in public",
        lesson: "Building real programs forces clarity faster than watching tutorials.",
        summary: "",
      },
      {
        id: "story-4",
        title: "A mistake or technical assumption that broke",
        lesson: "",
        summary: "",
      },
      {
        id: "story-5",
        title: "Personal turning point / Nigeria & education perspective",
        lesson: "",
        summary: "",
      },
    ],
    primaryPlatforms: ["tiktok", "x"],
    updatedAt: null,
  };
}
