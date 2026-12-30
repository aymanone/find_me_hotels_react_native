import React, { useState } from 'react';
import {
  I18nManager,
  Platform,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { theme, responsive } from '../styles/theme';
import { Icon } from './icon';

// Shared search field for react-native-element-dropdown's `renderInputSearch`.
// Keeps the search box at a fixed height and full modal width, while allowing
// the inner input to shrink so the clear button stays inside on narrow screens.
const DropdownSearchInput = ({
  onChangeText,
  placeholder = '',
  height = 40,
  style,
  inputStyle,
  testID,
}) => {
  const [value, setValue] = useState('');

  const handleChange = (text) => {
    setValue(text);
    if (onChangeText) onChangeText(text);
  };

  return (
    <View style={[styles.container, { height }, style]}>
      <TextInput
        testID={testID}
        value={value}
        onChangeText={handleChange}
        placeholder={placeholder}
        placeholderTextColor={theme.colors.textSecondary}
        autoCorrect={false}
        autoCapitalize="none"
        style={[styles.input, inputStyle]}
        accessibilityLabel={placeholder}
      />
      {value.length > 0 && (
        <TouchableOpacity
          onPress={() => handleChange('')}
          style={styles.clearButton}
          accessibilityRole="button"
          accessibilityLabel="Clear search"
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Icon
            name="close-circle"
            type="ionicon"
            size={18}
            color={theme.colors.textSecondary}
          />
        </TouchableOpacity>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignSelf: 'stretch',
    flexDirection: I18nManager.isRTL ? 'row-reverse' : 'row',
    alignItems: 'center',
    flexShrink: 0,
    borderWidth: 0.5,
    borderColor: '#DDDDDD',
    backgroundColor: theme.colors.backgroundWhite,
    paddingHorizontal: 8,
    marginHorizontal: 6,
    marginTop: 6,
    marginBottom: 8,
  },
  input: {
    flex: 1,
    minWidth: 0,
    paddingVertical: 0,
    paddingHorizontal: 0,
    fontSize: responsive(14, 14, 14, 15, 15),
    color: theme.colors.text,
    backgroundColor: 'transparent',
    textAlign: I18nManager.isRTL ? 'right' : 'left',
    ...(Platform.OS === 'web' && {
      outlineWidth: 0,
      outlineStyle: 'none',
    }),
  },
  clearButton: {
    width: 24,
    height: 24,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default DropdownSearchInput;
