import { useCallback, useEffect, useState } from 'react';
import { BellRing, X } from 'lucide-react';
import { AppShell } from './components/AppShell';
import { Challenge21DaysView } from './components/Challenge21DaysView';
import { MockTestView } from './components/MockTestView';
import { OfflineMaterialView } from './components/OfflineMaterialView';
import { OverviewDashboard } from './components/OverviewDashboard';
import { ProgressView } from './components/ProgressView';
import { PyqBankView } from './components/PyqBankView';
import { RemindersView } from './components/RemindersView';
import { SplashScreen } from './components/SplashScreen';
import { SubjectsView } from './components/SubjectsView';
import { WelcomeScreen } from './components/WelcomeScreen';
import { BRAND_NAME, getTodayKey } from './data/biharBoardData';
import {
  AppProgressState,
  MockTestResult,
  NavSection,
  StudentProfile,
  StudyReminder,
  SubjectId,
} from './types';
import {
  DEFAULT_PROGRESS,
  HourlyReminderSettings,
  loadHourlySettings,
  loadProfile,
  loadProgress,
  loadReminders,
  playGentleChime,
  saveHourlySettings,
  saveProfile,
  saveProgress,
  saveReminders,
} from './utils/storage';
import { getRemainingCountdown } from './utils/countdown';

import { LanguageType, getStoredLanguage, saveStoredLanguage, t } from './utils/i18n';

type AppStage = 'splash' | 'welcome' | 'dashboard';

