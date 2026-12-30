// Shared RNE-compatible text scaling helper.

import { Dimensions } from 'react-native';

// RNE's normalizeText helper (moderateScale with factor 0.25)
const { width: windowWidth, height: windowHeight } = Dimensions.get('window');
const shortDimension = Math.min(windowWidth, windowHeight);

export const normalize = (size, factor = 0.25) =>
  size + ((shortDimension / 350) * size - size) * factor;
