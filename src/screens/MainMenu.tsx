import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  SafeAreaView,
  Linking,
  // Animated,
  ImageSourcePropType,
  Modal,
  ScrollView,
  ActivityIndicator,
  AppState,
  AppStateStatus,
  Alert,
  StyleSheet,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NavigationProp } from '../navigation/navigationTypes';
import RNFS from 'react-native-fs';
import { getLeaderboard } from '../services/leaderAuthUtils';
import { getImageWithCountry } from '../services/geoApiUtils';
import type { PrefetchedRound } from '../services/geoApiUtils';
import AsyncStorage from '@react-native-async-storage/async-storage';

// const { width: screenWidth } = Dimensions.get('window');
const backgroundImages: ImageSourcePropType[] = [
  require('../../assets/bg1.jpg'),
  require('../../assets/bg2.jpg'),
  require('../../assets/bg3.jpg'),
  require('../../assets/bg4.jpg'),
  require('../../assets/bg5.jpg'),
  require('../../assets/bg6.jpg'),
  require('../../assets/bg7.jpg'),
  require('../../assets/bg8.jpg'),
  require('../../assets/bg9.jpg'),
  require('../../assets/bg10.jpg'),
  require('../../assets/bg11.jpg'),
];

const MAIN_MENU_STATE_KEY = 'geofinder.mainMenuState.v1';
const MAIN_MENU_STATE_MAX_AGE_MS = 1000 * 60 * 60 * 8; // 8 hours
const menuStyles = StyleSheet.create({
  root: {
    flex: 1,
  },
  background: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 0,
  },
  backgroundImage: {
    width: '100%',
    height: '100%',
  },
  foreground: {
    flex: 1,
    zIndex: 1,
    elevation: 1,
  },
  scrollView: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 80,
  },
  logoWrapper: {
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 32,
    borderRadius: 14,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  logo: {
    width: 256,
    height: 256,
    opacity: 0.95,
  },
  menuButton: {
    width: '80%',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    borderRadius: 999,
    paddingVertical: 12,
  },
  startGameButton: {
    backgroundColor: 'rgba(76,175,80,0.56)',
  },
  aiButton: {
    backgroundColor: 'rgba(160,9,247,0.56)',
  },
  panoButton: {
    backgroundColor: 'rgba(9,211,247,0.56)',
  },
  leaderboardButton: {
    backgroundColor: 'rgba(33,37,243,0.56)',
  },
  menuButtonText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  footerButton: {
    position: 'absolute',
    bottom: 20,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
    backgroundColor: 'rgba(0,0,0,0.5)',
    paddingHorizontal: 15,
    paddingVertical: 8,
  },
  creditsButton: {
    left: 20,
  },
  githubButton: {
    right: 20,
  },
  footerText: {
    fontSize: 12,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.9)',
  },
  githubText: {
    fontSize: 10,
  },
  modalOverlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.8)',
  },
  modalCard: {
    width: '90%',
    maxHeight: '80%',
    alignItems: 'center',
    borderRadius: 10,
    backgroundColor: 'rgba(30,30,30,1)',
    padding: 20,
  },
  modalTitle: {
    marginBottom: 20,
    fontSize: 24,
    fontWeight: '700',
    color: 'rgba(255,215,0,1)',
  },
  loadingContent: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: '#FFFFFF',
  },
  leaderboardList: {
    width: '100%',
    maxHeight: 400,
  },
  leaderboardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
    borderRadius: 8,
    paddingHorizontal: 15,
    paddingVertical: 12,
  },
  userLeaderboardRow: {
    borderWidth: 1,
    borderColor: 'rgba(76,175,80,0.6)',
    backgroundColor: 'rgba(46,125,50,0.2)',
  },
  otherLeaderboardRow: {
    backgroundColor: 'rgba(42,42,42,1)',
  },
  rankText: {
    minWidth: 40,
    fontSize: 16,
    fontWeight: '700',
    color: 'rgba(76,175,80,1)',
  },
  scoreText: {
    flex: 1,
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  leaderboardDate: {
    minWidth: 80,
    textAlign: 'right',
    fontSize: 12,
    color: 'rgba(136,136,136,1)',
  },
  leaderboardInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  userBadge: {
    marginLeft: 8,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(76,175,80,0.6)',
    backgroundColor: 'rgba(76,175,80,0.25)',
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  userBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: 'rgba(199,234,211,1)',
  },
  emptyContent: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyTitle: {
    marginBottom: 10,
    fontSize: 18,
    color: '#FFFFFF',
  },
  emptyDescription: {
    textAlign: 'center',
    fontSize: 14,
    color: 'rgba(136,136,136,1)',
  },
  modalFooter: {
    width: '100%',
    alignItems: 'center',
    marginTop: 20,
  },
  closeButton: {
    width: '60%',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 999,
    backgroundColor: 'rgba(231,46,46,1)',
    paddingVertical: 12,
  },
  closeButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  creditsContent: {
    width: '100%',
    paddingHorizontal: 10,
  },
  creditsText: {
    textAlign: 'center',
    fontSize: 16,
    lineHeight: 24,
    color: '#FFFFFF',
  },
  creditsFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    marginTop: 20,
    paddingHorizontal: 10,
  },
  creditsAction: {
    width: '48%',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 999,
    backgroundColor: 'rgba(231,46,46,1)',
    paddingVertical: 12,
  },
});

