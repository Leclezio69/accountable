import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, ApiError, UNREACHABLE_MESSAGE } from './api';

function respond(status: number, body?: unknown, contentType = 'application/json') {
  const response = new Response(body === undefined ? null : typeof body === 'string' ? body : JSON.stringify(body), {
    status,
    headers: { 'content-type': contentType },
  });
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response));
}

async function failure(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof ApiError) return error;
    throw error;
  }
  throw new Error('expected the request to fail');
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('api', () => {
  it('returns the JSON body when the request works', async () => {
    respond(200, [{ id: 1 }]);
    await expect(api.get('/organizations')).resolves.toEqual([{ id: 1 }]);
    expect(fetch).toHaveBeenCalledWith('/api/organizations', expect.objectContaining({ method: 'GET' }));
  });

  it('sends JSON for writes and resolves empty for a 204', async () => {
    respond(204);
    await expect(api.delete('/deals/3')).resolves.toBeUndefined();
    respond(201, { id: 4 });
    await api.post('/deals', { name: 'Fleet' });
    expect(fetch).toHaveBeenCalledWith(
      '/api/deals',
      expect.objectContaining({ method: 'POST', body: '{"name":"Fleet"}', headers: { 'Content-Type': 'application/json' } }),
    );
  });

  it('turns a 422 into field errors', async () => {
    respond(422, { message: 'Check the highlighted fields.', fields: { name: "This can't be empty", value: 'Enter 0 or more' } });
    const error = await failure(api.post('/deals', {}));
    expect(error.status).toBe(422);
    expect(error.message).toBe('Check the highlighted fields.');
    expect(error.fields).toEqual({ name: "This can't be empty", value: 'Enter 0 or more' });
  });

  it('turns another server error into a plain message', async () => {
    respond(409, { message: "Entries Accountable writes itself can't be changed or deleted." });
    const conflict = await failure(api.patch('/activities/1', { done: true }));
    expect(conflict.status).toBe(409);
    expect(conflict.message).toBe("Entries Accountable writes itself can't be changed or deleted.");
    expect(conflict.fields).toEqual({});

    respond(500, { message: "Something went wrong on the server, so the change wasn't saved." });
    expect((await failure(api.get('/dashboard'))).message).toBe("Something went wrong on the server, so the change wasn't saved.");
  });

  it('says so when the server can\'t be reached', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    const error = await failure(api.get('/deals'));
    expect(error.status).toBe(0);
    expect(error.message).toBe(UNREACHABLE_MESSAGE);
    expect(error.message).toContain("Can't reach Accountable's server");
  });

  it('treats a proxy error without JSON as the server being unreachable', async () => {
    respond(502, 'Bad Gateway', 'text/plain');
    expect((await failure(api.get('/deals'))).message).toBe(UNREACHABLE_MESSAGE);
  });
});
