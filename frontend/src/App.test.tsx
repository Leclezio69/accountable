import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Contact } from './features/contacts/queries';
import type { Organization, OrganizationDetail } from './features/organizations/queries';
import { mockApi } from './test/render';

const brightpath: Organization = {
  id: 1,
  name: 'Brightpath Logistics',
  website: 'https://brightpath-logistics.example/',
  industry: 'Logistics',
  notes: null,
  contact_count: 0,
  open_deal_count: 0,
  open_value: 0,
};

const brightpathDetail: OrganizationDetail = { ...brightpath, contacts: [], deals: [] };

const maya: Contact = {
  id: 7,
  name: 'Maya Chen',
  email: 'maya@brightpath-logistics.example',
  phone: null,
  job_title: 'Operations lead',
  organization_id: 1,
  organization_name: 'Brightpath Logistics',
  status: 'lead',
};

const serverError = () => ({ status: 500, body: { message: 'Something went wrong on the server' } });

/**
 * Opens the whole app at an address. The app keeps one router and one query cache for the page's life, so each
 * test loads a fresh copy.
 */
async function openApp(path: string) {
  window.history.pushState({}, '', path);
  vi.resetModules();
  const { App } = await import('./App');
  render(<App />);
  return screen.getByRole('navigation', { name: 'Main' });
}

afterEach(() => {
  // Toasts outlive the app that showed them, so clear them for the next test.
  toast.dismiss();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('the app', () => {
  it('lists the five sections in the sidebar, and marks the one that is open', async () => {
    mockApi({ 'GET /api/organizations': [brightpath], 'GET /api/contacts': [maya] });
    const nav = await openApp('/organizations');

    expect(
      within(nav)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['Dashboard', 'Organizations', 'Contacts', 'Deals', 'Pipeline']);
    expect(await screen.findByRole('link', { name: 'Brightpath Logistics' })).toBeInTheDocument();
    expect(within(nav).getByRole('link', { name: 'Organizations' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Accountable, go to the dashboard' })).toHaveAttribute('href', '/');

    await userEvent.click(within(nav).getByRole('link', { name: 'Contacts' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Contacts' })).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: 'Maya Chen' })).toBeInTheDocument();
    expect(within(nav).getByRole('link', { name: 'Contacts' })).toHaveAttribute('aria-current', 'page');
    expect(within(nav).getByRole('link', { name: 'Organizations' })).not.toHaveAttribute('aria-current');
  });

  it('keeps the last list on screen when a refresh fails, and says it may be out of date', async () => {
    mockApi({ 'GET /api/organizations': [brightpath], 'GET /api/contacts': [maya] });
    const nav = await openApp('/organizations');
    expect(await screen.findByRole('link', { name: 'Brightpath Logistics' })).toBeInTheDocument();
    await userEvent.click(within(nav).getByRole('link', { name: 'Contacts' }));
    expect(await screen.findByRole('link', { name: 'Maya Chen' })).toBeInTheDocument();

    const calls = mockApi({ 'GET /api/organizations': serverError, 'GET /api/contacts': [maya] });
    await userEvent.click(within(nav).getByRole('link', { name: 'Organizations' }));

    expect(
      await screen.findByText(
        "Couldn't load the latest data, so this page may be out of date. Something went wrong on the server",
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Brightpath Logistics' })).toBeInTheDocument();
    // A server error won't fix itself, so it isn't asked again.
    expect(calls.filter((call) => call.path === '/api/organizations')).toHaveLength(1);
  });

  it('shows the error itself, not a toast, when a page has nothing to show yet', async () => {
    mockApi({ 'GET /api/organizations': serverError });
    await openApp('/organizations');
    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong on the server');
    expect(screen.queryByText(/may be out of date/)).not.toBeInTheDocument();
  });

  it('shows "not found", not a toast, when an open record has been deleted', async () => {
    mockApi({
      'GET /api/organizations/1': brightpathDetail,
      'GET /api/organizations/1/timeline': [],
      'GET /api/organizations': [brightpath],
    });
    const nav = await openApp('/organizations/1');
    expect(await screen.findByRole('heading', { level: 1, name: 'Brightpath Logistics' })).toBeInTheDocument();
    await userEvent.click(within(nav).getByRole('link', { name: 'Organizations' }));

    mockApi({
      'GET /api/organizations/1': () => ({ status: 404, body: { message: 'Organization not found' } }),
      'GET /api/organizations/1/timeline': [],
      'GET /api/organizations': [brightpath],
    });
    await userEvent.click(await screen.findByRole('link', { name: 'Brightpath Logistics' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Not found' })).toBeInTheDocument();
    expect(screen.queryByText(/may be out of date/)).not.toBeInTheDocument();
  });

  it("tries twice more when the server can't be reached, then says so", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const fetch = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));
    vi.stubGlobal('fetch', fetch);
    await openApp('/organizations');

    await vi.advanceTimersByTimeAsync(5000);
    expect(await screen.findByRole('alert')).toHaveTextContent("Can't reach Accountable's server.");
    expect(fetch).toHaveBeenCalledTimes(3);
  });
});
