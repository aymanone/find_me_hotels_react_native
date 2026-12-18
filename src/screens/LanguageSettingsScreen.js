import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Icon, Text } from 'react-native-elements';
import LanguageSelector from '../components/LanguageSelector';
import { ScreenContainer, Card } from '../components/ui';
import { theme } from '../styles/theme';
import { useTranslation } from '../config/localization';

const LanguageSettingsScreen = () => {
  const { t } = useTranslation();

  return (
    <ScreenContainer scroll maxWidth={560}>
      <View style={styles.center}>
        <Card containerStyle={styles.card}>
          <View style={styles.iconWrap}>
            <Icon name="globe-outline" type="ionicon" size={32} color={theme.colors.primary} />
          </View>
          <Text style={styles.title}>{t('LanguageSettingsScreen', 'title')}</Text>
          <Text style={styles.subtitle}>{t('LanguageSettingsScreen', 'subtitle')}</Text>
          <View style={styles.selectorContainer}>
            <LanguageSelector />
          </View>
        </Card>
      </View>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  center: {
    flex: 1,
    justifyContent: 'center',
  },
  card: {
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.xl,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
    ...theme.shadows.md,
  },
  iconWrap: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: theme.colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: theme.spacing.md,
  },
  title: {
    fontSize: theme.responsiveTypography.h3.fontSize,
    fontWeight: theme.typography.fontWeight.bold,
    color: theme.colors.text,
    marginBottom: theme.spacing.xs,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: theme.responsiveTypography.fontSize.md,
    color: theme.colors.textSecondary,
    marginBottom: theme.spacing.xl,
    textAlign: 'center',
  },
  selectorContainer: {
    width: '100%',
    maxWidth: 300,
  },
});

export default LanguageSettingsScreen;
