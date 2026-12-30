// Shared Icon primitive (moved out of rne.js to avoid an import cycle with ui.js).

import React from 'react';
import { View, Pressable, StyleSheet } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import FontAwesome from 'react-native-vector-icons/FontAwesome';
import FontAwesome5 from 'react-native-vector-icons/FontAwesome5';
import { theme } from '../styles/theme';
import { stripThemeProps } from './rneHelpers';

// RNE default color keys mapped to the app theme.
const { colors: themeColors } = theme;

const colors = {
  black: themeColors.text,
};

export const ICON_COMPONENTS = {
  ionicon: Ionicons,
  'font-awesome': FontAwesome,
  'font-awesome-5': FontAwesome5,
};

export const Icon = ({
  type = 'ionicon',
  name,
  size = 24,
  color = colors.black,
  solid = false,
  brand = false,
  containerStyle,
  iconStyle,
  iconProps,
  style,
  onPress,
  disabled = false,
  disabledStyle,
  ...rest
}) => {
  const IconComponent = ICON_COMPONENTS[type] || Ionicons;
  const iconSpecificStyle =
    type === 'font-awesome-5' ? { solid: !!solid, brand: !!brand } : {};

  const icon = (
    <View
      style={StyleSheet.flatten([
        {
          backgroundColor: 'transparent',
          alignItems: 'center',
          justifyContent: 'center',
        },
        disabled && styles.iconDisabled,
        disabled && disabledStyle,
        style,
      ])}
    >
      <IconComponent
        testID="iconIcon"
        style={StyleSheet.flatten([
          { backgroundColor: 'transparent' },
          iconStyle && iconStyle,
        ])}
        size={size}
        name={name}
        color={color}
        {...iconSpecificStyle}
        {...iconProps}
      />
    </View>
  );

  return (
    <View style={StyleSheet.flatten([styles.iconContainer, containerStyle])}>
      {onPress ? (
        <Pressable
          onPress={onPress}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityState={{ disabled: !!disabled }}
          hitSlop={8}
          style={({ pressed }) => [
            pressed && !disabled && { opacity: 0.3 },
          ]}
          {...stripThemeProps(rest)}
        >
          {icon}
        </Pressable>
      ) : (
        icon
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  iconContainer: {
    overflow: 'hidden',
  },
  iconDisabled: {
    backgroundColor: themeColors.borderDark,
  },
});
