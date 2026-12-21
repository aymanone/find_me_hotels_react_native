// Internal RNE 3.4.3-compatible primitives.
// Mirrors the structure and default styling of RNE 3.4.3
// using only React Native core + react-native-vector-icons.
// Colors come from src/styles/theme.js; explicit style props always win.

import React, { forwardRef, useImperativeHandle, useRef } from 'react';
import {
  View,
  Text as RNText,
  TextInput,
  Pressable,
  Modal,
  Switch as NativeSwitch,
  ActivityIndicator,
  StyleSheet,
  Platform,
  Dimensions,
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import FontAwesome from 'react-native-vector-icons/FontAwesome';
import FontAwesome5 from 'react-native-vector-icons/FontAwesome5';
import { theme } from '../styles/theme';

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

// RNE's normalizeText helper (moderateScale with factor 0.25)
const { width: windowWidth, height: windowHeight } = Dimensions.get('window');
const shortDimension = Math.min(windowWidth, windowHeight);
const normalize = (size, factor = 0.25) =>
  size + ((shortDimension / 350) * size - size) * factor;

// RNE's patchWebProps: strip theme props that should not reach native/DOM nodes
const stripThemeProps = (props = {}) => {
  const { updateTheme, replaceTheme, onClear, ...rest } = props;
  return rest;
};

// RNE's renderNode helper
const renderNode = (Component, content, defaultProps = {}) => {
  if (content == null || content === false) {
    return null;
  }
  if (React.isValidElement(content)) {
    return content;
  }
  if (typeof content === 'function') {
    return content();
  }
  if (content === true) {
    return <Component {...defaultProps} />;
  }
  if (typeof content === 'string') {
    if (content.length === 0) {
      return null;
    }
    return <Component {...defaultProps}>{content}</Component>;
  }
  if (typeof content === 'number') {
    return <Component {...defaultProps}>{content}</Component>;
  }
  return <Component {...defaultProps} {...content} />;
};

const androidFonts = {
  regular: { fontFamily: 'sans-serif', fontWeight: 'normal' },
  bold: { fontFamily: 'sans-serif', fontWeight: 'bold' },
  black: { fontFamily: 'sans-serif', fontWeight: 'bold' },
  medium: { fontFamily: 'sans-serif-medium', fontWeight: 'normal' },
};

/* -------------------------------------------------------------------------- */
/* Icon                                                                       */
/* -------------------------------------------------------------------------- */

const ICON_COMPONENTS = {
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

/* -------------------------------------------------------------------------- */
/* Text                                                                       */
/* -------------------------------------------------------------------------- */

export const Text = ({
  style,
  children = '',
  h1,
  h2,
  h3,
  h4,
  h1Style,
  h2Style,
  h3Style,
  h4Style,
  ...rest
}) => (
  <RNText
    style={StyleSheet.flatten([
      {
        ...Platform.select({
          android: { ...androidFonts.regular },
        }),
        color: colors.black,
      },
      style,
      (h1 || h2 || h3 || h4) && styles.bold,
      h1 && StyleSheet.flatten([{ fontSize: normalize(40) }, h1Style]),
      h2 && StyleSheet.flatten([{ fontSize: normalize(34) }, h2Style]),
      h3 && StyleSheet.flatten([{ fontSize: normalize(28) }, h3Style]),
      h4 && StyleSheet.flatten([{ fontSize: normalize(22) }, h4Style]),
    ])}
    {...stripThemeProps(rest)}
  >
    {children}
  </RNText>
);

/* -------------------------------------------------------------------------- */
/* Divider                                                                    */
/* -------------------------------------------------------------------------- */

export const Divider = ({
  color,
  inset = false,
  insetType = 'left',
  orientation = 'horizontal',
  style,
  subHeader,
  subHeaderStyle,
  width,
  ...rest
}) => (
  <>
    <View
      style={StyleSheet.flatten([
        styles.divider,
        style,
        inset &&
          (insetType === 'left'
            ? styles.leftInset
            : insetType === 'right'
              ? styles.rightInset
              : { ...styles.leftInset, ...styles.rightInset }),
        orientation === 'vertical' && styles.vertical,
        width &&
          (orientation === 'horizontal'
            ? { borderBottomWidth: width }
            : { borderRightWidth: width }),
        color &&
          (orientation === 'horizontal'
            ? { borderBottomColor: color }
            : { borderRightColor: color }),
      ])}
      {...stripThemeProps(rest)}
    />
    {subHeader && orientation === 'horizontal' ? (
      <RNText
        style={StyleSheet.flatten([
          styles.dividerSubHeader,
          subHeaderStyle,
          inset && styles.leftInset,
        ])}
      >
        {subHeader}
      </RNText>
    ) : null}
  </>
);

/* -------------------------------------------------------------------------- */
/* Card (+ Card.Title, Card.Divider)                                          */
/* -------------------------------------------------------------------------- */

const CardTitle = ({ style, ...props }) => (
  <Text
    testID="cardTitle"
    style={StyleSheet.flatten([
      {
        ...{
          fontSize: normalize(14),
          color: colors.grey1,
        },
        ...Platform.select({
          android: { ...androidFonts.black },
          default: { fontWeight: 'bold' },
        }),
        textAlign: 'center',
        marginBottom: 15,
      },
      style,
    ])}
    {...props}
  />
);

const CardDivider = ({ style, ...props }) => (
  <Divider style={StyleSheet.flatten([styles.cardDivider, style])} {...props} />
);

const CardBase = ({
  children,
  containerStyle,
  wrapperStyle,
  ...attributes
}) => (
  <View
    {...stripThemeProps(attributes)}
    style={StyleSheet.flatten([
      {
        backgroundColor: colors.white,
        borderWidth: 1,
        padding: 15,
        margin: 15,
        marginBottom: 0,
        borderColor: colors.grey5,
      },
      Platform.select({
        android: { elevation: 1 },
        default: {
          shadowColor: 'rgba(0,0,0, .2)',
          shadowOffset: { height: 0, width: 0 },
          shadowOpacity: 1,
          shadowRadius: 1,
        },
      }),
      containerStyle && containerStyle,
    ])}
  >
    <View style={StyleSheet.flatten([styles.cardWrapper, wrapperStyle])}>
      {children}
    </View>
  </View>
);

export const Card = Object.assign(CardBase, {
  Title: CardTitle,
  Divider: CardDivider,
});

/* -------------------------------------------------------------------------- */
/* Badge                                                                      */
/* -------------------------------------------------------------------------- */

export const Badge = ({
  containerStyle,
  textStyle,
  textProps,
  badgeStyle,
  onPress,
  Component,
  value,
  status = 'primary',
  ...attributes
}) => {
  const element = renderNode(RNText, value, {
    style: StyleSheet.flatten([styles.badgeText, textStyle && textStyle]),
    ...textProps,
  });
  const ContainerComponent = Component || (onPress ? Pressable : View);
  return (
    <View style={StyleSheet.flatten([containerStyle && containerStyle])}>
      <ContainerComponent
        {...stripThemeProps(attributes)}
        onPress={onPress}
        accessibilityRole={onPress ? 'button' : undefined}
        style={StyleSheet.flatten([
          {
            alignSelf: 'center',
            minWidth: 18,
            height: 18,
            borderRadius: 9,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: colors[status] || status,
            borderWidth: StyleSheet.hairlineWidth,
            borderColor: themeColors.onPrimary,
          },
          !element && styles.badgeMini,
          badgeStyle && badgeStyle,
        ])}
      >
        {element}
      </ContainerComponent>
    </View>
  );
};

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
/* Input                                                                      */
/* -------------------------------------------------------------------------- */

export const Input = forwardRef((props, ref) => {
  const {
    containerStyle,
    disabled,
    disabledInputStyle,
    inputContainerStyle,
    leftIcon,
    leftIconContainerStyle,
    rightIcon,
    rightIconContainerStyle,
    InputComponent = TextInput,
    inputStyle,
    errorProps,
    errorStyle,
    errorMessage,
    label,
    labelStyle,
    labelProps,
    renderErrorMessage = true,
    style,
    ...attributes
  } = props;

  const inputRef = useRef(null);

  useImperativeHandle(ref, () => ({
    focus: () => inputRef.current && inputRef.current.focus(),
    blur: () => inputRef.current && inputRef.current.blur(),
    clear: () => inputRef.current && inputRef.current.clear(),
    isFocused: () =>
      inputRef.current &&
      typeof inputRef.current.isFocused === 'function' &&
      inputRef.current.isFocused(),
    setNativeProps: (nativeProps) => {
      if (inputRef.current && inputRef.current.setNativeProps) {
        inputRef.current.setNativeProps(nativeProps);
      }
    },
  }));

  const hideErrorMessage = !renderErrorMessage && !errorMessage;

  const baseLabelStyle = {
    fontSize: 16,
    color: colors.grey3,
    ...Platform.select({
      android: { ...androidFonts.bold },
      default: { fontWeight: 'bold' },
    }),
  };

  const labelNode = renderNode(RNText, label, {
    ...labelProps,
    style: StyleSheet.flatten([baseLabelStyle, labelStyle]),
  });

  return (
    <View style={StyleSheet.flatten([styles.inputContainer, containerStyle])}>
      {labelNode}

      <View
        style={StyleSheet.flatten([
          {
            flexDirection: 'row',
            borderBottomWidth: 1,
            alignItems: 'center',
            borderColor: colors.grey3,
          },
          inputContainerStyle,
        ])}
      >
        {leftIcon && (
          <View
            style={StyleSheet.flatten([
              styles.inputIconContainer,
              leftIconContainerStyle,
            ])}
          >
            {renderNode(Icon, leftIcon)}
          </View>
        )}

        <InputComponent
          testID="RNE__Input__text-input"
          underlineColorAndroid="transparent"
          editable={!disabled}
          ref={inputRef}
          style={StyleSheet.flatten([
            {
              color: colors.black,
              fontSize: 18,
              flex: 1,
              minHeight: 40,
            },
            inputStyle,
            disabled && styles.inputDisabled,
            disabled && disabledInputStyle,
            style,
          ])}
          placeholderTextColor={colors.grey3}
          {...stripThemeProps(attributes)}
        />

        {rightIcon && (
          <View
            style={StyleSheet.flatten([
              styles.inputIconContainer,
              rightIconContainerStyle,
            ])}
          >
            {renderNode(Icon, rightIcon)}
          </View>
        )}
      </View>

      <RNText
        {...errorProps}
        style={StyleSheet.flatten([
          {
            margin: 5,
            fontSize: 12,
            color: colors.error,
          },
          errorStyle && errorStyle,
          hideErrorMessage && {
            height: 0,
            margin: 0,
            padding: 0,
          },
        ])}
      >
        {errorMessage}
      </RNText>
    </View>
  );
});

/* -------------------------------------------------------------------------- */
/* Overlay                                                                    */
/* -------------------------------------------------------------------------- */

export const Overlay = ({
  children,
  backdropStyle,
  overlayStyle,
  onBackdropPress = () => null,
  fullScreen = false,
  isVisible,
  ...rest
}) => (
  <Modal
    visible={isVisible}
    onRequestClose={onBackdropPress}
    transparent
    animationType="fade"
    {...stripThemeProps(rest)}
  >
    <View style={styles.overlayRoot}>
      <Pressable
        onPress={onBackdropPress}
        testID="RNE__Overlay__backdrop"
        accessibilityLabel="Close modal"
        style={StyleSheet.flatten([styles.overlayBackdrop, backdropStyle])}
      />
      <View style={styles.overlayContainer} pointerEvents="box-none">
        <View
          style={StyleSheet.flatten([
            styles.overlayContent,
            fullScreen && styles.overlayFullscreen,
            overlayStyle,
          ])}
        >
          {children}
        </View>
      </View>
    </View>
  </Modal>
);

/* -------------------------------------------------------------------------- */
/* Switch                                                                     */
/* -------------------------------------------------------------------------- */

export const Switch = ({
  value = false,
  disabled = false,
  onValueChange,
  color = 'primary',
  style,
  ...rest
}) => {
  const switchedOnColor = color === 'primary' ? colors.primary : color;
  const onTintColor =
    Platform.OS === 'ios' || !disabled ? switchedOnColor : colors.disabled;
  const thumbTintColor =
    Platform.OS === 'ios'
      ? undefined
      : disabled || !value
        ? colors.disabled
        : switchedOnColor;

  const switchProps =
    Platform.OS === 'web'
      ? {
          activeTrackColor: onTintColor,
          thumbColor: thumbTintColor,
          activeThumbColor: switchedOnColor,
        }
      : {
          thumbColor: thumbTintColor,
          trackColor: {
            true: onTintColor,
            false: '',
          },
        };

  return (
    <NativeSwitch
      value={value}
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      onValueChange={disabled ? undefined : onValueChange}
      style={style}
      {...switchProps}
      {...stripThemeProps(rest)}
    />
  );
};

/* -------------------------------------------------------------------------- */
/* SearchBar                                                                  */
/* -------------------------------------------------------------------------- */

const defaultSearchIcon = {
  type: 'ionicon',
  size: 18,
  name: 'search',
  color: colors.grey3,
};

const defaultClearIcon = {
  type: 'ionicon',
  size: 18,
  name: 'close-circle',
  color: colors.grey3,
};

export const SearchBar = forwardRef((props, ref) => {
  const {
    lightTheme = false,
    round = false,
    clearIcon = defaultClearIcon,
    containerStyle,
    searchIcon = defaultSearchIcon,
    leftIconContainerStyle,
    rightIconContainerStyle,
    inputContainerStyle,
    inputStyle,
    showLoading = false,
    loadingProps = {},
    placeholderTextColor = colors.grey3,
    value = '',
    onClear = () => null,
    onFocus = () => null,
    onBlur = () => null,
    onChangeText = () => null,
    ...attributes
  } = props;

  const inputRef = useRef(null);
  const isEmpty = !value;

  useImperativeHandle(ref, () => ({
    focus: () => inputRef.current && inputRef.current.focus(),
    blur: () => inputRef.current && inputRef.current.blur(),
    clear: () => {
      if (inputRef.current && inputRef.current.clear) {
        inputRef.current.clear();
      }
      onChangeText('');
      onClear();
    },
  }));

  const { style: loadingStyle, ...otherLoadingProps } = loadingProps || {};

  const clear = () => {
    if (inputRef.current && inputRef.current.clear) {
      inputRef.current.clear();
    }
    onChangeText('');
    onClear();
  };

  return (
    <View
      style={StyleSheet.flatten([
        {
          borderTopWidth: 1,
          borderBottomWidth: 1,
          borderBottomColor: themeColors.text,
          borderTopColor: themeColors.text,
          padding: 8,
          backgroundColor: colors.grey0,
        },
        lightTheme && {
          borderTopColor: themeColors.border,
          borderBottomColor: themeColors.border,
          backgroundColor: colors.grey5,
        },
        containerStyle,
      ])}
    >
      <Input
        testID="searchInput"
        renderErrorMessage={false}
        ref={inputRef}
        {...stripThemeProps(attributes)}
        value={value}
        onFocus={onFocus}
        onBlur={onBlur}
        onChangeText={onChangeText}
        placeholderTextColor={placeholderTextColor}
        inputStyle={StyleSheet.flatten([
          {
            color: colors.grey3,
            marginLeft: 10,
          },
          inputStyle,
        ])}
        inputContainerStyle={StyleSheet.flatten([
          {
            borderBottomWidth: 0,
            borderRadius: 3,
            overflow: 'hidden',
            minHeight: 30,
            backgroundColor: colors.searchBg,
          },
          lightTheme && { backgroundColor: colors.grey4 },
          round && styles.searchBarRound,
          inputContainerStyle,
        ])}
        containerStyle={styles.searchBarInputContainer}
        leftIcon={renderNode(Icon, searchIcon, defaultSearchIcon)}
        leftIconContainerStyle={StyleSheet.flatten([
          styles.searchBarLeftIconContainer,
          leftIconContainerStyle,
        ])}
        rightIcon={
          <View style={{ flexDirection: 'row' }}>
            {showLoading && (
              <ActivityIndicator
                key="loading"
                style={StyleSheet.flatten([
                  { marginRight: 5 },
                  loadingStyle,
                ])}
                {...otherLoadingProps}
              />
            )}
            {!isEmpty &&
              renderNode(Icon, clearIcon, {
                ...defaultClearIcon,
                key: 'cancel',
                onPress: clear,
              })}
          </View>
        }
        rightIconContainerStyle={StyleSheet.flatten([
          styles.searchBarRightIconContainer,
          rightIconContainerStyle,
        ])}
      />
    </View>
  );
});

/* -------------------------------------------------------------------------- */
/* CheckBox                                                                   */
/* -------------------------------------------------------------------------- */

const CheckBoxIcon = ({
  checked,
  onIconPress,
  onLongIconPress,
  size = 24,
  checkedIcon = 'check-square-o',
  uncheckedIcon = 'square-o',
  iconType,
  checkedColor = colors.primary,
  uncheckedColor = themeColors.disabledText,
}) => {
  if (checked && React.isValidElement(checkedIcon)) {
    return checkedIcon;
  }
  if (!checked && React.isValidElement(uncheckedIcon)) {
    return uncheckedIcon;
  }
  return (
    <Icon
      type={iconType || 'font-awesome'}
      color={checked ? checkedColor : uncheckedColor}
      name={checked ? checkedIcon : uncheckedIcon}
      size={size || 24}
      style={{ minWidth: size || 24 }}
      onPress={onIconPress}
      onLongPress={onLongIconPress}
    />
  );
};

export const CheckBox = ({
  Component,
  checked = false,
  iconRight = false,
  title,
  titleProps = {},
  center = false,
  right = false,
  containerStyle,
  textStyle,
  wrapperStyle,
  onPress,
  onLongPress,
  checkedTitle,
  fontFamily,
  checkedColor = colors.primary,
  checkedIcon,
  uncheckedIcon,
  size,
  iconType,
  uncheckedColor,
  onIconPress,
  onLongIconPress,
  ...attributes
}) => {
  const ContainerComponent = Component || Pressable;
  const accessibilityState = {
    checked: !!checked,
  };

  const isElementTitle = React.isValidElement(title);

  return (
    <ContainerComponent
      accessibilityRole="checkbox"
      accessibilityState={accessibilityState}
      testID="checkbox"
      {...stripThemeProps(attributes)}
      onLongPress={onLongPress}
      onPress={onPress}
      style={StyleSheet.flatten([
        styles.checkboxContainer,
        title && styles.checkboxContainerHasTitle,
        containerStyle,
      ])}
    >
      <View
        style={StyleSheet.flatten([
          styles.checkboxWrapper,
          right && { justifyContent: 'flex-end' },
          center && { justifyContent: 'center' },
          wrapperStyle && wrapperStyle,
        ])}
      >
        {!iconRight && (
          <CheckBoxIcon
            checked={checked}
            checkedIcon={checkedIcon}
            uncheckedIcon={uncheckedIcon}
            size={size}
            iconType={iconType}
            checkedColor={checkedColor}
            uncheckedColor={uncheckedColor}
            onIconPress={onIconPress}
            onLongIconPress={onLongIconPress}
          />
        )}

        {isElementTitle
          ? title
          : title !== '' &&
            title && (
              <Text
                testID="checkboxTitle"
                style={StyleSheet.flatten([
                  {
                    marginLeft: 10,
                    marginRight: 10,
                    color: colors.grey1,
                    ...Platform.select({
                      android: { ...androidFonts.bold },
                      default: { fontWeight: 'bold' },
                    }),
                  },
                  textStyle && textStyle,
                  fontFamily && { fontFamily },
                ])}
                {...titleProps}
              >
                {checked ? checkedTitle || title : title}
              </Text>
            )}

        {iconRight && (
          <CheckBoxIcon
            checked={checked}
            checkedIcon={checkedIcon}
            uncheckedIcon={uncheckedIcon}
            size={size}
            iconType={iconType}
            checkedColor={checkedColor}
            uncheckedColor={uncheckedColor}
            onIconPress={onIconPress}
            onLongIconPress={onLongIconPress}
          />
        )}
      </View>
    </ContainerComponent>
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
  iconContainer: {
    overflow: 'hidden',
  },
  iconDisabled: {
    backgroundColor: themeColors.borderDark,
  },
  bold: {
    ...Platform.select({
      android: { ...androidFonts.bold },
    }),
  },
  divider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.divider,
  },
  leftInset: {
    marginLeft: 72,
  },
  rightInset: {
    marginRight: 72,
  },
  vertical: {
    borderRightWidth: StyleSheet.hairlineWidth,
    borderRightColor: colors.divider,
    height: 'auto',
    alignSelf: 'stretch',
  },
  dividerSubHeader: {
    includeFontPadding: false,
  },
  cardWrapper: {
    backgroundColor: 'transparent',
  },
  cardDivider: {
    marginBottom: 15,
  },
  badgeText: {
    fontSize: 12,
    color: themeColors.onPrimary,
    paddingHorizontal: 4,
  },
  badgeMini: {
    paddingHorizontal: 0,
    paddingVertical: 0,
    minWidth: 8,
    height: 8,
    borderRadius: 4,
  },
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
  inputContainer: {
    width: '100%',
    paddingHorizontal: 10,
  },
  inputDisabled: {
    opacity: 0.5,
  },
  inputIconContainer: {
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    paddingRight: 4,
    marginVertical: 4,
  },
  overlayRoot: {
    flex: 1,
  },
  overlayBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: themeColors.overlay,
  },
  overlayContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  overlayContent: {
    backgroundColor: themeColors.surface,
    borderRadius: 3,
    padding: 10,
    ...Platform.select({
      android: { elevation: 2 },
      default: {
        shadowColor: 'rgba(0, 0, 0, .3)',
        shadowOffset: { width: 0, height: 1 },
        shadowRadius: 4,
      },
    }),
  },
  overlayFullscreen: {
    width: '100%',
    height: '100%',
  },
  searchBarInputContainer: {
    paddingHorizontal: 0,
  },
  searchBarRound: {
    borderRadius: 15,
  },
  searchBarLeftIconContainer: {
    marginLeft: 8,
  },
  searchBarRightIconContainer: {
    marginRight: 8,
  },
  checkboxWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  checkboxContainer: {
    margin: 5,
    marginLeft: 10,
    marginRight: 10,
    padding: 10,
    minHeight: 44,
    justifyContent: 'center',
  },
  checkboxContainerHasTitle: {
    borderWidth: 1,
    borderRadius: 3,
    backgroundColor: themeColors.surfaceAlt,
    borderColor: themeColors.borderLight,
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
