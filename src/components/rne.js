// Internal RNE 3.4.3-compatible primitives.
// Mirrors the structure and default styling of RNE 3.4.3
// using only React Native core + react-native-vector-icons.
// Colors come from src/styles/theme.js; explicit style props always win.

import React from 'react';
import {
  View,
  Text as RNText,
  Pressable,
  ActivityIndicator,
  StyleSheet,
  Platform,
} from 'react-native';
import { theme } from '../styles/theme';
import { Icon } from './icon';
import { Text } from './ui';
import { normalize } from './normalize';
import { stripThemeProps, renderNode } from './rneHelpers';

export { Icon } from './icon';
export { Text, Input, Card, CheckBox, Switch, SearchBar, Overlay, Badge, Divider } from './ui';

// RNE default color keys mapped to the app theme.
const { colors: themeColors } = theme;

const colors = {
  primary: themeColors.primary,
  secondary: themeColors.secondary,
  white: themeColors.surface,
  black: themeColors.text,
  grey0: themeColors.text,
  grey1: themeColors.text,
  grey2: themeColors.textSecondary,
  grey3: themeColors.textSecondary,
  grey4: themeColors.borderDark,
  grey5: themeColors.border,
  greyOutline: themeColors.borderDark,
  searchBg: themeColors.text,
  success: themeColors.success,
  error: themeColors.error,
  warning: themeColors.warning,
  disabled: themeColors.disabled,
  divider: themeColors.border,
};

const disabledDark = themeColors.disabledText;

/* -------------------------------------------------------------------------- */
/* Button                                                                     */
/* -------------------------------------------------------------------------- */

export const Button = ({
  containerStyle,
  onPress = () => {},
  buttonStyle,
  type = 'solid',
  loading = false,
  loadingStyle,
  loadingProps: passedLoadingProps = {},
  title = '',
  titleProps,
  titleStyle: passedTitleStyle,
  icon,
  iconContainerStyle,
  iconRight = false,
  disabled = false,
  disabledStyle,
  disabledTitleStyle,
  raised = false,
  ViewComponent = View,
  iconPosition = 'left',
  ...attributes
}) => {
  const handleOnPress = (evt) => {
    if (!loading) {
      onPress(evt);
    }
  };

  const titleStyle = StyleSheet.flatten([
    {
      color: type === 'solid' ? themeColors.onPrimary : colors.primary,
    },
    styles.buttonTitle,
    passedTitleStyle,
    disabled && { color: disabledDark },
    disabled && disabledTitleStyle,
  ]);

  const {
    style: loadingStyleProp,
    ...otherLoadingProps
  } = passedLoadingProps || {};
  const loadingProps = {
    color: type === 'solid' ? themeColors.onPrimary : colors.primary,
    size: 'small',
    ...otherLoadingProps,
  };

  const accessibilityState = {
    disabled: !!disabled,
    busy: !!loading,
  };

  const positionStyle = {
    top: 'column',
    bottom: 'column-reverse',
    left: 'row',
    right: 'row-reverse',
  };

  return (
    <View
      style={[
        styles.buttonContainer,
        { borderRadius: 3 },
        containerStyle,
        raised && !disabled && type !== 'clear' && styles.raised,
      ]}
    >
      <Pressable
        onPress={handleOnPress}
        accessibilityRole="button"
        accessibilityState={accessibilityState}
        disabled={disabled}
        style={({ pressed }) => [
          pressed && !disabled && { opacity: 0.3 },
        ]}
        {...stripThemeProps(attributes)}
      >
        <ViewComponent
          style={StyleSheet.flatten([
            styles.button,
            styles.buttonOrientation,
            {
              flexDirection:
                positionStyle[iconRight ? 'right' : iconPosition] || 'row',
            },
            {
              backgroundColor:
                type === 'solid' ? colors.primary : 'transparent',
              borderColor: colors.primary,
              borderWidth: type === 'outline' ? StyleSheet.hairlineWidth : 0,
            },
            buttonStyle,
            disabled &&
              type === 'solid' && { backgroundColor: colors.disabled },
            disabled &&
              type === 'outline' && { borderColor: disabledDark },
            disabled && disabledStyle,
          ])}
        >
          {loading && (
            <ActivityIndicator
              style={StyleSheet.flatten([styles.buttonLoading, loadingStyle])}
              color={loadingProps.color}
              size={loadingProps.size}
              {...otherLoadingProps}
            />
          )}
          {!loading &&
            icon &&
            renderNode(Icon, icon, {
              containerStyle: StyleSheet.flatten([
                styles.buttonIconContainer,
                iconContainerStyle,
              ]),
            })}

          {!loading &&
            !!title &&
            renderNode(RNText, title, {
              style: titleStyle,
              ...titleProps,
            })}
        </ViewComponent>
      </Pressable>
    </View>
  );
};

/* -------------------------------------------------------------------------- */
/* ButtonGroup                                                                */
/* -------------------------------------------------------------------------- */

