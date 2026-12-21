const API_BASE_URL = 'https://geo.api.oof2510.codes';

export const PUBLIC_APP_API_KEY = 'geofinder-mobile-client-v1';

export const postProtectedApi = async <TResponse>(
  path: string,
  payload?: unknown,
): Promise<TResponse> => {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-API-Key': PUBLIC_APP_API_KEY,
    },
    body: payload === undefined ? undefined : JSON.stringify(payload),
  });

  const responseText = await response.text();
  let responsePayload: unknown = null;

  if (responseText) {
    try {
      responsePayload = JSON.parse(responseText) as unknown;
    } catch {
      throw new Error(
        `Protected API ${path} returned invalid JSON (HTTP ${response.status}).`,
      );
    }
  }

  if (!response.ok) {
    const errorCode =
      responsePayload &&
      typeof responsePayload === 'object' &&
      'error' in responsePayload &&
      typeof responsePayload.error === 'string'
        ? responsePayload.error
        : null;
    throw new Error(
      `Protected API ${path} failed with HTTP ${response.status}${
        errorCode ? `: ${errorCode}` : ''
      }.`,
    );
  }

  if (responsePayload === null) {
    throw new Error(`Protected API ${path} returned an empty response.`);
  }

  return responsePayload as TResponse;
};
