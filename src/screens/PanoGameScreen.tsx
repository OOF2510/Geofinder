import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  Alert,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  Modal,
  BackHandler,
  AppState,
  AppStateStatus,
  StyleSheet,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import { NavigationProp } from '../navigation/navigationTypes';
import { normalizeCountry, matchGuess } from '../services/geoApiUtils';
import {
  geoApiClient,
  getAppCheckToken,
  startGameSession,
  submitScore,
} from '../services/leaderAuthUtils';
import { PanoViewer } from '../utils/panoViewer';
import {
  scheduleSummaryModal,
  cancelSummaryModal,
} from '../utils/summaryTimer';

const TOTAL_ROUNDS = 10;
const GAME_STATE_STORAGE_KEY = 'geofinder.panoGameState.v1';
const GAME_STATE_MAX_AGE_MS = 1000 * 60 * 60 * 8; // 8 hours
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#121212' },
  safeArea: { flex: 1, backgroundColor: '#121212' },
  content: { alignItems: 'center', padding: 20 },
  title: {
    marginTop: 20,
    marginBottom: 20,
    fontSize: 30,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  roundText: { marginBottom: 10, color: '#FFFFFF' },
  whiteText: { color: '#FFFFFF' },
  panoWrapper: {
    width: '100%',
    height: 300,
    overflow: 'hidden',
    marginBottom: 20,
    borderRadius: 8,
  },
  guessPrompt: { marginBottom: 10, fontSize: 18, color: '#FFFFFF' },
  guessInput: {
    width: '80%',
    height: 50,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#444444',
    borderRadius: 8,
    backgroundColor: '#1E1E1E',
    paddingHorizontal: 16,
    fontSize: 16,
    color: '#FFFFFF',
  },
  button: {
    width: '80%',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    borderRadius: 999,
    paddingVertical: 12,
  },
  greenButton: { backgroundColor: '#4CAF50' },
  blueButton: { backgroundColor: '#2196F3' },
  redButton: { backgroundColor: '#F44336' },
  buttonText: {
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  feedback: { marginVertical: 16, textAlign: 'center', fontSize: 16 },
  correctFeedback: { color: '#4CAF50' },
  incorrectFeedback: { color: '#FF6B6B' },
  previousGuesses: { width: '80%' },
  previousGuessesTitle: {
    marginTop: 10,
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  incorrectGuess: { fontSize: 14, color: '#FF6B6B' },
  contributor: {
    position: 'absolute',
    bottom: 70,
    left: 20,
    right: 20,
    textAlign: 'center',
    fontSize: 12,
    color: '#888888',
  },
  scores: {
    position: 'absolute',
    bottom: 20,
    left: 20,
    right: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  scoreText: { fontSize: 16, color: '#FFFFFF' },
  modalOverlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.8)',
  },
  modalCard: {
    width: '80%',
    alignItems: 'center',
    borderRadius: 10,
    backgroundColor: '#1E1E1E',
    padding: 20,
  },
  modalTitle: {
    marginBottom: 20,
    fontSize: 24,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  modalBody: {
    marginBottom: 10,
    textAlign: 'center',
    fontSize: 18,
    color: '#FFFFFF',
  },
  newHighScore: {
    marginBottom: 20,
    fontSize: 18,
    fontWeight: '700',
    color: '#66ff00af',
  },
  modalActions: { width: '100%', alignItems: 'center', marginTop: 10 },
  leaderboardToggle: {
    marginBottom: 10,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  toggleOn: { backgroundColor: '#4CAF50' },
  toggleOff: { backgroundColor: '#9E9E9E' },
  toggleText: { fontSize: 14, color: '#FFFFFF' },
});

// Interface for panorama data
interface PanoResult {
  url: string;
  coord: {
    lat: number;
    lon: number;
  };
  contributor?: string | null;
}

interface CountryInfo {
  country: string;
  countryCode: string;
  displayName: string;
}

type PanoRound = {
  pano: PanoResult;
  countryInfo: CountryInfo | null;
};

type PersistedPanoState = {
  panoramaUrl: string | null;
  country: string | null;
  countryCode: string | null;
  displayName: string | null;
  coord: { lat: number; lon: number } | null;
  contributor: string | null;
  guess: string;
  guessCount: number;
  incorrectGuesses: string[];
  feedback: string;
  gameOver: boolean;
  currentScore: number;
  highScore: number;
  nextRound: PanoRound | null;
  roundNumber: number;
  correctAnswers: number;
  completedRounds: number;
  showGameSummary: boolean;
  gameSessionId: string | null;
  submitToLeaderboard: boolean;
  isContinued: boolean;
  savedAt?: number;
};

// Function to fetch panorama data
const getPano = async (): Promise<PanoRound | null> => {
  try {
    const token = await getAppCheckToken();
    geoApiClient.setAppCheckToken(token || null);

    const data = await geoApiClient.getPano();

    if (!data || !data.imageUrl || !data.coordinates) {
      throw new Error('Invalid API response');
    }

    const pano: PanoResult = {
      url: data.imageUrl,
      coord: {
        lat: data.coordinates.lat,
        lon: data.coordinates.lon,
      },
      contributor: data.contributor,
    };

    const normalizedCountryName = data.countryName
      ? normalizeCountry(data.countryName)
      : '';
    const normalizedCountryCode = data.countryCode
      ? data.countryCode.trim().toUpperCase()
      : '';
    const displayName =
      (data.countryName && data.countryName.trim()) ||
      normalizedCountryCode ||
      'Unknown';

    const hasCountry = Boolean(normalizedCountryName || normalizedCountryCode);

    const countryInfo: CountryInfo | null = hasCountry
      ? {
          country: normalizedCountryName || normalizedCountryCode.toLowerCase(),
          countryCode: normalizedCountryCode,
          displayName,
        }
      : null;

    return {
      pano,
      countryInfo,
    };
  } catch (error) {
    console.error('Error fetching panorama with country:', error);
    return null;
  }
};

const PanoGameScreen: React.FC = () => {
  const navigation = useNavigation<NavigationProp>();
  const [loading, setLoading] = useState<boolean>(false);
  const [panoramaUrl, setimageUrl] = useState<string | null>(null);
  const [country, setCountry] = useState<string | null>(null);
  const [countryCode, setCountryCode] = useState<string | null>(null);
  const [displayName, setDisplayName] = useState<string | null>(null);
  const [coord, setCoord] = useState<{ lat: number; lon: number } | null>(null);
  const [contributor, setContributor] = useState<string | null>(null);
  const [guess, setGuess] = useState<string>('');
  const [guessCount, setGuessCount] = useState<number>(0);
  const [incorrectGuesses, setIncorrectGuesses] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<string>('');
  const [gameOver, setGameOver] = useState<boolean>(false);
  const [currentScore, setCurrentScore] = useState<number>(0);
  const [highScore, setHighScore] = useState<number>(0);
  const [nextRound, setNextRound] = useState<PanoRound | null>(null);
  const prefetchIdRef = useRef<number>(0);
  const [roundNumber, setRoundNumber] = useState<number>(1);
  const [correctAnswers, setCorrectAnswers] = useState<number>(0);
  const [completedRounds, setCompletedRounds] = useState<number>(0);
  const [showGameSummary, setShowGameSummary] = useState<boolean>(false);
  const [gameSessionId, setGameSessionId] = useState<string | null>(null);
  const summaryTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [submitToLeaderboard, setSubmitToLeaderboard] = useState<boolean>(true);
  const [isContinued, setIsContinued] = useState<boolean>(false);
  const skipPersistRef = useRef<boolean>(false);
  const lastStateRef = useRef<PersistedPanoState | null>(null);

  const clearSummaryTimeout = (): void => {
    cancelSummaryModal(summaryTimeoutRef);
  };

  const prefetchNextRound = async (): Promise<void> => {
    const requestId: number = ++prefetchIdRef.current;
    try {
      const result = await getPano();
      if (!result) return;

      if (prefetchIdRef.current === requestId) {
        setNextRound(result);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const startGame = async (): Promise<void> => {
    clearSummaryTimeout();
    setShowGameSummary(false);
    if (completedRounds >= TOTAL_ROUNDS) {
      setCompletedRounds(0);
      setRoundNumber(1);
    }

    setLoading(true);
    setimageUrl(null);
    setCountry(null);
    setCountryCode(null);
    setDisplayName(null);
    setCoord(null);
    setContributor(null);
    setGuess('');
    setGuessCount(0);
    setIncorrectGuesses([]);
    setFeedback('');
    setGameOver(false);

    try {
      let roundData: PanoRound | null = nextRound;
      if (roundData) {
        setNextRound(null);
      } else {
        const result = await getPano();
        if (!result) {
          Alert.alert('Error', 'Could not fetch a panorama. Try again.');
          return;
        }
        roundData = result;
      }

      if (!roundData) {
        Alert.alert('Error', 'Could not fetch a panorama. Try again.');
        return;
      }

      setimageUrl(roundData.pano.url);
      setCoord(roundData.pano.coord);
      setContributor(roundData.pano.contributor ?? null);

      if (roundData.countryInfo) {
        setCountry(roundData.countryInfo.country);
        setCountryCode(roundData.countryInfo.countryCode);
        setDisplayName(roundData.countryInfo.displayName);
      } else {
        setDisplayName('Unknown');
      }

      // Only prefetch next round after the first one is loaded
      if (roundNumber > 1) {
        prefetchNextRound();
      }
    } catch (e) {
      console.error(e);
      Alert.alert('Error', 'Failed to start game.');
    } finally {
      setLoading(false);
    }
  };

  const submitGuess = (): void => {
    if (!guess.trim()) return;

    const normalizedGuess: string = normalizeCountry(guess);
    const isCorrect: boolean = matchGuess(
      normalizedGuess,
      country,
      countryCode,
    );
    const newGuessCount: number = guessCount + 1;
    setGuessCount(newGuessCount);

    if (isCorrect) {
      setFeedback(`✅ Correct! It was ${displayName}`);
      setGameOver(true);
      setCorrectAnswers(prev => prev + 1);

      let pointsEarned: number;
      if (newGuessCount === 1) {
        pointsEarned = 3;
      } else if (newGuessCount === 2) {
        pointsEarned = 2;
      } else if (newGuessCount === 3) {
        pointsEarned = 1;
      } else {
        pointsEarned = 0;
      }

      const newScore = currentScore + pointsEarned;
      setCurrentScore(newScore);

      if (newScore > highScore) {
        setHighScore(newScore);
        AsyncStorage.setItem('highScorePano', newScore.toString()).catch(
          error => console.error('Failed to save panorama high score:', error),
        );
      }
    } else {
      const newIncorrect: string[] = [...incorrectGuesses, guess];
      setIncorrectGuesses(newIncorrect);
      if (newGuessCount >= 3) {
        const coordStr: string = coord
          ? `(${coord.lat.toFixed(4)}, ${coord.lon.toFixed(4)})`
          : '';
        setFeedback(
          `❌ Game over! It was ${displayName}${
            coordStr ? ' ' + coordStr : ''
          }`,
        );
        if (isContinued) {
          const newScore = currentScore - 1;
          setCurrentScore(newScore);
        }
        setGameOver(true);
      } else {
        setFeedback(`❌ Not quite. Try again! (Guess ${newGuessCount}/3)`);
      }
    }
    setGuess('');

    // Check if round is complete
    if (isCorrect || newGuessCount >= 3) {
      setCompletedRounds(prevCompleted => {
        const updatedCompleted = prevCompleted + 1;

        if (updatedCompleted >= TOTAL_ROUNDS) {
          scheduleSummaryModal(summaryTimeoutRef, setShowGameSummary);
        } else {
          setRoundNumber(prev => prev + 1);
        }

        return updatedCompleted;
      });
    }
  };

  const continueGame = (): void => {
    clearSummaryTimeout();
    setRoundNumber(1);
    setCompletedRounds(0);
    setShowGameSummary(false);
    setIsContinued(true);
    startGame();
  };

  const persistGameState = useCallback(async (): Promise<void> => {
    const snapshot = lastStateRef.current;

    if (!snapshot || !snapshot.panoramaUrl) {
      try {
        await AsyncStorage.removeItem(GAME_STATE_STORAGE_KEY);
      } catch (error) {
        console.error('Failed to clear saved pano game state:', error);
      }
      return;
    }

    try {
      await AsyncStorage.setItem(
        GAME_STATE_STORAGE_KEY,
        JSON.stringify({ ...snapshot, savedAt: Date.now() }),
      );
    } catch (error) {
      console.error('Failed to persist pano game state:', error);
    }
  }, []);

  const clearPersistedGameState = useCallback(async (): Promise<void> => {
    try {
      await AsyncStorage.removeItem(GAME_STATE_STORAGE_KEY);
    } catch (error) {
      console.error('Failed to clear saved pano game state:', error);
    }
  }, []);

  const restorePersistedGameState = useCallback(async (): Promise<boolean> => {
    try {
      const raw = await AsyncStorage.getItem(GAME_STATE_STORAGE_KEY);
      if (!raw) return false;

      const parsed = JSON.parse(raw) as PersistedPanoState;
      if (
        !parsed ||
        typeof parsed !== 'object' ||
        !parsed.panoramaUrl ||
        typeof parsed.savedAt !== 'number'
      ) {
        await clearPersistedGameState();
        return false;
      }

      const isExpired = Date.now() - parsed.savedAt > GAME_STATE_MAX_AGE_MS;
      if (isExpired) {
        await clearPersistedGameState();
        return false;
      }

      setimageUrl(
        typeof parsed.panoramaUrl === 'string' ? parsed.panoramaUrl : null,
      );
      setCoord(
        parsed.coord &&
          typeof parsed.coord.lat === 'number' &&
          typeof parsed.coord.lon === 'number'
          ? { lat: parsed.coord.lat, lon: parsed.coord.lon }
          : null,
      );
      setContributor(
        typeof parsed.contributor === 'string' ? parsed.contributor : null,
      );
      setCountry(typeof parsed.country === 'string' ? parsed.country : null);
      setCountryCode(
        typeof parsed.countryCode === 'string' ? parsed.countryCode : null,
      );
      setDisplayName(
        typeof parsed.displayName === 'string' ? parsed.displayName : null,
      );
      setGuess(typeof parsed.guess === 'string' ? parsed.guess : '');
      setGuessCount(Number.isFinite(parsed.guessCount) ? parsed.guessCount : 0);
      setIncorrectGuesses(
        Array.isArray(parsed.incorrectGuesses) ? parsed.incorrectGuesses : [],
      );
      setFeedback(typeof parsed.feedback === 'string' ? parsed.feedback : '');
      setGameOver(Boolean(parsed.gameOver));
      setCurrentScore(
        Number.isFinite(parsed.currentScore) ? parsed.currentScore : 0,
      );
      setHighScore(Number.isFinite(parsed.highScore) ? parsed.highScore : 0);
      setNextRound(parsed.nextRound ?? null);
      setRoundNumber(
        Number.isFinite(parsed.roundNumber) ? parsed.roundNumber : 1,
      );
      setCorrectAnswers(
        Number.isFinite(parsed.correctAnswers) ? parsed.correctAnswers : 0,
      );
      setCompletedRounds(
        Number.isFinite(parsed.completedRounds) ? parsed.completedRounds : 0,
      );
      setShowGameSummary(Boolean(parsed.showGameSummary));
      setGameSessionId(
        typeof parsed.gameSessionId === 'string' ? parsed.gameSessionId : null,
      );
      setSubmitToLeaderboard(
        typeof parsed.submitToLeaderboard === 'boolean'
          ? parsed.submitToLeaderboard
          : true,
      );
      setIsContinued(Boolean(parsed.isContinued));
      setLoading(false);
      return true;
    } catch (error) {
      console.error('Failed to restore pano game state:', error);
      return false;
    }
  }, [clearPersistedGameState]);

  const storeGameSessionId = async (id: string): Promise<void> => {
    try {
      const existing = await AsyncStorage.getItem('gameSessionIds');
      const parsed: string[] = existing ? JSON.parse(existing) : [];
      // Avoid duplicates while keeping this id as the most recent
      if (!parsed.includes(id)) {
        parsed.push(id);
      }
      await AsyncStorage.setItem('gameSessionIds', JSON.stringify(parsed));
    } catch (error) {
      console.error('Failed to cache game session id:', error);
    }
  };

  const initializeGameSession = async (): Promise<void> => {
    setLoading(true);
    try {
      const session = await startGameSession();
      setGameSessionId(session.gameSessionId);
      await storeGameSessionId(session.gameSessionId);
      console.log('Game session started:', session.gameSessionId);
      await startGame();
    } catch (error) {
      console.error('Error starting game session:', error);
      Alert.alert(
        'Warning',
        'Could not start game session. Playing in offline mode.',
      );
      await startGame();
    } finally {
      setLoading(false);
    }
  };

  const handleReturnToMainMenu = async (): Promise<void> => {
    skipPersistRef.current = true;
    if (submitToLeaderboard && gameSessionId && currentScore > 0) {
      try {
        await submitScore(gameSessionId, currentScore, {
          correctAnswers,
          totalRounds: TOTAL_ROUNDS,
          roundsPlayed: completedRounds,
        });
        console.log('Score submitted successfully');
      } catch (error) {
        console.error('Error submitting score:', error);
        Alert.alert('Warning', 'Could not submit score to leaderboard.');
      }
    } else if (!submitToLeaderboard && currentScore > 0) {
      console.log('Skipping leaderboard submission per user choice');
    }
    await clearPersistedGameState();
    clearSummaryTimeout();
    setShowGameSummary(false);
    navigation.navigate('MainMenu');
  };

  useEffect(() => {
    lastStateRef.current = {
      panoramaUrl,
      country,
      countryCode,
      displayName,
      coord,
      contributor,
      guess,
      guessCount,
      incorrectGuesses,
      feedback,
      gameOver,
      currentScore,
      highScore,
      nextRound,
      roundNumber,
      correctAnswers,
      completedRounds,
      showGameSummary,
      gameSessionId,
      submitToLeaderboard,
      isContinued,
    };
  }, [
    panoramaUrl,
    country,
    countryCode,
    displayName,
    coord,
    contributor,
    guess,
    guessCount,
    incorrectGuesses,
    feedback,
    gameOver,
    currentScore,
    highScore,
    nextRound,
    roundNumber,
    correctAnswers,
    completedRounds,
    showGameSummary,
    gameSessionId,
    submitToLeaderboard,
    isContinued,
  ]);

  useEffect(() => {
    const backAction = () => {
      if (showGameSummary) {
        setShowGameSummary(false);
        return true; // Prevent default behavior
      }
      return false; // Allow default behavior
    };

    const backHandler = BackHandler.addEventListener(
      'hardwareBackPress',
      backAction,
    );
    return () => backHandler.remove();
  }, [showGameSummary]);

  useEffect(() => {
    const loadHighScore = async () => {
      try {
        const stored = await AsyncStorage.getItem('highScorePano');
        if (stored) {
          const parsedHighScore = Number(stored);
          if (Number.isFinite(parsedHighScore)) {
            setHighScore(parsedHighScore);
          }
        }
      } catch (e) {
        console.error(e);
      }
    };
    loadHighScore();
  }, []);

  useEffect(() => {
    const handleAppStateChange = (nextState: AppStateStatus) => {
      if (nextState === 'background' || nextState === 'inactive') {
        clearSummaryTimeout();
        if (!skipPersistRef.current) {
          persistGameState();
        }
      }
    };

    const subscription = AppState.addEventListener(
      'change',
      handleAppStateChange,
    );
    return () => subscription.remove();
  }, [persistGameState]);

  useEffect(() => {
    let isMounted = true;
    let prefetchAborted = false;

    const bootstrap = async () => {
      try {
        const restored = await restorePersistedGameState();
        if (!isMounted || prefetchAborted) return;

        if (restored) {
          prefetchNextRound();
          return;
        }

        await clearPersistedGameState();
        if (!isMounted || prefetchAborted) return;
        initializeGameSession();
      } catch (error) {
        console.error('Error during PanoGameScreen bootstrap:', error);
      }
    };

    bootstrap();

    return () => {
      isMounted = false;
      prefetchAborted = true;
      clearSummaryTimeout();
      if (!skipPersistRef.current) {
        persistGameState();
      } else {
        skipPersistRef.current = false;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <View style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.title}>GeoFinder Panorama</Text>
          <Text style={styles.roundText}>
            Round {roundNumber}/{TOTAL_ROUNDS}
          </Text>
          {loading && <Text style={styles.whiteText}>Loading...</Text>}
          {panoramaUrl && (
            <View style={styles.panoWrapper}>
              <PanoViewer imageUrl={panoramaUrl} />
            </View>
          )}
          {!gameOver && panoramaUrl && (
            <>
              <Text style={styles.guessPrompt}>
                Guess the country! (Guess {guessCount + 1}/3)
              </Text>
              <TextInput
                style={styles.guessInput}
                value={guess}
                onChangeText={setGuess}
                onSubmitEditing={submitGuess}
                placeholder="Enter country name"
                placeholderTextColor="#888"
              />
              <TouchableOpacity
                style={[styles.button, styles.greenButton]}
                onPress={submitGuess}
              >
                <Text style={styles.buttonText}>Submit Guess</Text>
              </TouchableOpacity>
            </>
          )}
          {feedback && (
            <Text
              style={[
                styles.feedback,
                feedback.includes('✅')
                  ? styles.correctFeedback
                  : styles.incorrectFeedback,
              ]}
            >
              {feedback}
            </Text>
          )}
          {incorrectGuesses.length > 0 && (
            <View style={styles.previousGuesses}>
              <Text style={styles.previousGuessesTitle}>Previous Guesses:</Text>
              {incorrectGuesses.map((g: string, i: number) => (
                <Text key={i} style={styles.incorrectGuess}>
                  • {g}
                </Text>
              ))}
            </View>
          )}
          {gameOver && completedRounds < TOTAL_ROUNDS && !showGameSummary && (
            <TouchableOpacity
              style={[styles.button, styles.blueButton]}
              onPress={startGame}
            >
              <Text style={styles.buttonText}>Next Game</Text>
            </TouchableOpacity>
          )}
        </ScrollView>

        <Text style={styles.contributor}>
          {contributor
            ? `Panorama by ${contributor} at Mapillary, CC-BY-SA`
            : 'Panoramas provided via Mapillary'}
        </Text>
        <View style={styles.scores}>
          <Text style={styles.scoreText}>High Score: {highScore}</Text>
          <Text style={styles.scoreText}>Score: {currentScore}</Text>
        </View>

        {/* Game Summary Modal */}
        <Modal
          visible={showGameSummary}
          transparent={true}
          animationType="slide"
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>Game Complete!</Text>
              <Text style={styles.modalBody}>
                You got {correctAnswers} out of {TOTAL_ROUNDS} correct!
              </Text>
              <Text style={styles.modalBody}>Final Score: {currentScore}</Text>
              {currentScore > highScore && (
                <Text style={styles.newHighScore}>New High Score! 🎉</Text>
              )}
              <View style={styles.modalActions}>
                <TouchableOpacity
                  style={[
                    styles.leaderboardToggle,
                    submitToLeaderboard ? styles.toggleOn : styles.toggleOff,
                  ]}
                  onPress={() => setSubmitToLeaderboard(prev => !prev)}
                >
                  <Text style={styles.toggleText}>
                    {submitToLeaderboard
                      ? 'Leaderboard: ON'
                      : 'Leaderboard: OFF'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.button, styles.greenButton]}
                  onPress={continueGame}
                >
                  <Text style={styles.buttonText}>
                    Continue Game
                    {'\n'}
                    (Lose points if you guess wrong)
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.button, styles.blueButton]}
                  onPress={async () => {
                    if (
                      submitToLeaderboard &&
                      gameSessionId &&
                      currentScore > 0
                    ) {
                      try {
                        await submitScore(gameSessionId, currentScore, {
                          correctAnswers,
                          totalRounds: TOTAL_ROUNDS,
                          roundsPlayed: completedRounds,
                        });
                        // Reset score and start fresh
                        setCurrentScore(0);
                        setCorrectAnswers(0);
                        setCompletedRounds(0);
                        setRoundNumber(1);
                        Alert.alert(
                          'Success',
                          'Score submitted to leaderboard! Starting fresh game...',
                        );
                        setIsContinued(false);
                        initializeGameSession();
                      } catch (error) {
                        console.error('Error submitting score:', error);
                        Alert.alert(
                          'Error',
                          'Could not submit score to leaderboard.',
                        );
                      }
                    } else {
                      if (!submitToLeaderboard && currentScore > 0) {
                        console.log(
                          'Starting new game without submitting score per user choice',
                        );
                      }
                      setCurrentScore(0);
                      setCorrectAnswers(0);
                      setCompletedRounds(0);
                      setRoundNumber(1);
                      setIsContinued(false);
                      initializeGameSession();
                    }
                  }}
                >
                  <Text style={styles.buttonText}>New Game</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.button, styles.redButton]}
                  onPress={handleReturnToMainMenu}
                >
                  <Text style={styles.buttonText}>Return to Main Menu</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    </View>
  );
};

export default PanoGameScreen;