export default function App() {
  const [profile, setProfile] = useState<StudentProfile>(() => loadProfile());
  const [progress, setProgress] = useState<AppProgressState>(() => loadProgress());
  const [reminders, setReminders] = useState<StudyReminder[]>(() => loadReminders());
  const [hourlySettings, setHourlySettings] = useState<HourlyReminderSettings>(() => loadHourlySettings());
  const [lang, setLang] = useState<LanguageType>(() => getStoredLanguage());
  const [showHourlyPopup, setShowHourlyPopup] = useState(false);
  const [hourlyMsgIndex, setHourlyMsgIndex] = useState(0);

  useEffect(() => {
    saveStoredLanguage(lang);
  }, [lang]);

  useEffect(() => {
    saveHourlySettings(hourlySettings);
  }, [hourlySettings]);

  // Hourly study reminder check every 30 seconds
  useEffect(() => {
    if (!hourlySettings.enabled) return;
    const intervalMs = hourlySettings.intervalMinutes * 60 * 1000;
    const checkTimer = setInterval(() => {
      const lastTrigger = parseInt(localStorage.getItem('target_achiever_last_hourly_ts') || String(Date.now()), 10);
      const now = Date.now();
      if (now - lastTrigger >= intervalMs) {
        playGentleChime();
        setHourlyMsgIndex((prev) => (prev + 1) % 3);
        setShowHourlyPopup(true);
        localStorage.setItem('target_achiever_last_hourly_ts', String(now));
      }
    }, 30000);
    return () => clearInterval(checkTimer);
  }, [hourlySettings]);

  const [stage, setStage] = useState<AppStage>('splash');
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [selectedSubjectId, setSelectedSubjectId] = useState<SubjectId | null>(null);
  const [activeAlertBanner, setActiveAlertBanner] = useState<string | null>(null);
  const [lastTriggeredMinute, setLastTriggeredMinute] = useState<string>('');
  const [pendingLaunch, setPendingLaunch] = useState<{
    testId: string;
    mode: 'practice' | 'exam';
  } | null>(null);

  const handleSplashComplete = useCallback(() => {
    setStage((curr) => (curr === 'splash' ? (profile.onboarded ? 'dashboard' : 'welcome') : curr));
  }, [profile.onboarded]);

  useEffect(() => {
    saveProfile(profile);
  }, [profile]);

  useEffect(() => {
    saveProgress(progress);
  }, [progress]);

  useEffect(() => {
    saveReminders(reminders);
  }, [reminders]);

  // Check active local reminders every 15 seconds
  useEffect(() => {
    const checkReminders = () => {
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const hhmm = `${hh}:${mm}`;
      const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      const todayShort = dayNames[now.getDay()];

      if (hhmm === lastTriggeredMinute) return;

      const matching = reminders.find(
        (r) => r.enabled && r.time === hhmm && r.days.includes(todayShort)
      );
      if (matching) {
        setLastTriggeredMinute(hhmm);
        playGentleChime();
        setActiveAlertBanner(`${matching.title} (${matching.time})`);
        if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
          try {
            new Notification(BRAND_NAME, { body: matching.title });
          } catch {
            // ignore notification errors in restricted contexts
          }
        }
      }
    };

    const timer = setInterval(checkReminders, 15000);
    return () => clearInterval(timer);
  }, [reminders, lastTriggeredMinute]);

  const toggleFromArray = (arr: string[], id: string) =>
    arr.includes(id) ? arr.filter((item) => item !== id) : [...arr, id];

  const handleToggleDailyTask = (taskId: string) => {
    const todayKey = getTodayKey();
    setProgress((prev) => {
      const current = prev.dailyChallengeCompletedByDate[todayKey] || [];
      return {
        ...prev,
        dailyChallengeCompletedByDate: {
          ...prev.dailyChallengeCompletedByDate,
          [todayKey]: toggleFromArray(current, taskId),
        },
      };
    });
  };

  const handleToggleChallengeTask = (taskId: string) => {
    setProgress((prev) => ({
      ...prev,
      completedChallengeTaskIds: toggleFromArray(prev.completedChallengeTaskIds, taskId),
    }));
  };

  const handleToggleChapter = (chapterId: string) => {
    setProgress((prev) => ({
      ...prev,
      completedChapterIds: toggleFromArray(prev.completedChapterIds, chapterId),
    }));
  };

  const handleToggleSolvedPyq = (pyqId: string) => {
    setProgress((prev) => ({
      ...prev,
      solvedPyqIds: toggleFromArray(prev.solvedPyqIds, pyqId),
    }));
  };

  const handleToggleBookmarkPyq = (pyqId: string) => {
    setProgress((prev) => ({
      ...prev,
      bookmarkedPyqIds: toggleFromArray(prev.bookmarkedPyqIds, pyqId),
    }));
  };

  const handleSaveMockResult = (result: MockTestResult) => {
    setProgress((prev) => ({
      ...prev,
      mockTestHistory: [result, ...prev.mockTestHistory],
    }));
  };

  const handleToggleSavedOffline = (materialId: string) => {
    setProgress((prev) => ({
      ...prev,
      savedOfflineIds: toggleFromArray(prev.savedOfflineIds, materialId),
    }));
  };

  const handleAddReminder = (reminder: StudyReminder) => {
    setReminders((prev) => [reminder, ...prev]);
  };

  const handleToggleReminder = (id: string) => {
    setReminders((prev) => prev.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r)));
  };

  const handleDeleteReminder = (id: string) => {
    setReminders((prev) => prev.filter((r) => r.id !== id));
  };

  const daysRemaining = getRemainingCountdown(profile.targetExamDate).days;

  if (stage === 'splash') {
    return <SplashScreen onComplete={handleSplashComplete} />;
  }

  if (stage === 'welcome') {
    return (
      <WelcomeScreen
        profile={profile}
        lang={lang}
        onToggleLang={setLang}
        onEnterDashboard={(updated) => {
          setProfile(updated);
          setStage('dashboard');
        }}
      />
    );
  }

  return (
    <AppShell
      activeSection={activeSection}
      onSelectSection={setActiveSection}
      profile={profile}
      daysRemaining={daysRemaining}
      lang={lang}
      onToggleLang={setLang}
      onOpenWelcome={() => setStage('welcome')}
      onReplaySplash={() => setStage('splash')}
    >
      {activeAlertBanner && (
        <div className="mb-5 bg-blue-700 text-white rounded-xl px-4 py-3 flex items-center justify-between gap-3 shadow-sm no-print">
          <div className="flex items-center gap-2.5 text-sm font-semibold">
            <BellRing className="w-4 h-4 shrink-0" />
            <span>{activeAlertBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setActiveAlertBanner(null)}
            aria-label="Dismiss reminder alert"
            className="p-1 rounded-lg hover:bg-blue-600 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {activeSection === 'dashboard' && (
        <OverviewDashboard
          profile={profile}
          progress={progress}
          reminders={reminders}
          lang={lang}
          onNavigate={setActiveSection}
          onOpenSubject={(subId) => {
            setSelectedSubjectId(subId);
            setActiveSection('subjects');
          }}
          onOpenWelcome={() => setStage('welcome')}
          onToggleDailyTask={handleToggleDailyTask}
          onUpdateExamSchedule={(newDate, isOfficial, customized) =>
            setProfile((p) => ({
              ...p,
              targetExamDate: newDate,
              isOfficialExamDate: isOfficial,
              examDateCustomized: customized,
            }))
          }
        />
      )}

      {activeSection === 'challenge21' && (
        <Challenge21DaysView
          progress={progress}
          onToggleChallengeTask={handleToggleChallengeTask}
        />
      )}

      {activeSection === 'subjects' && (
        <SubjectsView
          progress={progress}
          lang={lang}
          onToggleChapter={handleToggleChapter}
          initialSubjectId={selectedSubjectId}
          onSaveResult={handleSaveMockResult}
          onUpdateChallengeStats={(nextStats) =>
            setProgress((prev) => ({ ...prev, challengeStats: nextStats }))
          }
        />
      )}

      {activeSection === 'pyq' && (
        <PyqBankView
          progress={progress}
          defaultStream={profile.stream}
          onToggleSolved={handleToggleSolvedPyq}
          onToggleBookmark={handleToggleBookmarkPyq}
          onLaunchPaperInTest={(testId, mode) => {
            setPendingLaunch({ testId, mode });
            setActiveSection('mocktests');
          }}
        />
      )}

      {activeSection === 'mocktests' && (
        <MockTestView
          progress={progress}
          lang={lang}
          onSaveResult={handleSaveMockResult}
          onUpdateChallengeStats={(nextStats) =>
            setProgress((prev) => ({ ...prev, challengeStats: nextStats }))
          }
          pendingLaunch={pendingLaunch}
          onClearPendingLaunch={() => setPendingLaunch(null)}
        />
      )}

      {activeSection === 'offline' && (
        <OfflineMaterialView
          progress={progress}
          onToggleSavedOffline={handleToggleSavedOffline}
        />
      )}

      {activeSection === 'reminders' && (
        <RemindersView
          reminders={reminders}
          onAddReminder={handleAddReminder}
          onToggleReminder={handleToggleReminder}
          onDeleteReminder={handleDeleteReminder}
          onTriggerPreviewAlert={(msg) => setActiveAlertBanner(msg)}
          hourlySettings={hourlySettings}
          onUpdateHourlySettings={setHourlySettings}
        />
      )}

      {activeSection === 'progress' && (
        <ProgressView
          profile={profile}
          progress={progress}
          onResetProgress={() => setProgress(DEFAULT_PROGRESS)}
        />
      )}

      {/* Hourly Study Reminder Modal Popup */}
      {showHourlyPopup && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#071A36]/70 backdrop-blur-xs p-4 no-print animate-fade-in"
          role="dialog"
          aria-modal="true"
          dir={lang === 'urdu' ? 'rtl' : 'ltr'}
        >
          <div className="bg-white border-2 border-amber-400 rounded-2xl max-w-md w-full p-6 space-y-5 shadow-2xl text-center">
            <div className="w-14 h-14 bg-amber-100 text-amber-700 rounded-full flex items-center justify-center mx-auto shadow-inner">
              <span className="text-2xl">⏰</span>
            </div>

            <div className="space-y-2">
              <h3 className="font-display text-xl font-extrabold text-[#071A36]">
                {lang === 'urdu'
                  ? hourlyMsgIndex === 0
                    ? 'پڑھائی کا وقت ہو گیا ہے!'
                    : hourlyMsgIndex === 1
                    ? 'اپنے ہدف پر توجہ دیں!'
                    : 'تسلسل ہی کامیابی کی کنجی ہے!'
                  : hourlyMsgIndex === 0
                  ? 'Time to Study!'
                  : hourlyMsgIndex === 1
                  ? 'Focus on Your Goal!'
                  : 'Consistency Beats Talent!'}
              </h3>
              <p className="font-display text-base font-bold text-amber-700">
                {hourlyMsgIndex === 0
                  ? 'पढ़ाई का समय हो गया है!'
                  : hourlyMsgIndex === 1
                  ? 'अपने लक्ष्य पर ध्यान दें!'
                  : 'निरंतरता ही सफलता की कुंजी है!'}
              </p>
              <p className="text-xs text-slate-600 leading-relaxed pt-1">
                {lang === 'urdu'
                  ? 'آپ کا بہار بورڈ 2028 امتحان قریب آ رہا ہے۔ ابھی ایک مختصر باب وار کوئز حل کریں!'
                  : lang === 'hi'
                  ? hourlyMsgIndex === 0
                    ? 'आपकी बिहार बोर्ड 2028 परीक्षा नजदीक आ रही है। लगातार आगे बढ़ते रहें!'
                    : hourlyMsgIndex === 1
                    ? 'एक घंटा पूरा हो गया है। अपना अध्ययन लक्ष्य पूरा करें और क्विज़ हल करें!'
                    : '10 मिनट का अध्याय-वार वस्तुनिष्ठ क्विज़ लें या मुख्य सूत्र दोहराएं।'
                  : hourlyMsgIndex === 0
                  ? 'Your Bihar Board 2028 Exam is getting closer. Keep pushing forward!'
                  : hourlyMsgIndex === 1
                  ? 'One hour has passed. Complete your study goal and take a quiz!'
                  : 'Take a quick 10-minute chapter objective quiz or review formulas.'}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowHourlyPopup(false)}
                className="py-2.5 px-4 rounded-xl border border-slate-300 text-slate-700 font-semibold text-xs hover:bg-slate-50 transition-colors"
              >
                {t('remindMeLater', lang)}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowHourlyPopup(false);
                  setActiveSection('subjects');
                }}
                className="py-2.5 px-4 rounded-xl bg-[#071A36] hover:bg-[#123F7A] text-white font-bold text-xs transition-colors shadow-md"
              >
                {t('startStudy', lang)}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
