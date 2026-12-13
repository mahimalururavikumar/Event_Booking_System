import { render, screen, waitFor, within } from '@testing-library/react';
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

function loginAsUser() {
  localStorage.setItem('auth_token', 'jwt-user-token');
  localStorage.setItem(
    'auth_user',
    JSON.stringify({ id: 'u1', name: 'Alice', email: 'alice@example.com', role: 'USER' }),
  );
}

describe('Events dashboard, search/filter, and booking', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    loginAsUser();
  });

  it('renders event cards and disables Book button when sold out or already started', async () => {
    const futureIso = new Date(Date.now() + 86_400_000).toISOString();
    const pastIso = new Date(Date.now() - 60_000).toISOString();

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      jsonResponse({
        events: [
          {
            id: 'e1',
            code: 'OPEN-1',
            name: 'Open Concert',
            venue: 'Main Arena',
            category: 'concert',
            dateTime: futureIso,
            price: 40,
            seatsAvailable: 5,
          },
          {
            id: 'e2',
            code: 'SOLD-1',
            name: 'Sold Out Show',
            venue: 'Club Hall',
            category: 'theatre',
            dateTime: futureIso,
            price: 30,
            seatsAvailable: 0,
          },
          {
            id: 'e3',
            code: 'PAST-1',
            name: 'Started Event',
            venue: 'Old Stadium',
            category: 'sports',
            dateTime: pastIso,
            price: 20,
            seatsAvailable: 10,
          },
        ],
      }),
    );

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    );

    expect(await screen.findByText('Open Concert')).toBeInTheDocument();
    expect(screen.getByText('OPEN-1')).toBeInTheDocument();
    expect(screen.getByText('Sold out')).toBeInTheDocument();
    expect(screen.getByText('Started')).toBeInTheDocument();

    const bookButtons = screen.getAllByRole('button', { name: /^book$/i });
    expect(bookButtons).toHaveLength(3);
    expect(bookButtons[0]).toBeEnabled();
    expect(bookButtons[1]).toBeDisabled();
    expect(bookButtons[2]).toBeDisabled();
  });

  it('enforces ticket stepper limits (1..seatsAvailable), updates live total, refreshes seats, and shows errors', async () => {
    const user = userEvent.setup();
    const futureIso = new Date(Date.now() + 86_400_000).toISOString();
    let seats = 2;
    let shouldFailBook = true;

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith('/events') && (!init?.method || init.method === 'GET')) {
        return jsonResponse({
          events: [
            {
              id: 'e1',
              code: 'ROCK-1',
              name: 'Rock Night',
              venue: 'Grand Arena',
              category: 'concert',
              dateTime: futureIso,
              price: 25.5,
              seatsAvailable: seats,
            },
          ],
        });
      }
      if (url.endsWith('/events/e1/book') && init?.method === 'POST') {
        if (shouldFailBook) {
          shouldFailBook = false;
          return jsonResponse(
            { error: { code: 'NOT_ENOUGH_SEATS', message: 'Not enough seats available' } },
            400,
          );
        }
        seats = 0;
        return jsonResponse({
          booking: {
            id: 'b1',
            userId: 'u1',
            eventId: 'e1',
            tickets: 2,
            pricePerTicket: 25.5,
            totalPrice: 51,
            bookedAt: new Date().toISOString(),
            status: 'CONFIRMED',
            cancelledAt: null,
          },
        }, 201);
      }
      return jsonResponse({});
    });

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    );

    const bookBtn = await screen.findByRole('button', { name: /^book$/i });
    await user.click(bookBtn);

    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeInTheDocument();

    const decreaseBtn = screen.getByRole('button', { name: /decrease tickets/i });
    const increaseBtn = screen.getByRole('button', { name: /increase tickets/i });

    expect(decreaseBtn).toBeDisabled();
    expect(within(dialog).getByText(/\$25\.50/)).toBeInTheDocument();

    await user.click(increaseBtn);
    expect(increaseBtn).toBeDisabled(); // capped at seatsAvailable = 2
    expect(decreaseBtn).toBeEnabled();
    expect(within(dialog).getByText(/\$51\.00/)).toBeInTheDocument();

    // First attempt fails with server error shown in dialog
    await user.click(screen.getByRole('button', { name: /confirm booking/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/not enough seats available/i);

    // Second attempt succeeds, refreshes event list (now Sold out), and shows toast
    await user.click(screen.getByRole('button', { name: /confirm booking/i }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(await screen.findByText(/booking confirmed/i)).toBeInTheDocument();
    expect(await screen.findByText('Sold out')).toBeInTheDocument();
    expect(fetchSpy).toHaveBeenCalledWith(
      expect.stringMatching(/\/events\/e1\/book$/),
      expect.objectContaining({ method: 'POST' }),
    );
  });

  it('sends debounced filter values as search query params and resets on Clear', async () => {
    const user = userEvent.setup();
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse({ events: [] }));

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        expect.stringMatching(/\/events$/),
        expect.any(Object),
      );
    });

    await user.type(screen.getByLabelText(/search name/i), 'jazz');
    await user.selectOptions(screen.getByLabelText(/category/i), 'concert');
    await user.type(screen.getByLabelText(/min price/i), '20');

    await waitFor(
      () => {
        const searchCall = fetchSpy.mock.calls.find(([url]) =>
          String(url).includes('/events/search?'),
        );
        expect(searchCall).toBeDefined();
        const urlStr = String(searchCall![0]);
        expect(urlStr).toContain('name=jazz');
        expect(urlStr).toContain('category=concert');
        expect(urlStr).toContain('minPrice=20');
      },
      { timeout: 2000 },
    );

    fetchSpy.mockClear();
    await user.click(screen.getByRole('button', { name: /clear/i }));

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        expect.stringMatching(/\/events$/),
        expect.any(Object),
      );
    });
  });
});
