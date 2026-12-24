import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import axios from 'axios';

import PS5PricingScreen from '../src/screens/PS5PricingScreen';
import PS5SessionContactScreen from '../src/screens/PS5SessionContactScreen';
import PS5SessionSummaryScreen from '../src/screens/PS5SessionSummaryScreen';
import { usePS5SessionStore } from '../src/store/ps5SessionStore';
import { printSessionSlip } from '../src/utils/print';

jest.mock('axios');
jest.mock('../src/utils/print', () => ({
  printSessionSlip: jest.fn().mockResolvedValue(undefined),
  shareSessionSlip: jest.fn().mockResolvedValue(undefined),
}));

const navigation = { navigate: jest.fn() } as any;

beforeEach(() => {
  usePS5SessionStore.getState().resetFlow();
  jest.clearAllMocks();
  (axios.post as jest.Mock).mockResolvedValue({});
});

describe('PS5 packages', () => {
  it.each([
    [30, 200, 150, 50, '30 Minutes', '30 minutes'],
    [60, 350, 250, 100, '1 Hour (60 Minutes)', '1 hour'],
  ])('carries the %i-minute racing offer through contact, summary and print', async (minutes, original, discounted, savings, label, duration) => {
    const pricing = await render(<PS5PricingScreen navigation={navigation} route={{} as any} />);
    expect(pricing.getByLabelText('All Games Package artwork')).toBeTruthy();
    expect(pricing.getByLabelText('GTA package artwork')).toBeTruthy();
    expect(pricing.getByLabelText('Racing Experience artwork')).toBeTruthy();
    expect(pricing.getByText('Minimum age: 15 years.')).toBeTruthy();
    expect(pricing.queryByText('15 Minutes')).toBeNull();
    await fireEvent.press(pricing.getByText(label));
    await fireEvent.press(pricing.getByText('Start Session'));

    expect(navigation.navigate).toHaveBeenCalledWith('PS5SessionContact');
    expect(usePS5SessionStore.getState().selectedPackage).toMatchObject({
      packageType: 'RACING',
      players: 1,
      durationMinutes: minutes,
      originalPrice: original,
      discountedPrice: discounted,
      savings,
    });
    await pricing.unmount();

    const contact = await render(<PS5SessionContactScreen navigation={navigation} route={{} as any} />);
    expect(contact.getByText(`1 player • ${duration}`)).toBeTruthy();
    expect(contact.getByText(`Offer Price: Rs ${discounted}`)).toBeTruthy();
    await fireEvent.changeText(contact.getByPlaceholderText('Enter your name'), 'Test Player');
    await fireEvent.changeText(contact.getByPlaceholderText('e.g. 9876543210'), '9876543210');
    await fireEvent.press(contact.getByText('Continue'));
    expect(navigation.navigate).toHaveBeenCalledWith('PS5SessionSummary');
    await contact.unmount();

    const summary = await render(<PS5SessionSummaryScreen navigation={navigation} route={{} as any} />);
    expect(summary.getByText(`Duration: ${duration}`)).toBeTruthy();
    await fireEvent.press(summary.getByText('Print'));
    await waitFor(() => expect(printSessionSlip).toHaveBeenCalled());
    expect(axios.post).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({
      selected_game: 'Racing Experience',
      selected_session_time: String(minutes),
      original_game_price: original,
      final_price_incl_gst: discounted,
    }), expect.any(Object));
    expect(printSessionSlip).toHaveBeenCalledWith(expect.stringContaining(duration));
    expect(printSessionSlip).toHaveBeenCalledWith(expect.stringContaining(`Rs ${original}`));
    expect(printSessionSlip).toHaveBeenCalledWith(expect.stringContaining(`Rs ${discounted}`));
  });

  it('switches back to All Games when its group controls are used', async () => {
    const screen = await render(<PS5PricingScreen navigation={navigation} route={{} as any} />);
    await fireEvent.press(screen.getByText('30 Minutes'));
    await fireEvent.press(screen.getByText('2P'));
    await fireEvent.press(screen.getByText('Start Session'));
    expect(usePS5SessionStore.getState().selectedPackage).toMatchObject({
      packageType: 'ALL_GAMES', players: 2, durationMinutes: 60, discountedPrice: 269,
    });
  });

  it('keeps GTA hourly pricing after switching from a racing session', async () => {
    const screen = await render(<PS5PricingScreen navigation={navigation} route={{} as any} />);
    await fireEvent.press(screen.getByText('30 Minutes'));
    await fireEvent.press(screen.getAllByText('3 Hours')[1]);
    await fireEvent.press(screen.getByText('Start Session'));
    expect(usePS5SessionStore.getState().selectedPackage).toMatchObject({
      packageType: 'GTA_V1', players: 1, durationMinutes: 180,
      originalPrice: 599, discountedPrice: 469,
    });
  });

  it('offers a standalone 30-minute extension at Rs 75', async () => {
    const screen = await render(<PS5PricingScreen navigation={navigation} route={{} as any} />);
    expect(screen.getByText('For an existing All Games session. Add 30 minutes at Rs 75 per increment.')).toBeTruthy();
    expect(screen.getByLabelText('Remove 30 minutes').props.accessibilityState.disabled).toBe(true);
    await fireEvent.press(screen.getByText('Select extra time: 30 minutes'));
    await fireEvent.press(screen.getByText('Start Session'));
    expect(usePS5SessionStore.getState().selectedPackage).toMatchObject({
      packageType: 'ALL_GAMES_EXTENSION', durationMinutes: 30, players: 1,
      originalPrice: 75, discountedPrice: 75, savings: 0,
    });
  });

  it('carries multiple extra-time increments through contact, payload and print', async () => {
    const pricing = await render(<PS5PricingScreen navigation={navigation} route={{} as any} />);
    await fireEvent.press(pricing.getByText('2P'));
    await fireEvent.press(pricing.getByLabelText('Add 30 minutes'));
    await fireEvent.press(pricing.getByLabelText('Add 30 minutes'));
    await fireEvent.press(pricing.getByLabelText('Remove 30 minutes'));
    await fireEvent.press(pricing.getByText('Select extra time: 60 minutes'));
    await fireEvent.press(pricing.getByText('Start Session'));
    expect(usePS5SessionStore.getState().selectedPackage).toMatchObject({
      packageType: 'ALL_GAMES_EXTENSION', durationMinutes: 60, players: 2,
      originalPrice: 150, discountedPrice: 150, savings: 0,
    });
    await pricing.unmount();

    const contact = await render(<PS5SessionContactScreen navigation={navigation} route={{} as any} />);
    expect(contact.getByText('2 players • 1 hour')).toBeTruthy();
    expect(contact.getByText('Offer Price: Rs 150')).toBeTruthy();
    await fireEvent.changeText(contact.getByPlaceholderText('Enter your name'), 'Test Player');
    await fireEvent.changeText(contact.getByPlaceholderText('e.g. 9876543210'), '9876543210');
    await fireEvent.press(contact.getByText('Continue'));
    await contact.unmount();

    const summary = await render(<PS5SessionSummaryScreen navigation={navigation} route={{} as any} />);
    expect(summary.getByText('Duration: 1 hour')).toBeTruthy();
    expect(summary.queryByText(/Strike Price:/)).toBeNull();
    await fireEvent.press(summary.getByText('Print'));
    await waitFor(() => expect(printSessionSlip).toHaveBeenCalled());
    expect(axios.post).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({
      selected_game: 'PS5 All Games Extra Time', selected_session_time: '60',
      original_game_price: 150, final_price_incl_gst: 150, discount_pct: 0,
    }), expect.any(Object));
    expect(printSessionSlip).toHaveBeenCalledWith(expect.stringContaining('All Games Extra Time'));
    expect(printSessionSlip).toHaveBeenCalledWith(expect.stringContaining('Rs 150'));
    expect(printSessionSlip).not.toHaveBeenCalledWith(expect.stringContaining('Strike Price'));
  });
});