export const ButtonGroup = ({
  Component,
  buttons,
  onPress = () => null,
  selectedIndex = null,
  selectedIndexes = [],
  selectMultiple = false,
  containerStyle,
  innerBorderStyle,
  buttonStyle,
  buttonContainerStyle,
  textStyle,
  selectedTextStyle,
  selectedButtonStyle,
  underlayColor,
  activeOpacity,
  onHideUnderlay,
  onShowUnderlay,
  setOpacityTo,
  disabled = false,
  disabledStyle,
  disabledTextStyle,
  disabledSelectedStyle,
  disabledSelectedTextStyle,
  vertical = false,
  ...attributes
}) => {
  let innerBorderWidth = 1;
  if (
    innerBorderStyle &&
    Object.prototype.hasOwnProperty.call(innerBorderStyle, 'width')
  ) {
    innerBorderWidth = innerBorderStyle.width;
  }

  const Touchable = Component || Pressable;

  return (
    <View
      {...stripThemeProps(attributes)}
      style={StyleSheet.flatten([
        styles.buttonGroupContainer,
        vertical && styles.buttonGroupVerticalContainer,
        containerStyle && containerStyle,
      ])}
    >
      {buttons &&
        buttons.map((button, i) => {
          const isSelected =
            selectedIndex === i || selectedIndexes.includes(i);
          const isDisabled =
            disabled === true ||
            (Array.isArray(disabled) && disabled.includes(i));
          return (
            <View
              key={i}
              style={StyleSheet.flatten([
                styles.buttonGroupButton,
                vertical && styles.buttonGroupVerticalComponent,
                i !== buttons.length - 1 &&
                  (vertical
                    ? {
                        borderBottomWidth: innerBorderWidth,
                        borderBottomColor:
                          (innerBorderStyle && innerBorderStyle.color) ||
                          colors.grey4,
                      }
                    : {
                        borderRightWidth: innerBorderWidth,
                        borderRightColor:
                          (innerBorderStyle && innerBorderStyle.color) ||
                          colors.grey4,
                      }),
                buttonContainerStyle,
              ])}
            >
              <Touchable
                testID="buttonGroupItem"
                accessibilityRole="button"
                accessibilityState={{
                  selected: isSelected,
                  disabled: isDisabled,
                }}
                activeOpacity={activeOpacity}
                disabled={isDisabled}
                onPress={() => {
                  if (selectMultiple) {
                    if (selectedIndexes.includes(i)) {
                      onPress(selectedIndexes.filter((index) => index !== i));
                    } else {
                      onPress([...selectedIndexes, i]);
                    }
                  } else {
                    onPress(i);
                  }
                }}
                style={({ pressed }) => [
                  styles.buttonGroupTouchable,
                  pressed && !isDisabled && { opacity: 0.3 },
                ]}
              >
                <View
                  style={StyleSheet.flatten([
                    styles.buttonGroupTextContainer,
                    buttonStyle && buttonStyle,
                    isSelected && { backgroundColor: colors.primary },
                    isSelected && selectedButtonStyle && selectedButtonStyle,
                    isDisabled && styles.buttonGroupDisabled,
                    isDisabled && disabledStyle,
                    isDisabled &&
                      isSelected && { backgroundColor: colors.disabled },
                    isDisabled &&
                      isSelected &&
                      disabledSelectedStyle,
                  ])}
                >
                  {button && button.element ? (
                    React.createElement(button.element)
                  ) : (
                    <Text
                      testID="buttonGroupItemText"
                      style={StyleSheet.flatten([
                        {
                          fontSize: normalize(13),
                          color: colors.grey2,
                          ...Platform.select({
                            android: {},
                            default: { fontWeight: '500' },
                          }),
                        },
                        textStyle && textStyle,
                        isSelected && { color: themeColors.onPrimary },
                        isSelected && selectedTextStyle,
                        isDisabled && { color: disabledDark },
                        isDisabled && disabledTextStyle,
                        isDisabled &&
                          isSelected &&
                          disabledSelectedTextStyle,
                      ])}
                    >
                      {button}
                    </Text>
                  )}
                </View>
              </Touchable>
            </View>
          );
        })}
    </View>
  );
};

/* -------------------------------------------------------------------------- */
/* Styles                                                                     */
/* -------------------------------------------------------------------------- */

const styles = StyleSheet.create({
  buttonContainer: {
    overflow: 'hidden',
    borderRadius: 3,
  },
  button: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 3,
    padding: 8,
  },
  buttonOrientation: {
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 3,
    padding: 8,
  },
  buttonTitle: {
    fontSize: 16,
    textAlign: 'center',
    paddingVertical: 1,
    ...Platform.select({
      android: { fontFamily: 'sans-serif-medium' },
      default: { fontSize: 18 },
    }),
  },
  buttonIconContainer: {
    marginHorizontal: 5,
  },
  buttonLoading: {
    marginVertical: 2,
  },
  raised: {
    backgroundColor: themeColors.surface,
    overflow: 'visible',
    ...Platform.select({
      android: { elevation: 4 },
      default: {
        shadowColor: 'rgba(0,0,0, .4)',
        shadowOffset: { height: 1, width: 1 },
        shadowOpacity: 1,
        shadowRadius: 1,
      },
    }),
  },
  buttonGroupContainer: {
    marginHorizontal: 10,
    marginVertical: 5,
    borderColor: themeColors.border,
    borderWidth: 1,
    flexDirection: 'row',
    borderRadius: 3,
    overflow: 'hidden',
    backgroundColor: themeColors.surface,
    height: 40,
  },
  buttonGroupVerticalContainer: {
    flexDirection: 'column',
    height: null,
  },
  buttonGroupButton: {
    flex: 1,
  },
  buttonGroupVerticalComponent: {
    height: 40,
  },
  buttonGroupTouchable: {
    flex: 1,
  },
  buttonGroupTextContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  buttonGroupDisabled: {
    backgroundColor: 'transparent',
  },
});
