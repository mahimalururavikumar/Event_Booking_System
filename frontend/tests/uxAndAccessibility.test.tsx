import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function loginAs(role: 'USER' | 'ADMIN') {
  localStorage.setItem('auth_token', `jwt-${role.toLowerCase()}-token`);
  localStorage.setItem(
    'auth_user',
    JSON.stringify({ id: 'u1', name: role, email: `${role.toLowerCase()}@example.com`, role }),
  );
}

describe('UX polish, accessibility, and keyboard interaction', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('renders skeleton loader with aria-busy while loading events and supports Retry on failure', async () => {
    const user = userEvent.setup();
    loginAs('USER');

    let attempt = 0;
    let resolvePending!: (res: Response) => void;

    vi.spyOn(globalThis, 'fetch').mockImplementation(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Promise<Response>((resolve) => {
          resolvePending = resolve;
        });
      }
      return Promise.resolve(jsonResponse({ events: [] }));
    });

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    );

    expect(screen.getByRole('link', { name: /skip to main content/i })).toHaveAttribute(
      'href',
      '#main-content',
    );
    expect(screen.getByTestId('events-skeleton')).toHaveAttribute('aria-busy', 'true');

    resolvePending(
      jsonResponse({ error: { code: 'SERVER_ERROR', message: 'Temporary error' } }, 500),
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(/temporary error/i);
    await user.click(screen.getByRole('button', { name: /retry/i }));

    expect(await screen.findByText(/no upcoming events match/i)).toBeInTheDocument();
  });

  it('closes BookDialog and Admin Edit dialog with Escape key', async () => {
    const user = userEvent.setup();
    loginAs('USER');

    const futureIso = new Date(Date.now() + 86_400_000).toISOString();
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () =>
      jsonResponse({
        events: [
          {
            id: 'e1',
            code: 'KEY-1',
            name: 'Keyboard Event',
            venue: 'Hall',
            category: 'concert',
            dateTime: futureIso,
            price: 30,
            seatsAvailable: 10,
          },
        ],
      }),
    );

    const { unmount } = render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    );

    await user.click(await screen.findByRole('button', { name: /^book$/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    unmount();

    loginAs('ADMIN');
    render(
      <MemoryRouter initialEntries={['/admin']}>
        <App />
      </MemoryRouter>,
    );

    await user.click(await screen.findByRole('button', { name: /^edit$/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });
});
