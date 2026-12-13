import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import { apiRequest, setUnauthorizedHandler } from '../src/api/client';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('Frontend scaffold, auth, and routing', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('redirects unauthenticated users from protected routes to /login', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { name: /sign in/i })).toBeInTheDocument();
  });

  it('validates login form client-side and displays server errors on 401', async () => {
    const user = userEvent.setup();
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(
        jsonResponse({ error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' } }, 401),
      );

    render(
      <MemoryRouter initialEntries={['/login']}>
        <App />
      </MemoryRouter>,
    );

    await user.click(screen.getByRole('button', { name: /sign in/i }));
    expect(screen.getByText(/valid email/i)).toBeInTheDocument();
    expect(screen.getByText(/password is required/i)).toBeInTheDocument();
    expect(fetchSpy).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/email/i), 'alice@example.com');
    await user.type(screen.getByLabelText(/password/i), 'wrongpassword');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/invalid email or password/i);
  });

  it('validates register form client-side and displays server conflict errors', async () => {
    const user = userEvent.setup();
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(
        jsonResponse({ error: { code: 'EMAIL_EXISTS', message: 'Email already registered' } }, 409),
      );

    render(
      <MemoryRouter initialEntries={['/register']}>
        <App />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/email/i), 'bad-email');
    await user.type(screen.getByLabelText(/password/i), 'short');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(screen.getByText(/name is required/i)).toBeInTheDocument();
    expect(screen.getByText(/valid email/i)).toBeInTheDocument();
    expect(screen.getByText(/at least 8 characters/i)).toBeInTheDocument();
    expect(fetchSpy).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/name/i), 'Alice');
    await user.clear(screen.getByLabelText(/email/i));
    await user.type(screen.getByLabelText(/email/i), 'alice@example.com');
    await user.clear(screen.getByLabelText(/password/i));
    await user.type(screen.getByLabelText(/password/i), 'StrongPassword1');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/email already registered/i);
  });

  it('stores token & user in localStorage on login, redirects to /, and hides Admin link for USER', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith('/auth/login')) {
        return jsonResponse({
          token: 'jwt-user-token',
          user: { id: 'u1', name: 'Alice', email: 'alice@example.com', role: 'USER' },
        });
      }
      return jsonResponse({ events: [] });
    });

    render(
      <MemoryRouter initialEntries={['/login']}>
        <App />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/email/i), 'alice@example.com');
    await user.type(screen.getByLabelText(/password/i), 'StrongPassword1');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(localStorage.getItem('auth_token')).toBe('jwt-user-token');
    });
    expect(JSON.parse(localStorage.getItem('auth_user') ?? 'null')).toMatchObject({
      email: 'alice@example.com',
      role: 'USER',
    });

    expect(await screen.findByRole('link', { name: /my bookings/i })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /admin/i })).not.toBeInTheDocument();
  });

  it('blocks USER from /admin while allowing ADMIN to view /admin and Admin nav link', async () => {
    localStorage.setItem('auth_token', 'jwt-user-token');
    localStorage.setItem(
      'auth_user',
      JSON.stringify({ id: 'u1', name: 'Alice', email: 'alice@example.com', role: 'USER' }),
    );
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse({ events: [] }));

    const { unmount } = render(
      <MemoryRouter initialEntries={['/admin']}>
        <App />
      </MemoryRouter>,
    );

    expect(screen.queryByRole('heading', { name: /admin/i })).not.toBeInTheDocument();
    unmount();

    localStorage.setItem('auth_token', 'jwt-admin-token');
    localStorage.setItem(
      'auth_user',
      JSON.stringify({ id: 'a1', name: 'Admin', email: 'admin@example.com', role: 'ADMIN' }),
    );

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <App />
      </MemoryRouter>,
    );

    expect(await screen.findByRole('link', { name: /admin/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /admin/i })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /^events$/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /my bookings/i })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /eventhub/i })).toHaveAttribute('href', '/admin');
  });

  it('redirects ADMIN to /admin on login and when visiting / or /bookings', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith('/auth/login')) {
        return jsonResponse({
          token: 'jwt-admin-token',
          user: { id: 'a1', name: 'Admin', email: 'admin@example.com', role: 'ADMIN' },
        });
      }
      return jsonResponse({ events: [] });
    });

    const { unmount } = render(
      <MemoryRouter initialEntries={['/login']}>
        <App />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/email/i), 'admin@example.com');
    await user.type(screen.getByLabelText(/password/i), 'AdminSecret1');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByRole('heading', { name: /admin console/i })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /^events$/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /my bookings/i })).not.toBeInTheDocument();
    unmount();

    render(
      <MemoryRouter initialEntries={['/bookings']}>
        <App />
      </MemoryRouter>,
    );
    expect(await screen.findByRole('heading', { name: /admin console/i })).toBeInTheDocument();
  });

  it('attaches Authorization Bearer header and triggers logout callback on 401', async () => {
    localStorage.setItem('auth_token', 'expired-token');
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(
        jsonResponse({ error: { code: 'UNAUTHORIZED', message: 'Token expired' } }, 401),
      );

    await expect(apiRequest('/events')).rejects.toThrow(/token expired/i);

    const [, init] = fetchSpy.mock.calls[0];
    expect(init?.headers).toBeDefined();
    expect((init!.headers as Record<string, string>)['Authorization']).toBe(
      'Bearer expired-token',
    );
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });
});
