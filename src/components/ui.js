import React, { forwardRef, useImperativeHandle, useRef } from 'react';
import {
  View,
  Text as RNText,
  TextInput,
  StyleSheet,
  ScrollView,
  Pressable,
  Modal,
  Switch as NativeSwitch,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { theme, responsive, screenSize } from '../styles/theme';
import { Icon } from './icon';
import { normalize } from './normalize';
import { stripThemeProps, renderNode, androidFonts } from './rneHelpers';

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

/**
 * Screen shell: applies safe-area insets, background and a readable max width
 * on tablets/web so forms and lists don't stretch edge-to-edge.
 */
export const ScreenContainer = ({
  children,
  style,
  contentStyle,
  scroll = false,
  padded = true,
  maxWidth = 760,
  edges = ['top', 'bottom'],
  ...scrollProps
}) => {
  const insets = useSafeAreaInsets();
  const outerPadding = {
    paddingTop: edges.includes('top') ? insets.top : 0,
    paddingBottom: edges.includes('bottom') ? insets.bottom : 0,
  };

  const inner = (
    <View
      style={[
        styles.inner,
        padded && styles.padded,
        maxWidth ? { maxWidth, width: '100%', alignSelf: 'center' } : null,
        contentStyle,
      ]}
    >
      {children}
    </View>
  );

  if (scroll) {
    return (
      <View style={[styles.screen, outerPadding, style]}>
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          {...scrollProps}
        >
          {inner}
        </ScrollView>
      </View>
    );
  }

  return <View style={[styles.screen, outerPadding, style]}>{inner}</View>;
};

/**
 * Consistent page/section heading with optional subtitle and right-side action.
 */
export const ScreenHeader = ({ title, subtitle, right, style, titleStyle }) => (
  <View style={[styles.header, style]}>
    <View style={styles.headerText}>
      <RNText style={[styles.headerTitle, titleStyle]}>{title}</RNText>
      {!!subtitle && <RNText style={styles.headerSubtitle}>{subtitle}</RNText>}
    </View>
    {!!right && <View style={styles.headerRight}>{right}</View>}
  </View>
);

/**
 * Section heading used inside cards and detail screens.
 */
export const SectionHeader = ({ title, subtitle, right, style }) => (
  <View style={[styles.sectionHeader, style]}>
    <View style={styles.headerText}>
      <RNText style={styles.sectionTitle}>{title}</RNText>
      {!!subtitle && <RNText style={styles.sectionSubtitle}>{subtitle}</RNText>}
    </View>
    {!!right && <View style={styles.headerRight}>{right}</View>}
  </View>
);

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

/**
 * Standard theme-aligned surface. Accepts both `style` and `containerStyle`
 * (applied to the outer surface; `containerStyle` wins) plus `wrapperStyle`.
 */
const CardBase = ({
  children,
  style,
  containerStyle,
  wrapperStyle,
  elevated = false,
  ...props
}) => (
  <View
    {...stripThemeProps(props)}
    style={StyleSheet.flatten([
      styles.card,
      elevated && styles.cardElevated,
      style,
      containerStyle,
    ])}
  >
    {wrapperStyle ? (
      <View style={StyleSheet.flatten([styles.cardWrapper, wrapperStyle])}>
        {children}
      </View>
    ) : (
      children
    )}
  </View>
);

export const Card = Object.assign(CardBase, {
  Title: CardTitle,
  Divider: CardDivider,
});

const buttonVariants = {
  primary: {
    container: { backgroundColor: theme.colors.primary },
    text: { color: theme.colors.onPrimary },
    pressed: { backgroundColor: theme.colors.primaryDark },
  },
  secondary: {
    container: { backgroundColor: theme.colors.secondary },
    text: { color: theme.colors.onPrimary },
    pressed: { backgroundColor: theme.colors.secondaryDark },
  },
  outline: {
    container: {
      backgroundColor: 'transparent',
      borderWidth: 1,
      borderColor: theme.colors.primary,
    },
    text: { color: theme.colors.primary },
    pressed: { backgroundColor: theme.colors.primaryLight },
  },
  danger: {
    container: { backgroundColor: theme.colors.error },
    text: { color: theme.colors.onPrimary },
    pressed: { backgroundColor: theme.colors.dangerDark },
  },
  ghost: {
    container: { backgroundColor: 'transparent' },
    text: { color: theme.colors.primary },
    pressed: { backgroundColor: theme.colors.primaryLight },
  },
};


/**
 * Small status/category badge. Tones map to the app's semantic colors.
 */
const pillTones = {
  neutral: { backgroundColor: theme.colors.backgroundGray, color: theme.colors.textSecondary },
  primary: { backgroundColor: theme.colors.primaryLight, color: theme.colors.primaryDark },
  success: { backgroundColor: theme.colors.successLight, color: theme.colors.secondaryDark },
  warning: { backgroundColor: theme.colors.warningLight, color: theme.colors.warning },
  danger: { backgroundColor: theme.colors.errorLight, color: theme.colors.error },
};

export const Pill = ({ label, tone = 'neutral', style, textStyle }) => {
  const palette = pillTones[tone] || pillTones.neutral;
  return (
    <View style={[styles.pill, { backgroundColor: palette.backgroundColor }, style]}>
      <RNText style={[styles.pillText, { color: palette.color }, textStyle]}>{label}</RNText>
    </View>
  );
};

/**
 * Compact identity header used at the top of profile screens.
 */
export const ProfileHero = ({ icon = 'person-outline', title, subtitle, badge, style }) => (
  <View style={[styles.profileHero, style]}>
    <View style={styles.profileAvatar}>
      <Icon name={icon} type="ionicon" size={responsive(28, 32, 32, 34, 34)} color={theme.colors.primary} />
    </View>
    {!!title && <RNText style={styles.profileHeroTitle}>{title}</RNText>}
    {!!subtitle && <RNText style={styles.profileHeroSubtitle}>{subtitle}</RNText>}
    {!!badge && <View style={styles.profileHeroBadge}>{badge}</View>}
  </View>
);

/**
 * Bordered form/detail section similar to the TravelRequestForm groups.
 * Used to group related fields without stacking extra cards.
 */
export const SectionGroup = ({ title, icon, children, style, contentStyle }) => (
  <View style={[styles.group, style]}>
    {!!title && (
      <View style={styles.groupHeader}>
        {!!icon && icon}
        <RNText style={styles.groupTitle}>{title}</RNText>
      </View>
    )}
    <View style={[styles.groupBody, contentStyle]}>{children}</View>
  </View>
);

/**
 * Themed pressable button with a consistent 48px touch target.
 */
export const AppButton = ({
  title,
  onPress,
  variant = 'primary',
  icon,
  loading = false,
  disabled = false,
  fullWidth = false,
  style,
  textStyle,
  accessibilityLabel,
}) => {
  const variantConfig = buttonVariants[variant] || buttonVariants.primary;
  const isDisabled = disabled || loading;

  return (
    <Pressable
      onPress={isDisabled ? undefined : onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || title}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      style={({ pressed }) => [
        styles.button,
        variantConfig.container,
        fullWidth && styles.buttonFullWidth,
        pressed && !isDisabled && variantConfig.pressed,
        isDisabled && styles.buttonDisabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={variantConfig.text.color} />
      ) : (
        <>
          {!!icon && (
            typeof icon === 'string' ? (
              <Icon
                name={icon}
                type="ionicon"
                size={responsive(18, 20, 20, 20, 20)}
                color={variantConfig.text.color}
                containerStyle={styles.buttonIcon}
              />
            ) : icon
          )}
          {!!title && (
            <RNText style={[styles.buttonText, variantConfig.text, textStyle]} numberOfLines={1}>
              {title}
            </RNText>
          )}
        </>
      )}
    </Pressable>
  );
};

/**
 * Friendly empty state with a vector icon (no new image assets required).
 */
export const EmptyState = ({ icon = 'inbox-outline', iconColor = theme.colors.primary, title, message, action, style }) => (
  <View style={[styles.empty, style]}>
    <View style={styles.emptyIconWrap}>
      <Icon name={icon} type="ionicon" size={responsive(32, 40, 40, 44, 44)} color={iconColor} />
    </View>
    {!!title && <RNText style={styles.emptyTitle}>{title}</RNText>}
    {!!message && <RNText style={styles.emptyMessage}>{message}</RNText>}
    {!!action && <View style={styles.emptyAction}>{action}</View>}
  </View>
);

/**
 * Themed loading state for screens and lists.
 */
export const LoadingState = ({ label, style }) => (
  <View style={[styles.loading, style]}>
    <ActivityIndicator size="large" color={theme.colors.primary} />
    {!!label && <RNText style={styles.loadingLabel}>{label}</RNText>}
  </View>
);

/* -------------------------------------------------------------------------- */
/* RNE-compatible primitives (moved from rne.js)                              */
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

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  flex: {
    flex: 1,
  },
  inner: {
    flex: 1,
  },
  padded: {
    paddingHorizontal: responsive(16, 20, 20, 24, 24),
    paddingVertical: responsive(12, 16, 16, 20, 20),
  },
  scrollContent: {
    flexGrow: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: responsive(16, 20, 20, 20, 20),
    gap: theme.spacing.md,
  },
  headerText: {
    flex: 1,
  },
  headerRight: {
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  headerTitle: {
    ...theme.typography.h3,
    color: theme.colors.text,
  },
  headerSubtitle: {
    ...theme.typography.bodySmall,
    marginTop: theme.spacing.xs,
    color: theme.colors.textSecondary,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: theme.spacing.sm,
    gap: theme.spacing.sm,
  },
  sectionTitle: {
    ...theme.typography.h4,
    color: theme.colors.text,
  },
  sectionSubtitle: {
    ...theme.typography.caption,
    marginTop: theme.spacing.xs,
    color: theme.colors.textSecondary,
  },
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.lg,
    padding: responsive(14, 16, 16, 18, 18),
    marginBottom: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
    ...theme.shadows.md,
  },
  cardElevated: {
    ...theme.shadows.lg,
  },
  pill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: responsive(3, 4, 4, 4, 4),
    paddingHorizontal: responsive(8, 10, 10, 10, 10),
    borderRadius: 999,
  },
  pillText: {
    fontSize: theme.typography.fontSize.xs,
    fontWeight: theme.typography.fontWeight.semibold,
    textAlign: 'center',
  },
  profileHero: {
    alignItems: 'center',
    paddingVertical: responsive(16, 18, 18, 20, 20),
    paddingHorizontal: theme.spacing.lg,
    marginBottom: theme.spacing.lg,
    borderRadius: theme.borderRadius.xl,
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
    backgroundColor: theme.colors.primaryLight,
  },
  profileAvatar: {
    width: responsive(56, 64, 64, 68, 68),
    height: responsive(56, 64, 64, 68, 68),
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.backgroundWhite,
    marginBottom: theme.spacing.sm,
  },
  profileHeroTitle: {
    fontSize: theme.responsiveTypography.fontSize.xl,
    fontWeight: theme.typography.fontWeight.bold,
    color: theme.colors.text,
    textAlign: 'center',
  },
  profileHeroSubtitle: {
    fontSize: theme.responsiveTypography.fontSize.sm,
    color: theme.colors.textSecondary,
    textAlign: 'center',
    marginTop: theme.spacing.xs,
  },
  profileHeroBadge: {
    marginTop: theme.spacing.sm,
  },
  group: {
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
    borderRadius: theme.borderRadius.xl,
    marginBottom: theme.spacing.md,
    backgroundColor: theme.colors.backgroundWhite,
    overflow: 'hidden',
  },
  groupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    backgroundColor: theme.colors.primaryLight,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderLight,
  },
  groupTitle: {
    flex: 1,
    fontSize: theme.responsiveTypography.fontSize.sm,
    fontWeight: theme.typography.fontWeight.bold,
    color: theme.colors.primaryDark,
  },
  groupBody: {
    padding: theme.spacing.md,
  },
  button: {
    minHeight: 48,
    borderRadius: theme.borderRadius.md,
    paddingHorizontal: responsive(16, 20, 20, 20, 20),
    paddingVertical: theme.spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.sm,
  },
  buttonFullWidth: {
    width: '100%',
  },
  buttonDisabled: {
    opacity: 0.55,
  },
  buttonText: {
    fontSize: theme.typography.fontSize.md,
    fontWeight: theme.typography.fontWeight.semibold,
    textAlign: 'center',
  },
  buttonIcon: {
    marginRight: 0,
  },
  empty: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: responsive(32, 40, 40, 48, 48),
    paddingHorizontal: theme.spacing.xl,
  },
  emptyIconWrap: {
    width: responsive(64, 72, 72, 80, 80),
    height: responsive(64, 72, 72, 80, 80),
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.primaryLight,
    marginBottom: theme.spacing.md,
  },
  emptyTitle: {
    ...theme.typography.h4,
    color: theme.colors.text,
    textAlign: 'center',
  },
  emptyMessage: {
    ...theme.typography.bodySmall,
    color: theme.colors.textSecondary,
    textAlign: 'center',
    marginTop: theme.spacing.xs,
    maxWidth: 420,
  },
  emptyAction: {
    marginTop: theme.spacing.lg,
    width: '100%',
    maxWidth: 320,
  },
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: theme.spacing.huge,
    backgroundColor: 'transparent',
  },
  loadingLabel: {
    ...theme.typography.bodySmall,
    color: theme.colors.textSecondary,
    marginTop: theme.spacing.sm,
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
});

// Keep Platform imported for future web-only refinements without pulling it in twice.
export const uiStyles = styles;
export const isWeb = Platform.OS === 'web';
export const isCompact = screenSize.isXSmall || screenSize.isSmall;