type PersistedMainMenuState = {
  prefetchedRound: PrefetchedRound | null;
  currentIndex: number;
  cachedImages: number[];
  savedAt?: number;
};

const MainMenu: React.FC = () => {
  const navigation = useNavigation<NavigationProp>();

  const [currentIndex, setCurrentIndex] = useState(0);
  // const slideAnim = useRef(new Animated.Value(0)).current;
  // const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const [cachedImages, setCachedImages] = useState<number[]>([]);
  const [showLeaderboard, setShowLeaderboard] = useState<boolean>(false);
  const [leaderboardData, setLeaderboardData] = useState<
    Array<{
      rank: number;
      score: number;
      createdAt: string;
      gameSessionId: string | null;
    }>
  >([]);
  const [loadingLeaderboard, setLoadingLeaderboard] = useState<boolean>(false);
  const [showCredits, setShowCredits] = useState<boolean>(false);
  const [prefetchedRound, setPrefetchedRound] =
    useState<PrefetchedRound | null>(null);
  const isPrefetchingRef = useRef(false);
  const prefetchedRoundRef = useRef<PrefetchedRound | null>(null);
  const [userGameSessionIds, setUserGameSessionIds] = useState<Set<string>>(
    () => new Set<string>(),
  );
  const lastStateRef = useRef<PersistedMainMenuState | null>(null);
  const skipPersistRef = useRef<boolean>(false);
  const isMountedRef = useRef<boolean>(true);
  const appActiveRef = useRef<boolean>(true);

  const clearPersistedMainMenuState = useCallback(async (): Promise<void> => {
    try {
      await AsyncStorage.removeItem(MAIN_MENU_STATE_KEY);
    } catch (error) {
      console.error('Failed to clear main menu state:', error);
    }
  }, []);

  const restorePersistedMainMenuState =
    useCallback(async (): Promise<boolean> => {
      try {
        const raw = await AsyncStorage.getItem(MAIN_MENU_STATE_KEY);
        if (!raw) return false;

        const parsed = JSON.parse(raw) as PersistedMainMenuState;
        if (!parsed || typeof parsed.savedAt !== 'number') {
          await clearPersistedMainMenuState();
          return false;
        }

        const isExpired =
          Date.now() - parsed.savedAt > MAIN_MENU_STATE_MAX_AGE_MS;
        if (isExpired) {
          await clearPersistedMainMenuState();
          return false;
        }

        if (isMountedRef.current) {
          setPrefetchedRound(parsed.prefetchedRound ?? null);
          prefetchedRoundRef.current = parsed.prefetchedRound ?? null;
          setCachedImages(
            Array.isArray(parsed.cachedImages) ? parsed.cachedImages : [],
          );
          setCurrentIndex(
            Number.isInteger(parsed.currentIndex) &&
              parsed.currentIndex >= 0 &&
              parsed.currentIndex < backgroundImages.length
              ? parsed.currentIndex
              : 0,
          );
        }
        return true;
      } catch (error) {
        console.error('Failed to restore main menu state:', error);
        return false;
      }
    }, [clearPersistedMainMenuState]);

  const getRandomBackgroundImage = useCallback((cache: number[] = []) => {
    const recentCache = Array.isArray(cache) ? cache : [];

    const availableIndices = backgroundImages
      .map((_, i) => i)
      .filter(i => !recentCache.includes(i));

    if (availableIndices.length === 0) {
      const idx = Math.floor(Math.random() * backgroundImages.length);
      const newCache = [idx].slice(-4);
      setCachedImages(newCache);
      saveCachedImages(newCache);
      return idx;
    }

    const selectedIndex =
      availableIndices[Math.floor(Math.random() * availableIndices.length)];

    const newCache = [...recentCache, selectedIndex].slice(-4);
    setCachedImages(newCache);
    saveCachedImages(newCache);

    return selectedIndex;
  }, []);

  const saveCachedImages = async (newCache: number[]) => {
    try {
      const filePath = `${RNFS.CachesDirectoryPath}/lastUsedImages.json`;
      await RNFS.writeFile(filePath, JSON.stringify(newCache), 'utf8');
    } catch (error) {
      console.error('Error saving cached images:', error);
    }
  };

  const loadCachedImages = useCallback(async () => {
    const filePath = `${RNFS.CachesDirectoryPath}/lastUsedImages.json`;

    try {
      const exists = await RNFS.exists(filePath);

      let cached: number[] = [];
      if (exists) {
        const content = await RNFS.readFile(filePath, 'utf8');
        cached = JSON.parse(content);
        if (isMountedRef.current) {
          setCachedImages(cached);
        }
      } else {
        if (isMountedRef.current) {
          setCachedImages([]);
        }
      }

      const initialIndex = getRandomBackgroundImage(cached);
      if (isMountedRef.current) {
        setCurrentIndex(initialIndex);
      }
    } catch (error) {
      console.error('Error loading cached images:', error);
      const initialIndex = getRandomBackgroundImage([]);
      if (isMountedRef.current) {
        setCurrentIndex(initialIndex);
      }
    }
  }, [getRandomBackgroundImage]);

  // Preload images on component mount
  useEffect(() => {
    const preloadImages = async () => {
      const preloadPromises = backgroundImages.map(imageSource => {
        return Image.prefetch(Image.resolveAssetSource(imageSource).uri);
      });
      await Promise.all(preloadPromises);
      console.log('All background images preloaded');
    };

    preloadImages();
  }, []);

  const prefetchInitialRound = useCallback(async () => {
    if (isPrefetchingRef.current || prefetchedRoundRef.current) {
      return;
    }

    isPrefetchingRef.current = true;
    try {
      const result = await getImageWithCountry();
      if (result) {
        if (!isMountedRef.current) {
          return;
        }
        setPrefetchedRound({
          image: result.image,
          countryInfo: result.countryInfo,
        });
      } else {
        if (!isMountedRef.current) {
          return;
        }
        setPrefetchedRound(null);
      }
    } catch (error) {
      console.error('Error prefetching initial round:', error);
      if (isMountedRef.current) {
        setPrefetchedRound(null);
      }
    }
    isPrefetchingRef.current = false;
  }, []);
  useEffect(() => {
    prefetchedRoundRef.current = prefetchedRound;
  }, [prefetchedRound]);

  useEffect(() => {
    let isCleaningUp = false;

    const handleAppStateChange = async (nextState: AppStateStatus) => {
      if (isCleaningUp) return;

      if (nextState === 'background' || nextState === 'inactive') {
        appActiveRef.current = false;
        if (!skipPersistRef.current && isMountedRef.current) {
          const snapshot = lastStateRef.current;

          if (!snapshot) {
            try {
              await AsyncStorage.removeItem(MAIN_MENU_STATE_KEY);
            } catch (error) {
              console.error('Failed to clear main menu state:', error);
            }
            return;
          }

          try {
            await AsyncStorage.setItem(
              MAIN_MENU_STATE_KEY,
              JSON.stringify({ ...snapshot, savedAt: Date.now() }),
            );
          } catch (error) {
            console.error('Failed to persist main menu state:', error);
          }
        }
      } else if (nextState === 'active') {
        appActiveRef.current = true;
        try {
          await restorePersistedMainMenuState();
        } catch (error) {
          console.error('Failed to restore main menu state:', error);
        }
      }
    };

    const subscription = AppState.addEventListener(
      'change',
      handleAppStateChange,
    );

    return () => {
      isCleaningUp = true;
      appActiveRef.current = false;
      isMountedRef.current = false;
      subscription.remove();
    };
  }, [restorePersistedMainMenuState]);

  useEffect(() => {
    lastStateRef.current = {
      prefetchedRound,
      currentIndex,
      cachedImages,
    };
  }, [prefetchedRound, currentIndex, cachedImages]);

  useEffect(() => {
    let isMounted = true;
    let prefetchAborted = false;

    const bootstrap = async () => {
      try {
        const restored = await restorePersistedMainMenuState();
        if (!isMounted || prefetchAborted) return;

        await loadCachedImages();
        if (!isMounted || prefetchAborted) return;

        if (!restored) {
          await clearPersistedMainMenuState();
          if (!isMounted || prefetchAborted) return;
          prefetchInitialRound();
        }
      } catch (error) {
        console.error('Error during MainMenu bootstrap:', error);
      }
    };

    bootstrap();

    return () => {
      isMounted = false;
      prefetchAborted = true;
      isMountedRef.current = false;

      // Only persist state if component is not unmounting due to app backgrounding
      if (!skipPersistRef.current && appActiveRef.current) {
        const snapshot = lastStateRef.current;
        if (snapshot) {
          try {
            AsyncStorage.setItem(
              MAIN_MENU_STATE_KEY,
              JSON.stringify({ ...snapshot, savedAt: Date.now() }),
            ).catch(error =>
              console.error(
                'Failed to persist main menu state on unmount:',
                error,
              ),
            );
          } catch (error) {
            console.error(
              'Failed to persist main menu state on unmount:',
              error,
            );
          }
        }
      } else {
        skipPersistRef.current = false;
      }
    };
  }, [
    clearPersistedMainMenuState,
    loadCachedImages,
    prefetchInitialRound,
    restorePersistedMainMenuState,
  ]);

  const loadUserGameSessionIds = useCallback(async (): Promise<Set<string>> => {
    try {
      const stored = await AsyncStorage.getItem('gameSessionIds');
      if (!stored) {
        return new Set<string>();
      }

      const parsed = JSON.parse(stored);
      if (!Array.isArray(parsed)) {
        return new Set<string>();
      }

      const normalized = parsed.filter(
        (value: unknown): value is string =>
          typeof value === 'string' && value.trim().length > 0,
      );
      return new Set<string>(normalized);
    } catch (error) {
      console.error('Failed to load cached game session IDs:', error);
      return new Set<string>();
    }
  }, []);

  const handleStartGame = () => {
    const hasRoundReady = prefetchedRound !== null;
    const prefetchWasInFlight = isPrefetchingRef.current;

    navigation.navigate('Game', { prefetchedRound });
    setPrefetchedRound(null);
    prefetchedRoundRef.current = null;

    if (!hasRoundReady) {
      if (!prefetchWasInFlight) {
        prefetchInitialRound();
      }
      return;
    }

    prefetchInitialRound();
  };

  const handleStartAiGame = () => {
    const hasRoundReady = prefetchedRound !== null;
    const prefetchWasInFlight = isPrefetchingRef.current;

    navigation.navigate('AiDuel', { prefetchedRound });
    setPrefetchedRound(null);
    prefetchedRoundRef.current = null;

    if (!hasRoundReady) {
      if (!prefetchWasInFlight) {
        prefetchInitialRound();
      }
      return;
    }

    prefetchInitialRound();
  };

  const handleStartPanoGame = () => {
    navigation.navigate('PanoGame');
  };

  const handleLeaderboard = async () => {
    setShowLeaderboard(true);
    setLoadingLeaderboard(true);
    try {
      const [data, sessionIds] = await Promise.all([
        getLeaderboard(50),
        loadUserGameSessionIds(),
      ]);
      setUserGameSessionIds(new Set<string>(sessionIds));
      setLeaderboardData(data);
    } catch (error) {
      console.error('Error fetching leaderboard:', error);
      // Still show the modal but with empty data
      setLeaderboardData([]);
      setUserGameSessionIds(new Set<string>());
    } finally {
      setLoadingLeaderboard(false);
    }
  };

  const closeLeaderboard = () => {
    setShowLeaderboard(false);
    setLeaderboardData([]);
    setUserGameSessionIds(new Set<string>());
  };

  const handleCredits = () => {
    setShowCredits(true);
  };

  const closeCredits = () => {
    setShowCredits(false);
  };

  const handleLicences = () => {
    setShowCredits(false);
    navigation.navigate('Licences');
  };

  const handleOpenGithub = async () => {
    const url = 'https://github.com/oof2510/geofinder';
    try {
      await Linking.openURL(url);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      Alert.alert('Error', `Couldn't open GitHub → ${errorMessage}`);
    }
  };

  // const startTransition = () => {
  //   const nextIndex = (currentIndex + 1) % backgroundImages.length;
  //
  //   // Reset animation value and start transition
  //   slideAnim.setValue(0);
  //
  //   Animated.timing(slideAnim, {
  //     toValue: -screenWidth,
  //     duration: 1000, // 1 second transition
  //     useNativeDriver: true,
  //   }).start(({ finished }) => {
  //     if (finished) {
  //       // Update current index after animation completes
  //       setCurrentIndex(nextIndex);
  //       slideAnim.setValue(0);
  //     }
  //   });
  // };

  // useEffect(() => {
  //   // Clear any existing interval
  //   if (intervalRef.current) {
  //     clearInterval(intervalRef.current);
  //   }
  //
  //   // Set up new interval
  //   intervalRef.current = setInterval(() => {
  //     startTransition();
  //   }, 7000); // 7 seconds per image

  //   return () => {
  //     if (intervalRef.current) {
  //       clearInterval(intervalRef.current);
  //     }
  //   };
  // }, [currentIndex]); // Only depend on currentIndex

  // const nextIndex = (currentIndex + 1) % backgroundImages.length;

  return (
    <SafeAreaView style={menuStyles.root}>
      <View style={menuStyles.background} pointerEvents="none">
        {/* Current image */}
        {/* <Animated.Image
          key={currentIndex}
          source={backgroundImages[currentIndex]}
          style={{
            transform: [{ translateX: slideAnim }],
          }}
          resizeMode="cover"
        /> */}

        {/* Next image */}
        {/* <Animated.Image
          key={nextIndex}
          source={backgroundImages[nextIndex]}
          style={{
            position: 'absolute',
            transform: [
              {
                translateX: slideAnim.interpolate({
                  inputRange: [-screenWidth, 0],
                  outputRange: [0, screenWidth],
                }),
              },
            ],
          }}
          resizeMode="cover"
        /> */}

        <Image
          source={backgroundImages[currentIndex]}
          style={menuStyles.backgroundImage}
          resizeMode="stretch"
        />
      </View>

      <View style={menuStyles.foreground}>
        <ScrollView
          style={menuStyles.scrollView}
          contentContainerStyle={menuStyles.content}
          showsVerticalScrollIndicator={false}
        >
          <View style={menuStyles.logoWrapper}>
            {/*<Text>GeoFinder</Text>*/}
            <Image
              source={require('../../assets/logo.png')}
              style={menuStyles.logo}
              resizeMode="contain"
            />
          </View>
          <TouchableOpacity
            style={[menuStyles.menuButton, menuStyles.startGameButton]}
            onPress={handleStartGame}
          >
            <Text style={menuStyles.menuButtonText}>Start Game</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[menuStyles.menuButton, menuStyles.aiButton]}
            onPress={handleStartAiGame}
          >
            <Text style={menuStyles.menuButtonText}>Play vs AI</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[menuStyles.menuButton, menuStyles.panoButton]}
            onPress={handleStartPanoGame}
          >
            <Text style={menuStyles.menuButtonText}>360° Mode</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[menuStyles.menuButton, menuStyles.leaderboardButton]}
            onPress={handleLeaderboard}
          >
            <Text style={menuStyles.menuButtonText}>Leaderboard</Text>
          </TouchableOpacity>
        </ScrollView>

        <TouchableOpacity
          style={[menuStyles.footerButton, menuStyles.creditsButton]}
          onPress={handleCredits}
        >
          <Text style={menuStyles.footerText}>Credits</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[menuStyles.footerButton, menuStyles.githubButton]}
          onPress={handleOpenGithub}
        >
          <Text style={[menuStyles.footerText, menuStyles.githubText]}>
            GitHub
          </Text>
        </TouchableOpacity>
      </View>

      {/* Leaderboard Modal */}
      <Modal
        visible={showLeaderboard}
        transparent={true}
        animationType="slide"
        onRequestClose={closeLeaderboard}
      >
        <View style={menuStyles.modalOverlay}>
          <View style={menuStyles.modalCard}>
            <Text style={menuStyles.modalTitle}>Leaderboard</Text>

            {loadingLeaderboard ? (
              <View style={menuStyles.loadingContent}>
                <ActivityIndicator size="large" color="#4CAF50" />
                <Text style={menuStyles.loadingText}>Loading scores...</Text>
              </View>
            ) : leaderboardData.length > 0 ? (
              <ScrollView style={menuStyles.leaderboardList}>
                {leaderboardData.map((entry, index) => {
                  const isUserScore = Boolean(
                    entry.gameSessionId &&
                      userGameSessionIds.has(entry.gameSessionId),
                  );

                  return (
                    <View
                      key={index}
                      style={[
                        menuStyles.leaderboardRow,
                        isUserScore
                          ? menuStyles.userLeaderboardRow
                          : menuStyles.otherLeaderboardRow,
                      ]}
                    >
                      <Text style={menuStyles.rankText}>#{entry.rank}</Text>
                      <Text style={menuStyles.scoreText}>
                        {entry.score} pts
                      </Text>
                      <View style={menuStyles.leaderboardInfoRow}>
                        <Text style={menuStyles.leaderboardDate}>
                          {new Date(entry.createdAt).toLocaleDateString()}
                        </Text>
                        {isUserScore ? (
                          <View style={menuStyles.userBadge}>
                            <Text style={menuStyles.userBadgeText}>You</Text>
                          </View>
                        ) : null}
                      </View>
                    </View>
                  );
                })}
              </ScrollView>
            ) : (
              <View style={menuStyles.emptyContent}>
                <Text style={menuStyles.emptyTitle}>
                  No scores available yet.
                </Text>
                <Text style={menuStyles.emptyDescription}>
                  Be the first to play and set a high score!
                </Text>
              </View>
            )}

            <View style={menuStyles.modalFooter}>
              <TouchableOpacity
                style={menuStyles.closeButton}
                onPress={closeLeaderboard}
              >
                <Text style={menuStyles.closeButtonText}>Close</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Credits Modal */}
      <Modal
        visible={showCredits}
        transparent={true}
        animationType="slide"
        onRequestClose={closeCredits}
      >
        <View style={menuStyles.modalOverlay}>
          <View style={menuStyles.modalCard}>
            <Text style={menuStyles.modalTitle}>Credits</Text>

            <ScrollView style={menuStyles.leaderboardList}>
              <View style={menuStyles.creditsContent}>
                <Text style={menuStyles.creditsText}>
                  Images provided via Mapillary, licensed under CC-BY-SA.
                  {'\n'}
                  Map data provided by OpenStreetMap, licensed under ODbL.
                  {'\n'}
                  Fallback map data provided by BigDataCloud, Open-Metro
                  (CC-BY-4.0), and Geonames (CC-BY-SA)
                  {'\n'}
                  {'\n'}
                  AI models used for AI 1v1 provided by OpenRouter:
                  {'\n'}- Mistral Small 3.1 24B Instruct: licensed under
                  Apache-2.0 (see licenses)
                  {'\n'}- Google Gemma 3 27B: licenced under the Gemma licence
                  (see licences)
                  {'\n'}- Nvidia Nemotron Nano 12B v2 VL: licensed the NVIDIA
                  Open Model Licence (see licenses)
                </Text>
              </View>
            </ScrollView>

            <View style={menuStyles.creditsFooter}>
              <TouchableOpacity
                style={menuStyles.creditsAction}
                onPress={closeCredits}
              >
                <Text style={menuStyles.closeButtonText}>Close</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={menuStyles.creditsAction}
                onPress={handleLicences}
              >
                <Text style={menuStyles.closeButtonText}>Licences</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

export default MainMenu;
