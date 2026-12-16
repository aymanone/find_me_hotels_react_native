import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { Icon } from 'react-native-elements';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { theme, responsive, screenSize } from '../styles/theme';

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
      <Text style={[styles.headerTitle, titleStyle]}>{title}</Text>
      {!!subtitle && <Text style={styles.headerSubtitle}>{subtitle}</Text>}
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
      <Text style={styles.sectionTitle}>{title}</Text>
      {!!subtitle && <Text style={styles.sectionSubtitle}>{subtitle}</Text>}
    </View>
    {!!right && <View style={styles.headerRight}>{right}</View>}
  </View>
);

/**
 * Standard surface used by lists and detail screens.
 */
export const Card = ({ children, style, elevated = false, ...props }) => (
  <View style={[styles.card, elevated && styles.cardElevated, style]} {...props}>
    {children}
  </View>
);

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
            <Text style={[styles.buttonText, variantConfig.text, textStyle]} numberOfLines={1}>
              {title}
            </Text>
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
    {!!title && <Text style={styles.emptyTitle}>{title}</Text>}
    {!!message && <Text style={styles.emptyMessage}>{message}</Text>}
    {!!action && <View style={styles.emptyAction}>{action}</View>}
  </View>
);

/**
 * Themed loading state for screens and lists.
 */
export const LoadingState = ({ label, style }) => (
  <View style={[styles.loading, style]}>
    <ActivityIndicator size="large" color={theme.colors.primary} />
    {!!label && <Text style={styles.loadingLabel}>{label}</Text>}
  </View>
);

export const uiStyles = StyleSheet.create({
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
});

// Keep Platform imported for future web-only refinements without pulling it in twice.
export const isWeb = Platform.OS === 'web';
export const isCompact = screenSize.isXSmall || screenSize.isSmall;
