export type StreamType = 'Science' | 'Arts' | 'Commerce';

export type NavSection =
  | 'dashboard'
  | 'challenge21'
  | 'subjects'
  | 'pyq'
  | 'mocktests'
  | 'offline'
  | 'reminders'
  | 'progress';

export type SubjectId =
  | 'urdu'
  | 'hindi'
  | 'english'
  | 'physics'
  | 'chemistry'
  | 'mathematics'
  | 'biology'
  | 'history'
  | 'geography'
  | 'political_science'
  | 'economics'
  | 'accountancy'
  | 'business_studies'
  | 'psychology'
  | 'sociology'
  | 'philosophy'
  | 'home_science'
  | 'computer_science'
  | 'entrepreneurship'
  | 'music'
  | 'sanskrit'
  | 'maithili';

export type PaperCategory = 'previous_year' | 'official_model' | 'demo';
export type PublishStatus = 'published' | 'draft';
export type CollectionStatus = 'Downloaded' | 'Not Available' | 'Failed' | 'Needs Manual Import';

export interface DiscoveredPaperEntry {
  catalogKey: string;
  year: number;
  subjectId: SubjectId;
  stream: StreamType;
  title: string;
  paperCategory: PaperCategory;
  paperSet: string;
  sourceName: string;
  sourceUrl?: string;
  localPublicUrl?: string;
  isPermittedDirectDownload: boolean;
  status: CollectionStatus;
  statusReason: string;
  fileSizeBytes?: number;
  extractedCount?: number;
  linkedPdfId?: string;
  lastCheckedAt?: string;
}

export interface PyqSubjectMeta {
  id: SubjectId;
  name: string;
  hindiName: string;
  code: string;
  streams: StreamType[];
}

export type QuestionTypeLabel =
  | 'Objective (1 Mark)'
  | 'Short Answer (2 Marks)'
  | 'Long Answer (5 Marks)';

export interface ChapterItem {
  id: string;
  chapterNumber?: number;
  title: string;
  hindiTitle: string;
  weightageMarks: number;
  estimatedMinutes: number;
  keyTopics: string[];
  formulasOrPoints: string[];
  quickTip: string;
  isVerified?: boolean;
}

export interface SubjectData {
  id: SubjectId;
  name: string;
  hindiName: string;
  code: string;
  boardPattern: string;
  totalMarks: number;
  streams?: StreamType[];
  chapters: ChapterItem[];
}

export interface PyqItem {
  id: string;
  subjectId: SubjectId;
  year: number;
  type: QuestionTypeLabel;
  chapter: string;
  question: string;
  options?: string[];
  correctOptionIndex?: number;
  modelAnswer: string;
  markingNote: string;
  sourceLabel: string;
  isOfficialVerified: boolean;
  isDemo: boolean;
  paperId?: string;
  paperCategory?: PaperCategory;
  stream?: StreamType;
  paperSet?: string;
  marks?: number;
  answerVerified?: boolean;
  publishStatus?: PublishStatus;
  paperInstructions?: string;
}

export interface ImportedPdfPaper {
  id: string;
  subjectId: SubjectId;
  year: number;
  fileName: string;
  sourceLabel: string;
  addedAtIso: string;
  sizeBytes: number;
  extractedTextPreview: string;
  dataUrl?: string;
  localPublicUrl?: string;
  paperCategory: PaperCategory;
  stream: StreamType;
  paperSet: string;
  durationMinutes: number;
  totalMarks: number;
  paperInstructions: string;
  isVerified: boolean;
  publishStatus: PublishStatus;
  savedOffline: boolean;
  idbStored?: boolean;
}

export interface MockQuestion {
  id: string;
  subjectId: SubjectId;
  question: string;
  questionType?: QuestionTypeLabel;
  options: string[];
  correctIndex: number;
  explanation: string;
  sourceLabel?: string;
  year?: number;
  chapter?: string;
  marks?: number;
  answerVerified?: boolean;
  paperSet?: string;
  paperId?: string;
  paperInstructions?: string;
}

export interface MockTestSet {
  id: string;
  title: string;
  subjectLabel: string;
  durationMinutes: number;
  totalMarks: number;
  description: string;
  questions: MockQuestion[];
  paperCategory?: PaperCategory;
  paperId?: string;
  paperSet?: string;
  paperInstructions?: string;
  isVerifiedPaper?: boolean;
}

export interface ChallengeDay {
  day: number;
  week: 1 | 2 | 3;
  title: string;
  subjectFocus: string;
  tasks: {
    id: string;
    label: string;
  }[];
  mentorNote: string;
}

export interface OfflineMaterialItem {
  id: string;
  subjectId: SubjectId;
  title: string;
  category: 'Formula Sheet' | 'Chapter Summary' | 'PYQ Capsule' | 'Writing Format';
  sizeLabel: string;
  updatedYear: string;
  sections: {
    heading: string;
    points: string[];
  }[];
}

export interface StudyReminder {
  id: string;
  title: string;
  time: string; // HH:mm
  category: '21-Day Sprint' | 'PYQ Practice' | 'Mock Test' | 'Revision';
  days: string[];
  enabled: boolean;
}

export interface SubjectPerformanceStat {
  subjectId: SubjectId;
  subjectName: string;
  correct: number;
  total: number;
  accuracyPercent: number;
}

export interface MockTestResult {
  id: string;
  testId: string;
  testTitle: string;
  mode?: 'practice' | 'exam' | 'challenge';
  dateIso: string;
  score: number;
  total: number;
  obtainedMarks?: number;
  totalMarks?: number;
  correctCount?: number;
  incorrectCount?: number;
  unansweredCount?: number;
  subjectiveCount?: number;
  accuracyPercent: number;
  timeSpentSeconds: number;
  subjectBreakdown?: SubjectPerformanceStat[];
  weakChapters?: string[];
  revisionSuggestions?: string[];
}

export interface ChallengeGameStats {
  totalPoints: number;
  personalBestScore: number;
  bestStreak: number;
  roundsPlayed: number;
  dailyCompletedDates: string[];
  unlockedBadges: string[];
}

export interface StudentProfile {
  name: string;
  stream: StreamType;
  targetExamDate: string; // YYYY-MM-DD
  isOfficialExamDate: boolean;
  examDateCustomized?: boolean;
  dailyGoalHours: number;
  onboarded: boolean;
}

export interface AppProgressState {
  completedChapterIds: string[];
  solvedPyqIds: string[];
  bookmarkedPyqIds: string[];
  completedChallengeTaskIds: string[];
  dailyChallengeCompletedByDate: Record<string, string[]>;
  savedOfflineIds: string[];
  mockTestHistory: MockTestResult[];
  studyStreakDays: number;
  lastActiveDate: string;
  challengeStats: ChallengeGameStats;
}
