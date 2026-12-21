import appCheck from '@react-native-firebase/app-check';
import { Platform } from 'react-native';

let initializationPromise: Promise<void> | null = null;

// Initialize Firebase App Check
const initializeFirebase = (): Promise<void> => {
  if (!initializationPromise) {
    const provider = appCheck().newReactNativeFirebaseAppCheckProvider();

    // On Android, use the Play Integrity provider.
    if (Platform.OS === 'android') {
      provider.configure({
        android: {
          provider: 'playIntegrity',
        },
      });
    }

    initializationPromise = appCheck()
      .initializeAppCheck({
        provider,
        isTokenAutoRefreshEnabled: true,
      })
      .then(() => {
        console.log('Firebase App Check with Play Integrity initialized.');
      })
      .catch(error => {
        initializationPromise = null;
        throw error;
      });
  }

  return initializationPromise;
};

export { initializeFirebase };
