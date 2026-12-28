import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';

import GameTypeSelectionScreen from '../src/screens/GameTypeSelectionScreen';
import { trackGameTypeSelected } from '../src/utils/analytics';

jest.mock('../src/utils/analytics', () => ({ trackGameTypeSelected: jest.fn() }));

const navigation = { navigate: jest.fn() } as any;

beforeEach(() => jest.clearAllMocks());

describe('experience selection', () => {
  it.each([
    ['NEX_PLAYGROUND', 'Action Playground', 'NexPlaygroundLibrary', require('../assets/experience-action-playground.jpg')],
    ['VR', 'VR Games', 'GameLibrary', require('../assets/experience-vr-games.jpg')],
    ['PS5', 'PS5 Packages', 'PS5Pricing', require('../assets/ps5-experience-banner.jpeg')],
  ])('shows the complete %s artwork and opens the correct section', async (id, title, route, source) => {
    const screen = await render(<GameTypeSelectionScreen navigation={navigation} route={{} as any} />);
    const image = screen.getByTestId(`experience-image-${id}`);
    expect(image.props.source).toEqual(source);
    expect(image.props.resizeMode).toBe('contain');

    await fireEvent.press(screen.getByRole('button', { name: new RegExp(`^${title}:`) }));
    expect(trackGameTypeSelected).toHaveBeenCalledWith(id);
    expect(navigation.navigate).toHaveBeenCalledWith(route);
  });
});