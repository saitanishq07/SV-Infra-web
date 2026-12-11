import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import App from '../App';

describe('SV Infra Expense Portal End-to-End Flow', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('authenticates, manages settings, adds/edits/deletes expenses, filters, and updates reports', async () => {
    const user = userEvent.setup();
    render(<App />);

    // 1. Login screen renders and rejects invalid credentials
    expect(await screen.findByText('Management Sign In')).toBeInTheDocument();
    await user.type(screen.getByLabelText('Management Email'), 'wrong@svinfradeveloper.com');
    await user.type(screen.getByLabelText('Password'), 'badpass');
    await user.click(screen.getByRole('button', { name: /Sign In to Portal/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/Invalid management credentials/i);

    // Sign in using demo Managing Director button
    await user.click(screen.getByRole('button', { name: /Use Managing Director/i }));
    await user.click(screen.getByRole('button', { name: /Sign In to Portal/i }));

    // 2. Dashboard loads with 4 KPI cards & 5 sidebar links
    expect(await screen.findByText("Today's Total Expenses")).toBeInTheDocument();
    expect(screen.getByText('Last 7 Days Expenses')).toBeInTheDocument();
    expect(screen.getByText('Last 15 Days Expenses')).toBeInTheDocument();
    expect(screen.getByText('Last 30 Days Expenses')).toBeInTheDocument();

    const nav = screen.getByRole('navigation', { name: /Primary Navigation/i });
    expect(within(nav).getByText('Dashboard')).toBeInTheDocument();
    expect(within(nav).getByText('Add Expense')).toBeInTheDocument();
    expect(within(nav).getByText('Expense Records')).toBeInTheDocument();
    expect(within(nav).getByText('Reports')).toBeInTheDocument();
    expect(within(nav).getByText('Settings')).toBeInTheDocument();

    // 3. Settings: Add a new Site and a new Employee
    await user.click(within(nav).getByText('Settings'));
    expect(await screen.findByText('Portal Master Settings')).toBeInTheDocument();

    await user.type(screen.getByPlaceholderText(/Highway Phase III Venture/i), 'Oakridge Layout');
    await user.click(screen.getByRole('button', { name: /Add Site/i }));
    expect(await screen.findByText('Oakridge Layout')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Employee Names/i }));
    await user.type(screen.getByPlaceholderText(/Kiran Rao/i), 'Vikram Singh');
    await user.click(screen.getByRole('button', { name: /Add Employee/i }));
    expect(await screen.findByText('Vikram Singh')).toBeInTheDocument();

    // 4. Add Expense using newly added Site & Employee
    await user.click(within(nav).getByText('Add Expense'));
    expect(await screen.findByText('Add New Expense')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText(/Site Name \*/i), 'Oakridge Layout');
    await user.selectOptions(screen.getByLabelText(/Expense Category \*/i), 'Materials');
    await user.type(screen.getByLabelText(/Amount \(₹\) \*/i), '7500');
    await user.type(screen.getByLabelText(/Description \*/i), 'Boundary Pillar Bricks');
    await user.selectOptions(screen.getByLabelText(/Paid By \*/i), 'Vikram Singh');
    await user.type(screen.getByLabelText(/Paid To \*/i), 'Lakshmi Brick Works');
    await user.selectOptions(screen.getByLabelText(/Payment Mode \*/i), 'UPI');
    await user.selectOptions(screen.getByLabelText(/Bill Received \*/i), 'yes');

    await user.click(screen.getByRole('button', { name: /SAVE EXPENSE/i }));

    expect(await screen.findByText('Expense saved successfully.')).toBeInTheDocument();
    expect(await screen.findByText('Boundary Pillar Bricks')).toBeInTheDocument();

    // 5. Expense Records: Search, Edit, and Delete with confirmation
    await user.click(within(nav).getByText('Expense Records'));
    const searchBox = await screen.findByLabelText('Search expenses');
    await user.type(searchBox, 'Boundary Pillar Bricks');
    expect(screen.getByText('Lakshmi Brick Works')).toBeInTheDocument();

    // Edit record
    await user.click(screen.getByLabelText('Edit Boundary Pillar Bricks'));
    const modal = await screen.findByRole('dialog', { name: /Edit Expense Modal/i });
    const descInput = within(modal).getByLabelText(/Description \*/i);
    await user.clear(descInput);
    await user.type(descInput, 'Boundary Pillar Bricks Updated');
    await user.click(within(modal).getByRole('button', { name: /UPDATE EXPENSE/i }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: /Edit Expense Modal/i })).not.toBeInTheDocument();
    });
    await user.clear(searchBox);
    await user.type(searchBox, 'Boundary Pillar Bricks Updated');
    expect(await screen.findByText('Boundary Pillar Bricks Updated')).toBeInTheDocument();

    // Delete record with confirmation
    await user.click(screen.getByLabelText('Delete Boundary Pillar Bricks Updated'));
    const deleteDialog = await screen.findByRole('dialog', {
      name: /Delete Expense Confirmation/i,
    });
    await user.click(within(deleteDialog).getByRole('button', { name: /Delete Expense/i }));
    await waitFor(() => {
      expect(screen.queryByText('Boundary Pillar Bricks Updated')).not.toBeInTheDocument();
    });

    // 6. Reports section: switch ranges and check breakdowns
    await user.click(within(nav).getByText('Reports'));
    expect(await screen.findByText("Today's Expense Report")).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Last 7 Days Report/i }));
    expect(await screen.findByText('Last 7 Days Expense Report')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Custom Date Report/i }));
    expect(await screen.findByLabelText('From Date')).toBeInTheDocument();
  }, 30000);
});
