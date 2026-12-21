import GeoApi from '@oof2510/geoapi';
import { postProtectedApi } from './protectedApi';

const API_BASE_URL = 'https://geo.api.oof2510.codes';

export const geoApiClient = new GeoApi(API_BASE_URL);

// Game session management
export const startGameSession = (): Promise<{
  gameSessionId: string;
  seed: string;
  expiresAt: string;
}> =>
  postProtectedApi<{
    gameSessionId: string;
    seed: string;
    expiresAt: string;
  }>('/game/start');

export const submitScore = async (
  gameSessionId: string,
  score: number,
  metadata: Record<string, any> = {},
): Promise<void> => {
  await postProtectedApi<{ ok: boolean }>('/game/submit', {
    gameSessionId,
    score,
    metadata,
  });
};

export const getLeaderboard = async (
  limit: number = 50,
): Promise<
  Array<{
    rank: number;
    score: number;
    createdAt: string;
    gameSessionId: string | null;
  }>
> => {
  return geoApiClient.getLeaderboard(limit);
};
