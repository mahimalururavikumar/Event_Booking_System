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

function loginAsUser() {
  localStorage.setItem('auth_token', 'jwt-user-token');
  localStorage.setItem(
    'auth_user',
    JSON.stringify({ id: 'u1', name: 'Alice', email: 'alice@example.com', role: 'USER' }),
  );
}

describe('My Bookings page', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    loginAsUser();
  });

  it('shows Cancel button only when canCancel is true and hides it for cancelled/started bookings', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      jsonResponse({
        bookings: [
          {
            id: 'b1',
            userId: 'u1',
            eventId: 'e1',
            tickets: 2,
            pricePerTicket: 50,
            totalPrice: 100,
            bookedAt: '2026-12-10T10:00:00.000Z',
            status: 'CONFIRMED',
            cancelledAt: null,
            canCancel: true,
            event: {
              id: 'e1',
              code: 'CONF-1',
              name: 'Upcoming Summit',
              venue: 'Grand Hall',
              dateTime: '2026-12-28T18:00:00.000Z',
            },
          },
          {
            id: 'b2',
            userId: 'u1',
            eventId: 'e2',
            tickets: 1,
            pricePerTicket: 30,
            totalPrice: 30,
            bookedAt: '2026-12-09T10:00:00.000Z',
            status: 'CONFIRMED',
            cancelledAt: null,
            canCancel: false,
            event: {
              id: 'e2',
              code: 'PAST-1',
              name: 'Started Show',
              venue: 'Club',
              dateTime: '2026-12-11T18:00:00.000Z',
            },
          },
          {
            id: 'b3',
            userId: 'u1',
            eventId: 'e3',
            tickets: 3,
            pricePerTicket: 20,
            totalPrice: 60,
            bookedAt: '2026-12-08T10:00:00.000Z',
            status: 'CANCELLED',
            cancelledAt: '2026-12-09T12:00:00.000Z',
            canCancel: false,
            event: {
              id: 'e3',
              code: 'CANC-1',
              name: 'Cancelled Gig',
              venue: 'Arena',
              dateTime: '2026-12-29T18:00:00.000Z',
            },
          },
        ],
      }),
    );

    render(
      <MemoryRouter initialEntries={['/bookings']}>
        <App />
      </MemoryRouter>,
    );

    expect(await screen.findByText('Upcoming Summit')).toBeInTheDocument();
    expect(screen.getByText('Started Show')).toBeInTheDocument();
    expect(screen.getByText('Cancelled Gig')).toBeInTheDocument();
    expect(screen.getByText('₹100.00')).toBeInTheDocument();

    const cancelButtons = screen.getAllByRole('button', { name: /cancel booking/i });
    expect(cancelButtons).toHaveLength(1);
  });

  it('opens confirmation dialog, cancels booking, refreshes list, and shows empty state when none exist', async () => {
    const user = userEvent.setup();
    let status: 'CONFIRMED' | 'CANCELLED' = 'CONFIRMED';

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith('/bookings/me')) {
        return jsonResponse({
          bookings: [
            {
              id: 'b1',
              userId: 'u1',
              eventId: 'e1',
              tickets: 2,
              pricePerTicket: 40,
              totalPrice: 80,
              bookedAt: '2026-12-10T10:00:00.000Z',
              status,
              cancelledAt: status === 'CANCELLED' ? '2026-12-11T10:00:00.000Z' : null,
              canCancel: status === 'CONFIRMED',
              event: {
                id: 'e1',
                code: 'EVT-1',
                name: 'Jazz Night',
                venue: 'Blue Note',
                dateTime: '2026-12-28T20:00:00.000Z',
              },
            },
          ],
        });
      }
      if (url.endsWith('/bookings/b1/cancel') && init?.method === 'POST') {
        status = 'CANCELLED';
        return jsonResponse({
          booking: {
            id: 'b1',
            userId: 'u1',
            eventId: 'e1',
            tickets: 2,
            pricePerTicket: 40,
            totalPrice: 80,
            bookedAt: '2026-12-10T10:00:00.000Z',
            status: 'CANCELLED',
            cancelledAt: '2026-12-11T10:00:00.000Z',
          },
        });
      }
      return jsonResponse({});
    });

    const { unmount } = render(
      <MemoryRouter initialEntries={['/bookings']}>
        <App />
      </MemoryRouter>,
    );

    const cancelBtn = await screen.findByRole('button', { name: /cancel booking/i });
    await user.click(cancelBtn);

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /confirm cancel/i }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(fetchSpy).toHaveBeenCalledWith(
      expect.stringMatching(/\/bookings\/b1\/cancel$/),
      expect.objectContaining({ method: 'POST' }),
    );
    expect(await screen.findByText('CANCELLED')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /cancel booking/i })).not.toBeInTheDocument();

    unmount();

    // Empty state check
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse({ bookings: [] }));
    render(
      <MemoryRouter initialEntries={['/bookings']}>
        <App />
      </MemoryRouter>,
    );
    expect(await screen.findByText(/no bookings yet/i)).toBeInTheDocument();
  });
});
