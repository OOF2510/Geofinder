import { postProtectedApi, PUBLIC_APP_API_KEY } from './protectedApi';

describe('protected API requests', () => {
  const originalFetch = globalThis.fetch;
  const fetchMock = jest.fn() as jest.MockedFunction<typeof fetch>;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    fetchMock.mockReset();
  });

  it('sends the configured API key with protected POST requests', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => '{"ok":true}',
    } as Response);
    globalThis.fetch = fetchMock;

    await postProtectedApi<{ ok: boolean }>('/game/start');

    expect(fetchMock).toHaveBeenCalledWith(
      'https://geo.api.oof2510.codes/game/start',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          'X-API-Key': PUBLIC_APP_API_KEY,
        }),
      }),
    );
  });
});
