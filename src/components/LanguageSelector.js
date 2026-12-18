import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Dropdown } from 'react-native-element-dropdown';
import { useLanguage } from '../config/localization';
import { theme } from '../styles/theme';

const LanguageSelector = ({ style }) => {
  const { language, changeLanguage } = useLanguage();

  const languages = [
    { label: 'English', value: 'en' },
    { label: 'العربية', value: 'ar' }
  ];

  return (
    <View style={[styles.container, style]}>
      <Dropdown
        style={styles.dropdown}
        placeholderStyle={styles.placeholderStyle}
        selectedTextStyle={styles.selectedTextStyle}
        inputSearchStyle={styles.inputSearchStyle}
        data={languages}
        search
        maxHeight={300}
        labelField="label"
        valueField="value"
        placeholder="Select Language"
        searchPlaceholder="Search..."
        placeholderTextColor={theme.colors.textLight}
        value={language}
        onChange={(item) => {
          changeLanguage(item.value);
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
  },
  dropdown: {
    height: theme.responsiveComponents.input.height,
    borderColor: theme.colors.borderLight,
    borderWidth: 1,
    borderRadius: theme.borderRadius.md,
    paddingHorizontal: theme.spacing.md,
    backgroundColor: theme.colors.backgroundGray,
    minWidth: 150,
    width: '100%',
  },
  placeholderStyle: {
    fontSize: theme.responsiveTypography.fontSize.md,
    color: theme.colors.textLight,
    fontWeight: theme.typography.fontWeight.medium,
  },
  selectedTextStyle: {
    fontSize: theme.responsiveTypography.fontSize.md,
    color: theme.colors.text,
    fontWeight: theme.typography.fontWeight.semibold,
  },
  inputSearchStyle: {
    height: 40,
    fontSize: theme.responsiveTypography.fontSize.md,
    color: theme.colors.text,
    borderRadius: theme.borderRadius.sm,
  },
});

export default LanguageSelector;
