import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { expect, vi } from 'vitest';

type Handler = (body: unknown) => { status: number; body?: unknown };

/** Answers fetch calls from a table of "METHOD /api/path" handlers, and records what was sent. */
export function mockApi(routes: Record<string, Handler | unknown>) {
  const calls: { method: string; path: string; body: unknown }[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit = {}) => {
      const method = init.method ?? 'GET';
      const body = init.body ? JSON.parse(String(init.body)) : undefined;
      calls.push({ method, path: url, body });
      const route = routes[`${method} ${url}`];
      if (route === undefined)
        return new Response(JSON.stringify({ message: `No mock for ${method} ${url}` }), {
          status: 500,
          headers: { 'content-type': 'application/json' },
        });
      const result = typeof route === 'function' ? (route as Handler)(body) : { status: 200, body: route };
      return new Response(result.body === undefined ? null : JSON.stringify(result.body), {
        status: result.status,
        headers: { 'content-type': 'application/json' },
      });
    }),
  );
  return calls;
}

/**
 * Holds each request whose path matches until the test answers it, so a test can act while a save is under
 * way. Any other request fails, as if the server had stopped.
 */
export function holdApi(pattern: RegExp) {
  const waiting = new Map<string, (response: Response) => void>();
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => {
      if (!pattern.test(url)) return Promise.reject(new TypeError('Failed to fetch'));
      return new Promise<Response>((resolve) => waiting.set(url, resolve));
    }),
  );
  /** Answers the request to `url` once it has been sent. */
  return async (url: string, status: number, body: unknown = { message: 'Something went wrong on the server' }) => {
    await waitFor(() => expect(waiting.has(url)).toBe(true));
    act(() =>
      waiting.get(url)!(
        new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } }),
      ),
    );
  };
}

interface RenderOptions {
  /** The address the page opens at, such as '/deals/4'. */
  path?: string;
  /** The route pattern the page is mounted on, such as '/deals/:id', so it can read its params. */
  route?: string;
}

export function renderWithProviders(ui: ReactNode, { path = '/', route }: RenderOptions = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        {route ? (
          <Routes>
            <Route path={route} element={ui} />
          </Routes>
        ) : (
          ui
        )}
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
