import React from 'react';
import { fireEvent, render, waitFor, within } from '@testing-library/react-native';

import TimeSelectionScreen from '../src/screens/TimeSelectionScreen';
import { useSessionStore } from '../src/store/sessionStore';
import { fetchGameInstallations } from '../src/api/games';
import { createSession } from '../src/api/sessions';
import Typography from '../src/theme/typography';
import { printSessionSlip } from '../src/utils/print';

jest.mock('../src/api/games', () => ({ fetchGameInstallations: jest.fn().mockResolvedValue([]) }));
jest.mock('../src/api/sessions', () => ({ createSession: jest.fn().mockResolvedValue({ id: 42 }) }));
jest.mock('../src/utils/sessionSlip', () => ({ buildSessionSlipHtml: jest.fn().mockReturnValue('<html></html>') }));
jest.mock('../src/utils/print', () => ({ printSessionSlip: jest.fn().mockResolvedValue(undefined) }));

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
  it('shows promo price, GST and inclusive total in a confirmation popup with bold amounts', async () => {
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
    expect(screen.getByText('Confirm Session')).toBeTruthy();
    expect(screen.getByTestId('confirmation-price-value')).toHaveTextContent('Rs. 425 per person');
    expect(screen.getByTestId('confirmation-price-value')).toHaveStyle({ fontWeight: Typography.bold });
    expect(screen.getByTestId('confirmation-gst-value')).toHaveTextContent('Rs. 77');
    expect(screen.getByTestId('confirmation-gst-value')).toHaveStyle({ fontWeight: Typography.bold });
    await fireEvent.press(screen.getByText('Cancel'));
    expect(screen.queryByText('Confirm Session')).toBeNull();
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

  it('creates and prints the session only after confirmation', async () => {
    const screen = await render(<TimeSelectionScreen navigation={navigation} route={route} />);
    await fireEvent.press(screen.getByRole('radio', { name: '15 minutes' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Confirm session booking' }));
    expect(createSession).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByText('Confirm & Print'));
    await waitFor(() => expect(createSession).toHaveBeenCalledWith({
      game_id: 1,
      duration_minutes: 15,
    }));
    expect(printSessionSlip).toHaveBeenCalledWith('<html></html>');
    expect(navigation.navigate).toHaveBeenCalledWith('SessionSummary', { sessionId: 42 });
  });
});