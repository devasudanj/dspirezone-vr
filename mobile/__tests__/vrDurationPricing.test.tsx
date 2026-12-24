import React from 'react';
import { Alert } from 'react-native';
import { fireEvent, render, within } from '@testing-library/react-native';

import TimeSelectionScreen from '../src/screens/TimeSelectionScreen';
import { useSessionStore } from '../src/store/sessionStore';
import { fetchGameInstallations } from '../src/api/games';

jest.mock('../src/api/games', () => ({ fetchGameInstallations: jest.fn().mockResolvedValue([]) }));

const navigation = { navigate: jest.fn() } as any;
const route = { params: { gameId: 1 } } as any;

beforeEach(() => {
  useSessionStore.getState().resetFlow();
  useSessionStore.setState({
    selectedGame: { id: 1, name: 'Test VR Game', price_15_minutes: 250 } as any,
    discountCode: 'TEST15',
    discountPercent: 15,
  });
  jest.clearAllMocks();
  (fetchGameInstallations as jest.Mock).mockResolvedValue([]);
});

describe('VR duration pricing', () => {
  it('shows promo price, GST and inclusive total for both durations and in confirmation', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const screen = await render(<TimeSelectionScreen navigation={navigation} route={route} />);

    const fifteen = within(screen.getByRole('radio', { name: '15 minutes' }));
    expect(fifteen.getByText('After promo: Rs. 213 per person')).toBeTruthy();
    expect(fifteen.getByText('GST (18%): Rs. 38')).toBeTruthy();
    expect(fifteen.getByText('Total incl. GST: Rs. 251')).toBeTruthy();

    const thirty = within(screen.getByRole('radio', { name: '30 minutes' }));
    expect(thirty.getByText('After promo: Rs. 425 per person')).toBeTruthy();
    expect(thirty.getByText('GST (18%): Rs. 77')).toBeTruthy();
    expect(thirty.getByText('Total incl. GST: Rs. 502')).toBeTruthy();
    await fireEvent.press(screen.getByRole('radio', { name: '30 minutes' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Confirm session booking' }));
    expect(alert).toHaveBeenCalledWith('Confirm Session', expect.stringContaining(
      'Price after promo: Rs. 425 per person\nGST (18%): Rs. 77\nFinal Price incl GST: Rs. 502 per person',
    ), expect.any(Array));
    alert.mockRestore();
  });

  it('uses the actual selected discount, including zero percent', async () => {
    useSessionStore.setState({ discountCode: 'ZERO', discountPercent: 0 });
    const screen = await render(<TimeSelectionScreen navigation={navigation} route={route} />);
    const fifteen = within(screen.getByRole('radio', { name: '15 minutes' }));
    expect(fifteen.getByText('After promo: Rs. 250 per person')).toBeTruthy();
    expect(fifteen.getByText('ZERO • 0% OFF')).toBeTruthy();
    expect(fifteen.getByText('GST (18%): Rs. 45')).toBeTruthy();
    expect(fifteen.getByText('Total incl. GST: Rs. 295')).toBeTruthy();
  });
});