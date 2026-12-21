import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  View,
  Text,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Image,
  ActivityIndicator,
  BackHandler,
  Modal,
  AppState,
  AppStateStatus,
  StyleSheet,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import ImageViewer from 'react-native-image-zoom-viewer';
import type { PrefetchedRound } from '../services/geoApiUtils';
import { normalizeCountry } from '../services/geoApiUtils';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  AiDuelApiError,
  AiDuelGuessResponse,
  AiDuelHistoryEntry,
  AiDuelRound,
  AiDuelScores,
  AiDuelStatus,
  startAiMatch,
  submitAiGuess,
} from '../services/aiDuelUtils';
import {
  NavigationProp,
  RootStackParamList,
} from '../navigation/navigationTypes';

const formatCountry = (value?: string | null): string => {
  if (!value) return 'Unknown';
  const normalized = normalizeCountry(value);
  if (!normalized) return value;
  return value
    .split(' ')
    .filter(Boolean)
    .map(part => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
};

const formatConfidence = (confidence?: number | null): string => {
  if (typeof confidence !== 'number') return '--';
  return `${Math.round(confidence * 100)}%`;
};

const formatCoordinates = (
  coords?: { lat?: number; lon?: number } | null,
): string | null => {
  if (
    !coords ||
    typeof coords.lat !== 'number' ||
    typeof coords.lon !== 'number'
  ) {
    return null;
  }
  return `${coords.lat.toFixed(4)}, ${coords.lon.toFixed(4)}`;
};

const DEFAULT_SCORES: AiDuelScores = { player: 0, ai: 0 };
const STATE_STORAGE_KEY = 'geofinder.aiDuelState.v1';
const STATE_MAX_AGE_MS = 1000 * 60 * 60 * 8; // 8 hours
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#121212' },
  safeArea: { flex: 1, backgroundColor: '#121212' },
  content: { padding: 20, paddingBottom: 40 },
  title: {
    marginBottom: 12,
    fontSize: 30,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  description: {
    marginBottom: 16,
    fontSize: 14,
    lineHeight: 20,
    color: '#CCCCCC',
  },
  actionRow: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 20 },
  actionButton: {
    marginRight: 12,
    marginBottom: 12,
    borderRadius: 24,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  backButton: {
    borderWidth: 1,
    borderColor: '#444444',
    backgroundColor: '#1E1E1E',
  },
  restartButton: { backgroundColor: '#2196F3' },
  disabled: { opacity: 0.6 },
  actionButtonText: {
    textAlign: 'center',
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  errorBox: {
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#D32F2F',
    borderRadius: 12,
    backgroundColor: '#3D1F1F',
    padding: 12,
  },
  errorText: { fontSize: 14, color: '#FFB4A4' },
  card: {
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#2A2A2A',
    borderRadius: 16,
    backgroundColor: '#1E1E1E',
    padding: 16,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  roundLabel: { fontSize: 16, fontWeight: '600', color: '#FFFFFF' },
  scorePill: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 20,
    backgroundColor: '#252525',
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  scorePillText: { fontSize: 14, fontWeight: '600', color: '#FFFFFF' },
  versusText: { marginHorizontal: 8, fontSize: 12, color: '#888888' },
  imageButton: {
    width: '100%',
    overflow: 'hidden',
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#2A2A2A',
    borderRadius: 12,
    backgroundColor: '#000000',
  },
  image: { width: '100%', height: 200 },
  imagePlaceholder: {
    height: 200,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0D0D0D',
  },
  loadingText: { marginTop: 10, fontSize: 14, color: '#CCCCCC' },
  contributor: {
    marginBottom: 16,
    textAlign: 'center',
    fontSize: 12,
    color: '#888888',
  },
  prompt: { marginBottom: 10, fontSize: 16, color: '#FFFFFF' },
  guessInput: {
    width: '100%',
    height: 50,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#444444',
    borderRadius: 10,
    backgroundColor: '#1E1E1E',
    paddingHorizontal: 16,
    fontSize: 16,
    color: '#FFFFFF',
  },
  primaryAction: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 24,
    backgroundColor: '#046C4E',
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  nextAction: { backgroundColor: '#2196F3' },
  actionText: {
    textAlign: 'center',
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  completedBox: {
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#2E7D32',
    borderRadius: 12,
    backgroundColor: '#1B422E',
    padding: 12,
  },
  completedText: { textAlign: 'center', fontSize: 14, color: '#A5D6A7' },
  sectionTitle: {
    marginBottom: 12,
    fontSize: 18,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  resultContent: { marginTop: 4 },
  detailText: { marginBottom: 4, fontSize: 14, color: '#DDDDDD' },
  detailLabel: { fontWeight: '600', color: '#FFFFFF' },
  resultBox: { marginTop: 8, borderWidth: 1, borderRadius: 12, padding: 14 },
  playerCorrect: {
    borderColor: 'rgba(76,175,80,0.4)',
    backgroundColor: 'rgba(76,175,80,0.15)',
  },
  playerIncorrect: {
    borderColor: 'rgba(244,67,54,0.4)',
    backgroundColor: 'rgba(244,67,54,0.15)',
  },
  aiResult: {
    marginTop: 12,
    borderWidth: 1,
    borderColor: 'rgba(33,150,243,0.4)',
    borderRadius: 12,
    backgroundColor: 'rgba(33,150,243,0.15)',
    padding: 14,
  },
  label: {
    fontSize: 12,
    letterSpacing: 2,
    textTransform: 'uppercase',
    color: '#FFFFFF',
  },
  aiLabel: { color: '#90CAF9' },
  resultValue: {
    marginTop: 6,
    fontSize: 18,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  resultMeta: { marginTop: 4, fontSize: 12, color: '#FFFFFF' },
  aiMeta: { color: '#90CAF9' },
  aiExplanation: {
    marginTop: 10,
    fontSize: 14,
    lineHeight: 20,
    color: '#E3F2FD',
  },
  aiFallback: { marginTop: 8, fontSize: 12, color: '#90CAF9' },
  mutedText: { fontSize: 14, lineHeight: 20, color: '#AAAAAA' },
  historyItem: {
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#2F2F2F',
    borderRadius: 12,
    backgroundColor: '#232323',
    padding: 14,
  },
  historyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  historyRound: { fontSize: 14, fontWeight: '600', color: '#FFFFFF' },
  historyCountry: { fontSize: 13, color: '#BBBBBB' },
  resultPair: { flexDirection: 'row', justifyContent: 'flex-start' },
  historyResult: { flex: 1, borderWidth: 1, borderRadius: 12, padding: 12 },
  playerHistory: { marginRight: 6 },
  aiHistory: { marginLeft: 6 },
  aiHistoryCorrect: {
    borderColor: 'rgba(33,150,243,0.4)',
    backgroundColor: 'rgba(33,150,243,0.15)',
  },
  aiHistoryMissing: {
    borderColor: 'rgba(255,255,255,0.1)',
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  historyValue: {
    marginTop: 6,
    fontSize: 15,
    fontWeight: '600',
    color: '#FFFFFF',
  },
}); // 8 hours

type PersistedAiDuelState = {
  matchId: string | null;
  currentRound: AiDuelRound | null;
  queuedRound: AiDuelRound | null;
  totalRounds: number;
  scores: AiDuelScores;
  status: AiDuelStatus;
  guess: string;
  latestResult: AiDuelGuessResponse | null;
  history: AiDuelHistoryEntry[];
  prefetchedImageUrl: string | null;
  prefetchedRoundUrl: string | null;
  errorMessage: string;
  savedAt?: number;
};

const AiDuel: React.FC = () => {
  const navigation = useNavigation<NavigationProp>();
  const route = useRoute<RouteProp<RootStackParamList, 'AiDuel'>>();
  const initialPrefetchedRound: PrefetchedRound | null =
    route.params?.prefetchedRound ?? null;
  const prefetchedRoundUrl: string | null =
    initialPrefetchedRound?.image.url ?? null;

  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [matchId, setMatchId] = useState<string | null>(null);
  const [currentRound, setCurrentRound] = useState<AiDuelRound | null>(null);
  const [queuedRound, setQueuedRound] = useState<AiDuelRound | null>(null);
  const [totalRounds, setTotalRounds] = useState<number>(0);
  const [scores, setScores] = useState<AiDuelScores>({ ...DEFAULT_SCORES });
  const [status, setStatus] = useState<AiDuelStatus>('in-progress');
  const [guess, setGuess] = useState<string>('');
  const [latestResult, setLatestResult] = useState<AiDuelGuessResponse | null>(
    null,
  );
  const [history, setHistory] = useState<AiDuelHistoryEntry[]>([]);
  const [zoomImage, setZoomImage] = useState<boolean>(false);
  const [prefetchedImageUrl, setPrefetchedImageUrl] = useState<string | null>(
    prefetchedRoundUrl,
  );
  const lastStateRef = useRef<PersistedAiDuelState | null>(null);
  const skipPersistRef = useRef(false);

  useEffect(() => {
    setPrefetchedImageUrl(prefetchedRoundUrl);
  }, [prefetchedRoundUrl]);

  const resetState = useCallback((): void => {
    setGuess('');
    setScores({ ...DEFAULT_SCORES });
    setQueuedRound(null);
    setLatestResult(null);
    setHistory([]);
    setStatus('in-progress');
    setErrorMessage('');
    setCurrentRound(null);
    setMatchId(null);
  }, []);

  useEffect(() => {
    lastStateRef.current = {
      matchId,
      currentRound,
      queuedRound,
      totalRounds,
      scores,
      status,
      guess,
      latestResult,
      history,
      prefetchedImageUrl,
      prefetchedRoundUrl,
      errorMessage,
    };
  }, [
    currentRound,
    errorMessage,
    guess,
    history,
    latestResult,
    matchId,
    prefetchedImageUrl,
    prefetchedRoundUrl,
    queuedRound,
    scores,
    status,
    totalRounds,
  ]);

  const persistAiDuelState = useCallback(async (): Promise<void> => {
    const snapshot = lastStateRef.current;

    if (
      !snapshot ||
      (!snapshot.matchId &&
        !snapshot.prefetchedImageUrl &&
        !snapshot.currentRound)
    ) {
      try {
        await AsyncStorage.removeItem(STATE_STORAGE_KEY);
      } catch (error) {
        console.error('Failed to clear saved AI duel state:', error);
      }
      return;
    }

    try {
      await AsyncStorage.setItem(
        STATE_STORAGE_KEY,
        JSON.stringify({ ...snapshot, savedAt: Date.now() }),
      );
    } catch (error) {
      console.error('Failed to persist AI duel state:', error);
    }
  }, []);

  const clearPersistedAiDuelState = useCallback(async (): Promise<void> => {
    try {
      await AsyncStorage.removeItem(STATE_STORAGE_KEY);
    } catch (error) {
      console.error('Failed to clear saved AI duel state:', error);
    }
  }, []);

  const restorePersistedAiDuelState =
    useCallback(async (): Promise<boolean> => {
      try {
        const raw = await AsyncStorage.getItem(STATE_STORAGE_KEY);
        if (!raw) return false;

        const parsed = JSON.parse(raw) as PersistedAiDuelState;
        if (!parsed || typeof parsed.savedAt !== 'number') {
          await clearPersistedAiDuelState();
          return false;
        }

        const isExpired = Date.now() - parsed.savedAt > STATE_MAX_AGE_MS;
        if (isExpired) {
          await clearPersistedAiDuelState();
          return false;
        }

        setMatchId(typeof parsed.matchId === 'string' ? parsed.matchId : null);
        setCurrentRound(parsed.currentRound ?? null);
        setQueuedRound(parsed.queuedRound ?? null);
        setTotalRounds(
          Number.isFinite(parsed.totalRounds) ? parsed.totalRounds : 0,
        );
        setScores(parsed.scores ?? { ...DEFAULT_SCORES });
        setStatus(parsed.status ?? 'in-progress');
        setGuess(typeof parsed.guess === 'string' ? parsed.guess : '');
        setLatestResult(parsed.latestResult ?? null);
        setHistory(Array.isArray(parsed.history) ? parsed.history : []);
        setPrefetchedImageUrl(
          typeof parsed.prefetchedImageUrl === 'string'
            ? parsed.prefetchedImageUrl
            : parsed.prefetchedRoundUrl ?? null,
        );
        setErrorMessage(
          typeof parsed.errorMessage === 'string' ? parsed.errorMessage : '',
        );
        setLoading(false);
        setSubmitting(false);
        setZoomImage(false);
        return Boolean(parsed.matchId || parsed.currentRound);
      } catch (error) {
        console.error('Failed to restore AI duel state:', error);
        return false;
      }
    }, [clearPersistedAiDuelState]);

  const bootstrap = useCallback(async (): Promise<void> => {
    setLoading(true);
    await clearPersistedAiDuelState();
    resetState();
    try {
      const response = await startAiMatch();
      if (!response?.matchId || !response.round) {
        throw new Error('Match could not be created');
      }

      setMatchId(response.matchId);
      setCurrentRound(response.round);
      setTotalRounds(response.totalRounds ?? 0);
      setScores(
        response.scores ? { ...response.scores } : { ...DEFAULT_SCORES },
      );
      setStatus(response.status ?? 'in-progress');
      setPrefetchedImageUrl(null);
    } catch (error) {
      console.error('Failed to start AI duel', error);
      setErrorMessage(
        "Couldn't start a match right now. Double-check your network connection and try again.",
      );
    } finally {
      setLoading(false);
    }
  }, [clearPersistedAiDuelState, resetState]);

  useEffect(() => {
    let isMounted = true;

    const hydrate = async () => {
      const restored = await restorePersistedAiDuelState();
      if (!isMounted) return;

      if (!restored) {
        await bootstrap();
      } else {
        setLoading(false);
        setSubmitting(false);
      }
    };

    hydrate();

    return () => {
      isMounted = false;
      if (skipPersistRef.current) {
        skipPersistRef.current = false;
      } else {
        persistAiDuelState();
      }
    };
  }, [bootstrap, persistAiDuelState, restorePersistedAiDuelState]);

  useEffect(() => {
    const handleAppStateChange = (nextState: AppStateStatus) => {
      if (
        !skipPersistRef.current &&
        (nextState === 'background' || nextState === 'inactive')
      ) {
        const snapshot = lastStateRef?.current;
        if (snapshot) {
          try {
            AsyncStorage.setItem(
              STATE_STORAGE_KEY,
              JSON.stringify({ ...snapshot, savedAt: Date.now() }),
            ).catch(error =>
              console.error('Failed to persist AI duel state:', error),
            );
          } catch (error) {
            console.error('Failed to persist AI duel state:', error);
          }
        }
      }
    };

    const subscription = AppState.addEventListener(
      'change',
      handleAppStateChange,
    );
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    const backAction = (): boolean => {
      if (zoomImage) {
        setZoomImage(false);
        return true;
      }
      return false;
    };

    const backHandler = BackHandler.addEventListener(
      'hardwareBackPress',
      backAction,
    );

    return () => backHandler.remove();
  }, [zoomImage]);

  const roundLabel = useMemo(() => {
    if (!currentRound) return '';
    const roundNumber = currentRound.roundIndex + 1;
    return totalRounds
      ? `Round ${roundNumber} / ${totalRounds}`
      : `Round ${roundNumber}`;
  }, [currentRound, totalRounds]);

  const displayedImageUrl = currentRound?.imageUrl ?? prefetchedImageUrl;
  const displayedContributor =
    currentRound?.contributor ??
    latestResult?.contributor ??
    initialPrefetchedRound?.image.contributor ??
    null;
  const canSubmitGuess =
    !loading && !submitting && status === 'in-progress' && currentRound;
  const guessReady = guess.trim().length > 0;
  const completed = status === 'completed';
  const awaitingNextRound =
    status === 'in-progress' && Boolean(latestResult && queuedRound);

  const coordinateText = formatCoordinates(latestResult?.coordinates);

  const handleSubmitGuess = useCallback(async (): Promise<void> => {
    if (!canSubmitGuess) return;
    if (!matchId || !currentRound) {
      setErrorMessage('Match not ready yet. Please wait a moment.');
      return;
    }

    const cleanedGuess = guess.trim();
    if (!cleanedGuess) {
      setErrorMessage('Enter a country before submitting your guess.');
      return;
    }

    setSubmitting(true);
    setErrorMessage('');
    try {
      const response = await submitAiGuess(
        matchId,
        currentRound.roundIndex,
        cleanedGuess,
      );
      setLatestResult(response);
      if (response.scores) {
        setScores({ ...response.scores });
      }
      if (response.status) {
        setStatus(response.status);
      }
      if (response.history) {
        setHistory(response.history);
      }
      setQueuedRound(response.nextRound ?? null);
      setGuess('');
    } catch (error) {
      console.error('Failed to submit AI guess', error);
      const duelError = error as AiDuelApiError;
      const payload =
        (duelError && typeof duelError === 'object'
          ? (duelError.payload as Record<string, unknown> | undefined)
          : undefined) ?? undefined;

      if (duelError.code === 'round_out_of_sync') {
        const expectedRound = payload?.expectedRound as AiDuelRound | undefined;
        const nextHistory = payload?.history as
          | AiDuelHistoryEntry[]
          | undefined;
        const nextScores = payload?.scores as AiDuelScores | undefined;
        const nextStatus = payload?.status as AiDuelStatus | undefined;

        if (expectedRound) {
          setCurrentRound(expectedRound);
        }
        if (Array.isArray(nextHistory)) {
          setHistory(nextHistory);
        }
        if (nextScores) {
          setScores({ ...nextScores });
        }
        if (nextStatus) {
          setStatus(nextStatus);
        }

        setQueuedRound(null);
        setLatestResult(null);
        setGuess('');
        setErrorMessage(
          'The match messed up and got behind. Try guessing again!',
        );
      } else if (duelError.code === 'match_completed') {
        const nextScores = payload?.scores as AiDuelScores | undefined;
        const nextHistory = payload?.history as
          | AiDuelHistoryEntry[]
          | undefined;
        if (nextScores) {
          setScores({ ...nextScores });
        }
        if (Array.isArray(nextHistory)) {
          setHistory(nextHistory);
        }
        setStatus('completed');
        setLatestResult(null);
        setQueuedRound(null);
        setErrorMessage('This match already wrapped up. Start a new duel!');
      } else if (duelError.code === 'missing_app_check_token') {
        setErrorMessage(
          'App Check verification failed. Please try again or restart the app.',
        );
      } else {
        setErrorMessage(
          duelError.message ||
            'Something went wrong submitting your guess. Please try again.',
        );
      }
    } finally {
      setSubmitting(false);
    }
  }, [canSubmitGuess, currentRound, guess, matchId]);

  const handleNextRound = useCallback((): void => {
    if (!queuedRound) return;
    setCurrentRound(queuedRound);
    setQueuedRound(null);
    setLatestResult(null);
    setGuess('');
    setErrorMessage('');
  }, [queuedRound]);

  const handleRematch = useCallback((): void => {
    clearPersistedAiDuelState();
    bootstrap();
  }, [bootstrap, clearPersistedAiDuelState]);

  const handleReturnToMenu = useCallback(async (): Promise<void> => {
    skipPersistRef.current = true;
    await clearPersistedAiDuelState();
    navigation.navigate('MainMenu');
  }, [clearPersistedAiDuelState, navigation]);

  return (
    <View style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.title}>GeoFinder AI Duel</Text>
          <Text style={styles.description}>
            Challenge GeoFinder&apos;s AI opponent across a multi-round match.
            Guess the country, compare results, and see how the AI reasoned
            about the image.
          </Text>

          <View style={styles.actionRow}>
            <TouchableOpacity
              style={[styles.actionButton, styles.backButton]}
              onPress={handleReturnToMenu}
            >
              <Text style={styles.actionButtonText}>Back to Main Menu</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.actionButton,
                styles.restartButton,
                loading && styles.disabled,
              ]}
              onPress={handleRematch}
              disabled={loading}
            >
              <Text style={styles.actionButtonText}>
                {loading
                  ? 'Starting match...'
                  : completed
                  ? 'Start new match'
                  : 'Restart'}
              </Text>
            </TouchableOpacity>
          </View>

          {errorMessage ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{errorMessage}</Text>
            </View>
          ) : null}

          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Text style={styles.roundLabel}>
                {roundLabel || 'Awaiting round'}
              </Text>
              <View style={styles.scorePill}>
                <Text style={styles.scorePillText}>
                  You {scores.player ?? 0}
                </Text>
                <Text style={styles.versusText}>vs</Text>
                <Text style={styles.scorePillText}>AI {scores.ai ?? 0}</Text>
              </View>
            </View>

            <TouchableOpacity
              style={styles.imageButton}
              onPress={() => displayedImageUrl && setZoomImage(true)}
              activeOpacity={displayedImageUrl ? 0.85 : 1}
            >
              {displayedImageUrl ? (
                <Image
                  source={{ uri: displayedImageUrl }}
                  style={styles.image}
                  resizeMode="cover"
                />
              ) : (
                <View style={styles.imagePlaceholder}>
                  {loading ? (
                    <>
                      <ActivityIndicator size="large" color="#FFFFFF" />
                      <Text style={styles.loadingText}>Loading round...</Text>
                    </>
                  ) : (
                    <Text style={styles.loadingText}>Ready when you are</Text>
                  )}
                </View>
              )}
            </TouchableOpacity>

            <Text style={styles.contributor}>
              {displayedContributor
                ? `Image by ${displayedContributor} at Mapillary, CC-BY-SA`
                : 'Images provided via Mapillary'}
            </Text>

            {status === 'in-progress' && currentRound && !latestResult && (
              <>
                <Text style={styles.prompt}>Guess the country</Text>
                <TextInput
                  style={styles.guessInput}
                  value={guess}
                  onChangeText={setGuess}
                  onSubmitEditing={() => handleSubmitGuess()}
                  placeholder="e.g. Japan"
                  placeholderTextColor="#888"
                  autoCapitalize="words"
                  autoCorrect={false}
                />
                <TouchableOpacity
                  style={[
                    styles.primaryAction,
                    (!guessReady || !canSubmitGuess) && styles.disabled,
                  ]}
                  onPress={handleSubmitGuess}
                  disabled={!guessReady || !canSubmitGuess}
                >
                  <Text style={styles.actionText}>
                    {submitting ? 'Submitting...' : 'Lock in guess'}
                  </Text>
                </TouchableOpacity>
              </>
            )}

            {awaitingNextRound && (
              <TouchableOpacity
                style={[styles.primaryAction, styles.nextAction]}
                onPress={handleNextRound}
              >
                <Text style={styles.actionText}>Next round</Text>
              </TouchableOpacity>
            )}

            {completed && (
              <View style={styles.completedBox}>
                <Text style={styles.completedText}>
                  Match complete! Want a rematch?
                </Text>
              </View>
            )}
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Round insights</Text>
            {latestResult ? (
              <View style={styles.resultContent}>
                <Text style={styles.detailText}>
                  <Text style={styles.detailLabel}>Correct country: </Text>
                  {formatCountry(latestResult.correctCountry?.name)}
                  {latestResult.correctCountry?.code
                    ? ` (${latestResult.correctCountry.code})`
                    : ''}
                </Text>
                {coordinateText && (
                  <Text style={styles.detailText}>
                    <Text style={styles.detailLabel}>Coordinates: </Text>
                    {coordinateText}
                  </Text>
                )}
                <View
                  style={[
                    styles.resultBox,
                    latestResult.playerResult?.isCorrect
                      ? styles.playerCorrect
                      : styles.playerIncorrect,
                  ]}
                >
                  <Text style={styles.label}>Your guess</Text>
                  <Text style={styles.resultValue}>
                    {latestResult.playerResult?.guess || 'No guess'}
                  </Text>
                  <Text style={styles.resultMeta}>
                    {latestResult.playerResult?.isCorrect
                      ? 'Correct'
                      : 'Incorrect'}
                  </Text>
                </View>

                {latestResult.aiResult && (
                  <View style={styles.aiResult}>
                    <Text style={[styles.label, styles.aiLabel]}>AI guess</Text>
                    <Text style={styles.resultValue}>
                      {formatCountry(latestResult.aiResult.countryName)}
                    </Text>
                    <Text style={[styles.resultMeta, styles.aiMeta]}>
                      Confidence{' '}
                      {formatConfidence(latestResult.aiResult.confidence)}
                    </Text>
                    {latestResult.aiResult.explanation ? (
                      <Text style={styles.aiExplanation}>
                        {latestResult.aiResult.explanation}
                      </Text>
                    ) : (
                      <Text style={styles.aiExplanation}>
                        No explanation provided.
                      </Text>
                    )}
                    {latestResult.aiResult.fallbackReason ? (
                      <Text style={styles.aiFallback}>
                        Fallback reason: {latestResult.aiResult.fallbackReason}
                      </Text>
                    ) : null}
                  </View>
                )}
              </View>
            ) : (
              <Text style={styles.mutedText}>
                Submit a guess to see if you can beat the AI!
              </Text>
            )}
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Match history</Text>
            {history.length === 0 ? (
              <Text style={styles.mutedText}>
                Results will appear here after you complete your first round.
              </Text>
            ) : (
              history.map(round => {
                const playerCorrect = round.player?.isCorrect;
                const aiCorrect = round.ai?.isCorrect;
                return (
                  <View key={round.roundIndex} style={styles.historyItem}>
                    <View style={styles.historyHeader}>
                      <Text style={styles.historyRound}>
                        Round {round.roundIndex + 1}
                      </Text>
                      <Text style={styles.historyCountry}>
                        {formatCountry(round.correctCountry?.name)}
                        {round.correctCountry?.code
                          ? ` (${round.correctCountry.code})`
                          : ''}
                      </Text>
                    </View>
                    <View style={styles.resultPair}>
                      <View
                        style={[
                          styles.historyResult,
                          styles.playerHistory,
                          playerCorrect
                            ? styles.playerCorrect
                            : styles.playerIncorrect,
                        ]}
                      >
                        <Text style={styles.label}>You</Text>
                        <Text style={styles.historyValue}>
                          {round.player?.guess || 'No guess'}
                        </Text>
                        <Text style={styles.resultMeta}>
                          {playerCorrect ? 'Correct' : 'Incorrect'}
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.historyResult,
                          styles.aiHistory,
                          aiCorrect
                            ? styles.aiHistoryCorrect
                            : styles.aiHistoryMissing,
                        ]}
                      >
                        <Text style={styles.label}>AI</Text>
                        <Text style={styles.historyValue}>
                          {round.ai
                            ? formatCountry(round.ai.countryName)
                            : 'No guess'}
                        </Text>
                        {round.ai ? (
                          <Text style={[styles.resultMeta, styles.aiMeta]}>
                            Confidence {formatConfidence(round.ai.confidence)}
                          </Text>
                        ) : null}
                      </View>
                    </View>
                  </View>
                );
              })
            )}
          </View>
        </ScrollView>

        <Modal
          visible={zoomImage}
          transparent={true}
          onRequestClose={() => setZoomImage(false)}
        >
          <ImageViewer
            imageUrls={[{ url: displayedImageUrl ?? '' }]}
            onCancel={() => setZoomImage(false)}
            enableSwipeDown={true}
            onSwipeDown={() => setZoomImage(false)}
            saveToLocalByLongPress={false}
          />
        </Modal>
      </SafeAreaView>
    </View>
  );
};

export default AiDuel;
