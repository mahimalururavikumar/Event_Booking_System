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

function loginAs(role: 'USER' | 'ADMIN') {
  localStorage.setItem('auth_token', `jwt-${role.toLowerCase()}-token`);
  localStorage.setItem(
    'auth_user',
    JSON.stringify({ id: 'u1', name: role, email: `${role.toLowerCase()}@example.com`, role }),
  );
}

describe('Admin page', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('prevents USER from opening /admin', async () => {
    loginAs('USER');
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse({ events: [] }));

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <App />
      </MemoryRouter>,
    );

    expect(screen.queryByRole('heading', { name: /admin console/i })).not.toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: /upcoming events/i })).toBeInTheDocument();
  });

  it('validates create form client-side, converts datetime-local to ISO UTC, and shows duplicate-code server error', async () => {
    const user = userEvent.setup();
    loginAs('ADMIN');

    let failDuplicate = true;
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith('/events') && (!init?.method || init.method === 'GET')) {
        return jsonResponse({ events: [] });
      }
      if (url.endsWith('/events') && init?.method === 'POST') {
        if (failDuplicate) {
          failDuplicate = false;
          return jsonResponse(
            { error: { code: 'EVENT_CODE_EXISTS', message: 'Event code already exists' } },
            409,
          );
        }
        const parsed = JSON.parse(String(init.body));
        return jsonResponse(
          {
            event: {
              id: 'e-new',
              ...parsed,
              code: String(parsed.code).toUpperCase(),
            },
          },
          201,
        );
      }
      return jsonResponse({});
    });

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <App />
      </MemoryRouter>,
    );

    await screen.findByRole('heading', { name: /admin console/i });

    // Submit empty create form -> client-side validation errors, no POST
    await user.click(screen.getByRole('button', { name: /create event/i }));
    expect(screen.getByText(/event code is required/i)).toBeInTheDocument();
    expect(screen.getByText(/event name is required/i)).toBeInTheDocument();
    expect(fetchSpy).not.toHaveBeenCalledWith(
      expect.stringMatching(/\/events$/),
      expect.objectContaining({ method: 'POST' }),
    );

    // Fill form and hit server 409 duplicate code
    await user.type(screen.getByLabelText(/event code/i), 'CONF-2026');
    await user.type(screen.getByLabelText(/event name/i), 'Tech Summit');
    await user.type(screen.getByLabelText(/venue/i), 'Main Hall');
    await user.selectOptions(screen.getByLabelText(/category/i), 'conference');
    await user.type(screen.getByLabelText(/date & time/i), '2026-12-25T18:30');
    await user.clear(screen.getByLabelText(/price/i));
    await user.type(screen.getByLabelText(/price/i), '99.5');
    await user.clear(screen.getByLabelText(/seats available/i));
    await user.type(screen.getByLabelText(/seats available/i), '120');

    await user.click(screen.getByRole('button', { name: /create event/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/event code already exists/i);

    // Retry -> succeeds with ISO UTC dateTime
    await user.click(screen.getByRole('button', { name: /create event/i }));
    await waitFor(() => {
      const postCall = fetchSpy.mock.calls.find(
        ([url, init]) => String(url).endsWith('/events') && init?.method === 'POST',
      );
      expect(postCall).toBeDefined();
      const body = JSON.parse(String(postCall![1]!.body));
      expect(body.dateTime).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    });
  });

  it('supports prefilled edit, add-seats per event, and delete with confirmation', async () => {
    const user = userEvent.setup();
    loginAs('ADMIN');

    let events = [
      {
        id: 'e1',
        code: 'ROCK-1',
        name: 'Rock Night',
        venue: 'City Arena',
        category: 'concert',
        dateTime: '2026-12-28T19:00:00.000Z',
        price: 50,
        seatsAvailable: 10,
      },
    ];

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith('/events') && (!init?.method || init.method === 'GET')) {
        return jsonResponse({ events });
      }
      if (url.endsWith('/events/e1') && init?.method === 'PUT') {
        const body = JSON.parse(String(init.body));
        events = [{ ...events[0], ...body }];
        return jsonResponse({ event: events[0] });
      }
      if (url.endsWith('/events/e1/add-seats') && init?.method === 'POST') {
        const body = JSON.parse(String(init.body));
        events = [{ ...events[0], seatsAvailable: events[0].seatsAvailable + body.seats }];
        return jsonResponse({ event: events[0] });
      }
      if (url.endsWith('/events/e1') && init?.method === 'DELETE') {
        events = [];
        return new Response(null, { status: 204 });
      }
      return jsonResponse({});
    });

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <App />
      </MemoryRouter>,
    );

    expect(await screen.findByText('Rock Night')).toBeInTheDocument();

    // Add seats
    const addSeatsInput = screen.getByLabelText(/add seats for rock night/i);
    await user.clear(addSeatsInput);
    await user.type(addSeatsInput, '25');
    await user.click(screen.getByRole('button', { name: /add seats/i }));

    await waitFor(() => {
      expect(screen.getByText(/35 seats/i)).toBeInTheDocument();
    });

    // Edit prefilled
    await user.click(screen.getByRole('button', { name: /^edit$/i }));
    const editDialog = screen.getByRole('dialog');
    const nameInput = within(editDialog).getByLabelText(/event name/i);
    expect(nameInput).toHaveValue('Rock Night');
    await user.clear(nameInput);
    await user.type(nameInput, 'Rock Night Updated');
    await user.click(within(editDialog).getByRole('button', { name: /save changes/i }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(await screen.findByText('Rock Night Updated')).toBeInTheDocument();

    // Verify PUT did not send seatsAvailable
    const putCall = fetchSpy.mock.calls.find(
      ([url, init]) => String(url).endsWith('/events/e1') && init?.method === 'PUT',
    );
    expect(JSON.parse(String(putCall![1]!.body))).not.toHaveProperty('seatsAvailable');

    // Delete asks for confirmation
    await user.click(screen.getByRole('button', { name: /^delete$/i }));
    const confirmDialog = screen.getByRole('dialog');
    await user.click(within(confirmDialog).getByRole('button', { name: /confirm delete/i }));

    await waitFor(() => {
      expect(screen.queryByText('Rock Night Updated')).not.toBeInTheDocument();
    });
  });
});
