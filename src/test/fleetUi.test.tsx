import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import App from '../App';

describe('Vehicle & Fleet Complete Section 12 Workflow', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('completes vehicle, driver, fuel, advance + adjustment, maintenance, and vehicle report flow', async () => {
    const user = userEvent.setup();
    render(<App />);

    // Sign in as Admin
    await user.click(await screen.findByRole('button', { name: /Use Managing Director/i }));
    await user.click(screen.getByRole('button', { name: /Sign In to Portal/i }));

    // Open Vehicle & Fleet in sidebar
    const nav = await screen.findByRole('navigation', { name: /Primary Navigation/i });
    await user.click(within(nav).getByText('Vehicle & Fleet'));
    expect(await screen.findByText('Vehicle & Fleet Management')).toBeInTheDocument();

    // 1. Add a Driver
    await user.click(screen.getByRole('button', { name: 'Drivers' }));
    await user.type(screen.getByPlaceholderText(/e\.g\., Ramesh Yadav/i), 'Kiran Reddy');
    await user.click(screen.getByRole('button', { name: /Add Driver/i }));
    expect(await screen.findByText('Kiran Reddy')).toBeInTheDocument();

    // 2. Register a Vehicle and assign driver
    await user.click(screen.getByRole('button', { name: 'Vehicles' }));
    await user.click(screen.getByRole('button', { name: /Register Vehicle/i }));
    await user.type(screen.getByPlaceholderText(/TS 09 UB 4521/i), 'TS 10 ZZ 9999');
    await user.type(screen.getByPlaceholderText(/Mahindra Scorpio-N/i), 'Ashok Leyland Tipper');
    const driverSelect = screen
      .getByText('Assigned Driver')
      .parentElement!.querySelector('select')!;
    await user.selectOptions(driverSelect, screen.getByRole('option', { name: 'Kiran Reddy' }));
    await user.click(screen.getByRole('button', { name: /Save Vehicle/i }));
    expect(await screen.findByText('TS 10 ZZ 9999')).toBeInTheDocument();

    // 3. Record Fuel Expense for TS 10 ZZ 9999 (40L @ 95 = ₹3,800)
    await user.click(screen.getByRole('button', { name: 'Fuel Management' }));
    const fuelVehSelect = screen.getByLabelText(/Select Vehicle \*/i);
    const vehOption = within(fuelVehSelect).getByText(/TS 10 ZZ 9999/);
    await user.selectOptions(fuelVehSelect, vehOption);
    await user.type(screen.getByLabelText(/Current Odometer/i), '480');
    await user.type(screen.getByLabelText(/Quantity/i), '40');
    await user.type(screen.getByLabelText(/Rate per/i), '95');
    await user.click(screen.getByRole('button', { name: /Save Fuel Record/i }));
    expect(await screen.findByText('Fuel record saved & synced to Vehicle Expenses.')).toBeInTheDocument();

    // 4. Record Driver Advance (₹5,000) and adjust ₹3,800 against the fuel expense
    await user.click(screen.getByRole('button', { name: 'Driver Advances' }));
    const advDriverSelect = screen.getByLabelText(/Driver Name \*/i);
    await user.selectOptions(
      advDriverSelect,
      within(advDriverSelect).getByRole('option', { name: 'Kiran Reddy' }),
    );
    await user.type(screen.getByLabelText(/Advance Amount/i), '5000');
    await user.type(screen.getByLabelText(/Purpose/i), 'Trip fuel advance');
    await user.click(screen.getByRole('button', { name: /Save Advance/i }));
    expect(await screen.findByText('Driver advance recorded.')).toBeInTheDocument();

    // Adjust ₹3,800 on Kiran Reddy's row
    const advRow = screen.getByText('Trip fuel advance').closest('tr')!;
    await user.click(within(advRow).getByRole('button', { name: /Adjust/i }));
    const recInput = screen
      .getByText(/Amount Recovered \/ Adjusted/i)
      .parentElement!.querySelector('input')!;
    await user.clear(recInput);
    await user.type(recInput, '3800');
    await user.click(screen.getByRole('button', { name: /Confirm Adjustment/i }));
    expect(await screen.findByText('Advance settlement / adjustment recorded.')).toBeInTheDocument();

    // 5. Add Maintenance Expense (₹2,500)
    await user.click(screen.getByRole('button', { name: 'Vehicle Expenses' }));
    const expVehSelect = screen.getByLabelText(/Select Vehicle \*/i);
    await user.selectOptions(expVehSelect, within(expVehSelect).getByText(/TS 10 ZZ 9999/));
    await user.selectOptions(screen.getByLabelText(/Expense Category \*/i), 'Vehicle Maintenance');
    await user.type(screen.getByLabelText(/Amount \(₹\) \*/i), '2500');
    await user.type(screen.getByLabelText(/Description \*/i), 'Brake lining service');
    await user.click(screen.getByRole('button', { name: /Save Vehicle Expense/i }));
    expect(await screen.findByText('Vehicle expense recorded & approved.')).toBeInTheDocument();

    // 6. Check Vehicle Reports & verify ₹3,800 Fuel + ₹1,200 Net Advance + ₹2,500 Maint = ₹7,500
    await user.click(screen.getByRole('button', { name: 'Vehicle Reports' }));
    const matches = await screen.findAllByText('TS 10 ZZ 9999');
    const cardHeading = matches.find((el) => el.tagName === 'DIV')!;
    const card = cardHeading.closest('div.rounded-xl') as HTMLElement;
    expect(within(card).getByText('Total: ₹7,500.00')).toBeInTheDocument();

    // 7. Also verify Vehicle Expense can be entered directly from sidebar "Add Expense"
    await user.click(within(nav).getByText('Add Expense'));
    await user.click(screen.getByRole('button', { name: /Vehicle Expense/i }));
    expect(await screen.findByText('Submit Vehicle Expense')).toBeInTheDocument();
  }, 40000);
});
