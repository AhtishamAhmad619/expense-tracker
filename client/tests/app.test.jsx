import { render, screen, cleanup, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { api } from '../src/api';
import { Auth } from '../src/auth';
import Login from '../src/Login';
import TransactionForm from '../src/TransactionForm';
import Transactions from '../src/Transactions';

vi.mock('../src/api', () => ({ api: vi.fn(), money: (n) => `₹${n / 100}`, today: () => '2026-12-26' }));

const data = {
  '/accounts': [{ _id: 'a1', name: 'Cash' }],
  '/categories': [{ _id: 'c1', name: 'Food', type: 'expense' }],
};
beforeEach(() => api.mockImplementation(async (path) => data[path] || { items: [], pages: 0 }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });

test('login form sends credentials and stores the token', async () => {
  const login = vi.fn();
  api.mockResolvedValue({ token: 't1' });
  render(<Auth.Provider value={{ login }}><Login /></Auth.Provider>);
  await userEvent.type(screen.getByPlaceholderText('Email'), 'a@test.com');
  await userEvent.type(screen.getByPlaceholderText(/Password/), 'password123');
  await userEvent.click(screen.getByRole('button', { name: 'Login' }));
  expect(api).toHaveBeenCalledWith('/auth/login', { method: 'POST', body: { email: 'a@test.com', password: 'password123' } });
  await waitFor(() => expect(login).toHaveBeenCalledWith('t1'));
});

test('transaction form saves the amount in paise', async () => {
  const onDone = vi.fn();
  render(<TransactionForm onDone={onDone} />);
  await userEvent.type(await screen.findByLabelText('Amount'), '12.50');
  await userEvent.click(screen.getByRole('button', { name: 'Save' }));
  expect(api).toHaveBeenCalledWith('/transactions', { method: 'POST', body: expect.objectContaining({ amount: 1250, category: 'c1', account: 'a1', date: '2026-12-26' }) });
  await waitFor(() => expect(onDone).toHaveBeenCalled());
});

test('transaction list shows the empty state and applies a filter', async () => {
  render(<Transactions />);
  expect(await screen.findByText('No transactions found.')).toBeTruthy();
  await userEvent.selectOptions(screen.getByLabelText('Filter type'), 'income');
  await waitFor(() => expect(api).toHaveBeenCalledWith(expect.stringContaining('type=income')));
});
