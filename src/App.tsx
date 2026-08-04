/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { AnimatePresence } from 'motion/react';
import { Languages, Trophy, Zap, Settings, Moon, Sun } from 'lucide-react';
import { Language, Grade, GameContent, GameType } from './types';
import { LANGUAGE_THEMES, GRADE_LABELS } from './constants';
import { generateGameContent } from './services/contentService';
import { soundService } from './services/soundService';
import { Lobby } from './components/Lobby';
import { GameContainer } from './components/GameContainer';
import { SparkleEffect } from './components/Effects';
import { AdminDashboard } from './components/AdminDashboard';
import { checkUserGeoLocation, GeoLocationResult } from './services/geoService';
import { GeoBlockedScreen } from './components/GeoBlockedScreen';

export default function App() {
  // Migrate old sproglingo_ keys to kalmar_sproglingo_ to preserve user data under new namespace
  useState(() => {
    const keys = [
      'user', 'avatar', 'onboarded', 'grade', 'scores', 'streak', 'last_play', 'history', 'achievements', 'font', 'dyslexic', 'dark'
    ];
    keys.forEach(key => {
      const oldVal = localStorage.getItem(`sproglingo_${key}`);
      if (oldVal !== null && localStorage.getItem(`kalmar_sproglingo_${key}`) === null) {
        localStorage.setItem(`kalmar_sproglingo_${key}`, oldVal);
      }
    });
    return null;
  });

  const [userName, setUserName] = useState(() => localStorage.getItem('kalmar_sproglingo_user') || '');
  const [userAvatar, setUserAvatar] = useState(() => localStorage.getItem('kalmar_sproglingo_avatar') || '🦊');
  const [isOnboarded, setIsOnboarded] = useState(() => localStorage.getItem('kalmar_sproglingo_onboarded') === 'true');
  const [selectedGameType, setSelectedGameType] = useState<GameType | 'Random'>('Random');
  const [currentGrade, setCurrentGrade] = useState<Grade>(() => {
    const saved = localStorage.getItem('kalmar_sproglingo_grade');
    return saved ? parseInt(saved) as Grade : 2;
  });
  const [currentLanguage, setCurrentLanguage] = useState<Language>('Dansk');
  const [isChallengeMode, setIsChallengeMode] = useState(false);
  const [scores, setScores] = useState<Record<Language, number>>(() => {
    const saved = localStorage.getItem('kalmar_sproglingo_scores');
    return saved ? JSON.parse(saved) : { 'Dansk': 0, 'Engelsk': 0, 'Tysk': 0, 'Fransk': 0, 'Spansk': 0 };
  });
  const [streak, setStreak] = useState(() => parseInt(localStorage.getItem('kalmar_sproglingo_streak') || '0'));
  const [lastPlayDate, setLastPlayDate] = useState(() => localStorage.getItem('kalmar_sproglingo_last_play') || '');
  const [history, setHistory] = useState<any[]>(() => {
    const saved = localStorage.getItem('kalmar_sproglingo_history');
    return saved ? JSON.parse(saved) : [];
  });
  const [unlockedAchievements, setUnlockedAchievements] = useState<string[]>(() => {
    const saved = localStorage.getItem('kalmar_sproglingo_achievements');
    return saved ? JSON.parse(saved) : [];
  });
  const [fontSize, setFontSize] = useState(() => {
    const saved = localStorage.getItem('kalmar_sproglingo_font');
    return saved ? parseInt(saved) : 100;
  });

  const [isDyslexicMode, setIsDyslexicMode] = useState(() => localStorage.getItem('kalmar_sproglingo_dyslexic') === 'true');
  const [isDarkMode, setIsDarkMode] = useState(() => localStorage.getItem('kalmar_sproglingo_dark') === 'true');
  const [isAdmin, setIsAdmin] = useState(false);
  const [geoInfo, setGeoInfo] = useState<GeoLocationResult | null>(null);
  const [isGeoChecking, setIsGeoChecking] = useState(true);

  const recheckGeo = useCallback(async () => {
    setIsGeoChecking(true);
    const result = await checkUserGeoLocation();
    setGeoInfo(result);
    setIsGeoChecking(false);
  }, []);

  useEffect(() => {
    recheckGeo();
  }, [recheckGeo]);

  // NOTE: This used to also flip `isAdmin` from a `?admin=true` URL parameter, with no
  // password check at all. Since `isAdmin` was also used to exempt visitors from the
  // Denmark-only geo-block below, that meant anyone could bypass the restriction just by
  // typing a URL. `isAdmin` is now only ever set by clicking "Admin Portal" in the Lobby
  // (which itself is only reachable once the geo-check has already passed) and no longer
  // affects the geo-block at all — the geo-block's own password-protected bypass in
  // GeoBlockedScreen is the only way past it.

  useEffect(() => { localStorage.setItem('kalmar_sproglingo_dyslexic', isDyslexicMode.toString()); }, [isDyslexicMode]);
  useEffect(() => { localStorage.setItem('kalmar_sproglingo_dark', isDarkMode.toString()); }, [isDarkMode]);
  useEffect(() => { localStorage.setItem('kalmar_sproglingo_grade', currentGrade.toString()); }, [currentGrade]);
  useEffect(() => { localStorage.setItem('kalmar_sproglingo_user', userName); }, [userName]);
  useEffect(() => { localStorage.setItem('kalmar_sproglingo_avatar', userAvatar); }, [userAvatar]);
  useEffect(() => { localStorage.setItem('kalmar_sproglingo_onboarded', isOnboarded.toString()); }, [isOnboarded]);
  useEffect(() => { localStorage.setItem('kalmar_sproglingo_scores', JSON.stringify(scores)); }, [scores]);
  useEffect(() => { localStorage.setItem('kalmar_sproglingo_streak', streak.toString()); }, [streak]);
  useEffect(() => { localStorage.setItem('kalmar_sproglingo_last_play', lastPlayDate); }, [lastPlayDate]);
  useEffect(() => { localStorage.setItem('kalmar_sproglingo_history', JSON.stringify(history)); }, [history]);
  useEffect(() => { localStorage.setItem('kalmar_sproglingo_achievements', JSON.stringify(unlockedAchievements)); }, [unlockedAchievements]);
  useEffect(() => { localStorage.setItem('kalmar_sproglingo_font', fontSize.toString()); }, [fontSize]);

  const [gameState, setGameState] = useState<'lobby' | 'playing' | 'loading'>('lobby');
  const [contents, setContents] = useState<GameContent[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [wrongAttempts, setWrongAttempts] = useState(0);
  const [feedback, setFeedback] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);
  // Running total for the level currently being played. Used instead of a single question's
  // points when we record the session to history (see handleCorrect below) — previously the
  // history entry only ever recorded the score of the *last* question answered.
  const sessionPointsRef = useRef(0);

  const startLevel = async (overrideType?: GameType | 'Random', overrideGrade?: Grade) => {
    setGameState('loading');
    setWrongAttempts(0);
    sessionPointsRef.current = 0;
    const typeToUse = overrideType || selectedGameType;
    const gradeToUseBase = overrideGrade !== undefined ? overrideGrade : currentGrade;
    const gradeToUse = isChallengeMode ? Math.min(gradeToUseBase + 1, 10) as Grade : gradeToUseBase;
    
    const types: GameType[] = ['Match', 'Audio', 'Reading', 'Grammar', 'Cloze', 'WordSort', 'LetterOrder', 'Memory'];
    const finalType = typeToUse === 'Random' ? types[Math.floor(Math.random() * types.length)] : typeToUse;
    
    const newItems = await generateGameContent(currentLanguage, gradeToUse, finalType);
    
    if (newItems?.length > 0) {
      setContents(newItems);
      setCurrentIndex(0);
      setGameState('playing');
    } else {
      setGameState('lobby');
      setFeedback({ message: "Ups! Ingen opgaver fundet her endnu.", type: 'error' });
      setTimeout(() => setFeedback(null), 3000);
    }
  };

  const handleCorrect = useCallback(() => {
    const currentItem = contents[currentIndex];
    const isPlaybackGame = currentItem?.type === 'Audio' || currentItem?.type === 'Reading';
    
    let basePoints = 10 * (isChallengeMode ? 1.5 : 1);
    
    // Halve points for each wrong attempt, except for playback games
    if (!isPlaybackGame && wrongAttempts > 0) {
      basePoints = basePoints / Math.pow(2, wrongAttempts);
    }
    
    const points = Math.max(1, Math.round(basePoints));
    sessionPointsRef.current += points;

    setScores(prev => ({ ...prev, [currentLanguage]: prev[currentLanguage] + points }));
    setFeedback({ message: `Flot! + ${points} point!`, type: 'success' });
    
    if (currentIndex < contents.length - 1) {
      soundService.playCorrect();
    } else {
      soundService.playComplete();
    }
    
    setTimeout(() => {
      if (currentIndex < contents.length - 1) {
        setCurrentIndex(v => v + 1);
        setWrongAttempts(0);
        setFeedback(null);
      } else {
        // Handle Game Completion
        const today = new Date().toISOString().split('T')[0];
        
        // Streak logic. `newStreakValue` is computed locally (rather than read back from the
        // `streak` state var) so the achievement check right below always sees today's
        // up-to-date streak instead of a possibly-stale value from before this update.
        let newStreakValue = streak;
        if (lastPlayDate !== today) {
          const yesterday = new Date();
          yesterday.setDate(yesterday.getDate() - 1);
          const yesterdayStr = yesterday.toISOString().split('T')[0];

          newStreakValue = lastPlayDate === yesterdayStr ? streak + 1 : 1;
          setStreak(newStreakValue);
          setLastPlayDate(today);
        }

        // History entry — records the total points earned across the whole level, not just
        // the last question answered.
        setHistory(prev => [...prev, {
          date: today,
          score: sessionPointsRef.current,
          language: currentLanguage,
          type: contents[0].type
        }].slice(-50)); // Keep last 50

        // Achievement checks
        const newUnlocks: string[] = [];
        if (unlockedAchievements.length === 0) newUnlocks.push('first_win');
        // streak_3 ("Spil 3 dage i træk") should fire once the streak reaches 3 days, not 2.
        if (newStreakValue >= 3 && !unlockedAchievements.includes('streak_3')) newUnlocks.push('streak_3');
        if (scores[currentLanguage] >= 100 && !unlockedAchievements.includes('points_100')) newUnlocks.push('points_100');
        if (isChallengeMode && !unlockedAchievements.includes('challenge_master')) newUnlocks.push('challenge_master');
        
        const uniqueLangs = Object.keys(scores).filter(l => scores[l as Language] > 0);
        if (uniqueLangs.length >= 3 && !unlockedAchievements.includes('polyglot')) newUnlocks.push('polyglot');

        if (newUnlocks.length > 0) {
          setUnlockedAchievements(prev => [...prev, ...newUnlocks]);
          soundService.playComplete(); // Extra sound for achievements
        }

        setGameState('lobby');
        setFeedback({ message: "Level gennemført!", type: 'info' });
      }
    }, 1500);
    // `streak`, `lastPlayDate`, `scores`, and `unlockedAchievements` are included below so the
    // game-completion logic above always reads current values instead of a stale snapshot from
    // whenever this callback was last recreated.
  }, [currentIndex, contents, currentLanguage, isChallengeMode, wrongAttempts, streak, lastPlayDate, scores, unlockedAchievements]);

  const handleWrong = useCallback((hint: string) => {
    setWrongAttempts(prev => prev + 1);
    soundService.playWrong();
    setFeedback({ message: hint, type: 'error' });
    setTimeout(() => setFeedback(null), 3000);
  }, []);

  // `isAdmin` intentionally no longer exempts a visitor from the geo-block (see note above) —
  // the only way past this screen is GeoBlockedScreen's own password-protected bypass, which
  // calls `recheckGeo` once it has set a bypass flag that `checkUserGeoLocation` recognizes.
  if (!isGeoChecking && geoInfo && !geoInfo.isDenmark) {
    return (
      <GeoBlockedScreen
        geoInfo={geoInfo}
        onRetry={recheckGeo}
        isDarkMode={isDarkMode}
      />
    );
  }

  return (
    <div className={`min-h-screen ${isDyslexicMode ? 'dyslexic-mode' : 'font-sans'} ${isDarkMode ? 'dark-mode bg-slate-950' : isDyslexicMode ? 'bg-[#FAF9F6]' : 'bg-gradient-to-br from-[#E0F2FE] via-[#F5F3FF] to-[#ECFDF5]'} transition-all`} style={{ fontSize: `${fontSize}%` }}>
      <div className={`fixed top-0 left-0 right-0 z-50 ${isDarkMode ? 'bg-slate-900/80 border-slate-800' : 'bg-white/60 border-white/80'} backdrop-blur-md border-b h-16 md:h-20 px-2 md:px-8`}>
        <div className="max-w-6xl mx-auto h-full flex items-center justify-between gap-2 md:gap-4">
          <div className="flex items-center gap-1 md:gap-2 shrink-0">
            <div className="w-8 h-8 md:w-10 md:h-10 bg-indigo-600 rounded-lg md:rounded-xl flex items-center justify-center text-white shadow-md">
              <Languages size={18} />
            </div>
            <div className="hidden sm:block">
              <h1 className={`text-sm md:text-base font-black leading-tight ${isDarkMode ? 'text-white' : 'text-indigo-900'}`}>Kalmar: SprogLingo</h1>
              <div className="flex items-center gap-1.5">
                <p className={`text-[8px] font-bold uppercase tracking-tighter ${isDarkMode ? 'text-slate-400' : 'text-indigo-400'}`}>Bolvig Solutions</p>
                <div className={`w-[2px] h-[2px] rounded-full ${isDarkMode ? 'bg-slate-700' : 'bg-indigo-200'}`} />
                <p className={`text-[8px] font-black uppercase tracking-tighter ${isDarkMode ? 'text-indigo-400' : 'text-indigo-600'}`}>{GRADE_LABELS[currentGrade]}</p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 md:gap-2 overflow-x-auto no-scrollbar py-1 flex-1 md:flex-none justify-center">
            {['Dansk', 'Engelsk', 'Tysk', 'Fransk', 'Spansk'].map((lang) => (
              <button
                key={lang}
                onClick={() => setCurrentLanguage(lang as Language)}
                className={`flex flex-col items-center px-1.5 md:px-3 py-0.5 md:py-1 rounded-lg md:rounded-xl transition-all min-w-[38px] md:min-w-[55px] ${
                  currentLanguage === lang 
                    ? 'bg-indigo-600 text-white shadow-md' 
                    : 'bg-white/40 text-gray-500 hover:bg-white/60'
                }`}
              >
                <span className="text-[8px] md:text-[10px] font-black uppercase tracking-tighter">
                  {lang === 'Engelsk' ? 'EN' : lang === 'Dansk' ? 'DA' : lang === 'Tysk' ? 'DE' : lang === 'Fransk' ? 'FR' : 'ES'}
                </span>
                <span className={`text-[7px] md:text-[8px] font-mono font-bold ${currentLanguage === lang ? 'text-white/80' : 'text-indigo-400'}`}>
                  {scores[lang as Language] || 0}
                </span>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 md:gap-2 shrink-0">
            <button
              onClick={() => setIsDarkMode(!isDarkMode)}
              className={`p-1.5 md:p-2.5 rounded-lg md:rounded-xl transition-all border ${
                isDarkMode 
                  ? 'bg-slate-800 text-yellow-400 border-slate-700' 
                  : 'bg-white/80 text-gray-500 border-gray-200 hover:border-indigo-300'
              }`}
              title="Skift tema"
            >
              {isDarkMode ? <Sun size={14} className="md:w-5 md:h-5" /> : <Moon size={14} className="md:w-5 md:h-5" />}
            </button>

            <button
              onClick={() => setIsDyslexicMode(!isDyslexicMode)}
              className={`flex items-center gap-1 px-2 py-1.5 md:px-3 md:py-2 rounded-lg md:rounded-xl text-[10px] md:text-xs font-bold transition-all border ${
                isDyslexicMode 
                  ? 'bg-indigo-600 text-white border-indigo-700 shadow-md' 
                  : isDarkMode ? 'bg-slate-800 text-slate-300 border-slate-700' : 'bg-white/80 text-gray-600 border-gray-200 hover:border-indigo-300'
              }`}
            >
              <Zap size={12} className={isDyslexicMode ? 'fill-current' : ''} />
              <span className="hidden sm:inline">Ordblind</span>
            </button>

              <button 
                onClick={() => {
                  if (gameState === 'lobby') {
                    const event = new CustomEvent('toggle-settings');
                    window.dispatchEvent(event);
                  }
                }}
                className={`p-1.5 md:p-2.5 rounded-lg md:rounded-xl transition-all border ${
                  isDarkMode ? 'bg-slate-800 text-slate-400 border-slate-700 hover:text-slate-200' : 'bg-white/80 text-indigo-400 border-gray-200 hover:border-indigo-300'
                }`}
              >
                <Settings size={16} className="md:w-5 md:h-5" />
              </button>
          </div>
        </div>
      </div>

      <div className="pt-24 md:pt-28 pb-8 px-2 md:px-6">
        <div className="absolute top-[-100px] right-[-100px] w-[500px] h-[500px] bg-purple-300 rounded-full blur-3xl opacity-30 pointer-events-none" />
        {isChallengeMode && <SparkleEffect />}

        <div className="max-w-6xl mx-auto relative z-10">
          <main>
          <AnimatePresence mode="wait">
            {gameState === 'lobby' && !isAdmin && (
              <Lobby 
                scores={scores} 
                currentGrade={currentGrade} 
                setCurrentGrade={setCurrentGrade} 
                currentLanguage={currentLanguage} 
                setCurrentLanguage={setCurrentLanguage} 
                isChallengeMode={isChallengeMode} 
                setIsChallengeMode={setIsChallengeMode} 
                onStart={startLevel}
                userName={userName}
                setUserName={setUserName}
                userAvatar={userAvatar}
                setUserAvatar={setUserAvatar}
                isOnboarded={isOnboarded}
                setIsOnboarded={setIsOnboarded}
                selectedGameType={selectedGameType}
                setSelectedGameType={setSelectedGameType}
                isDarkMode={isDarkMode}
                onAdminClick={() => setIsAdmin(true)}
                streak={streak}
                history={history}
                achievements={unlockedAchievements}
              />
            )}
            {isAdmin && (
              <AdminDashboard 
                isDarkMode={isDarkMode}
                onExit={() => setIsAdmin(false)}
              />
            )}
            {gameState === 'playing' && (
              <GameContainer 
                contents={contents} 
                currentIndex={currentIndex} 
                currentLanguage={currentLanguage} 
                onCorrect={handleCorrect} 
                onWrong={handleWrong} 
                onExit={() => setGameState('lobby')} 
                feedback={feedback} 
                isDarkMode={isDarkMode}
              />
            )}
            {gameState === 'loading' && <div className="glass-card p-32 text-center space-y-4"><div className="w-16 h-16 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto" /><h2 className="text-xl font-bold">Gør klar...</h2></div>}
          </AnimatePresence>
        </main>
      </div>
    </div>
  </div>
);
}
