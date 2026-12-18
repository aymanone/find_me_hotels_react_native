import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, StyleSheet, Platform } from 'react-native';
import { Dropdown } from 'react-native-element-dropdown';
import { Icon } from 'react-native-elements';
import supabase from '../config/supabase';
import { checkUserRole, getCurrentUser, signOut } from '../utils/auth';
import { validEmail } from '../utils/validation';
import { showAlert } from "../components/ShowAlert";
import { theme } from '../styles/theme';
import { useTranslation } from '../config/localization';
import { ScreenContainer, ScreenHeader, Card, AppButton, LoadingState, SectionGroup } from '../components/ui';
const CompanyCreateAgentFormScreen = ({ navigation }) => {
  const { t,language } = useTranslation();
  const [loading, setLoading] = useState(false);
  const [isCompany, setIsCompany] = useState(false);
  const [countries, setCountries] = useState([]);
  const [isPermittedToWork, setIsPermittedToWork] = useState(true);
  
  // Form state
  const [firstName, setFirstName] = useState('');
  const [secondName, setSecondName] = useState('');
  const [agentEmail, setAgentEmail] = useState('');
  const [agentCountry, setAgentCountry] = useState('');
  
  // Error states
  const [errors, setErrors] = useState({
    firstName: '',
    secondName: '',
    agentEmail: '',
    agentCountry: '',
  });

  useEffect(() => {
    checkCompanyStatus();
    fetchCountries();
  }, []);

  const checkCompanyStatus = async () => {
    try {
      const isUserCompany = await checkUserRole('company');
      setIsCompany(isUserCompany);
      
      if (!isUserCompany) {
        showAlert(t('CompanyCreateAgentFormScreen', 'accessDenied'), t('CompanyCreateAgentFormScreen', 'permissionDenied'));
        navigation.goBack();
        return;
      }
      const  user = await getCurrentUser();
    if (user?.app_metadata?.permitted_to_work === false) {
      setIsPermittedToWork(false);
    }
    } catch (error) {
      console.error('Error checking company status:', error);
      showAlert(t('Alerts', 'error'), t('CompanyCreateAgentFormScreen', 'failedVerifyPermissions'));
      navigation.goBack();
    }
  };

  const fetchCountries = async () => {
    try {
      setLoading(true);
      
      const { data, error } = await supabase
        .from('countries')
        .select('id, country_name')
        .order('country_name', { ascending: true });
      
      if (error) throw error;
      
      setCountries(data || []);
      
    } catch (error) {
      console.error('Error fetching countries:', error);
      showAlert(t('Alerts', 'error'), t('CompanyCreateAgentFormScreen', 'loadCountriesError'));
    } finally {
      setLoading(false);
    }
  };

  const validateForm = () => {
    let isValid = true;
    const newErrors = {
      firstName: '',
      secondName: '',
      agentEmail: '',
      agentCountry: '',
    };

    // Validate first name
    if (!firstName.trim()) {
      newErrors.firstName = t('CompanyCreateAgentFormScreen', 'firstNameRequired');
      isValid = false;
    }

    // Validate second name
    if (!secondName.trim()) {
      newErrors.secondName = t('CompanyCreateAgentFormScreen', 'secondNameRequired');
      isValid = false;
    }

    // Validate email
    if (!agentEmail.trim()) {
      newErrors.agentEmail = t('CompanyCreateAgentFormScreen', 'agentEmailRequired');
      isValid = false;
    } else if (!validEmail(agentEmail.trim())) {
      newErrors.agentEmail = t('CompanyCreateAgentFormScreen', 'agentEmailInvalid');
      isValid = false;
    }

    // Validate country
    if (!agentCountry) {
      newErrors.agentCountry = t('CompanyCreateAgentFormScreen', 'workLocationRequired');
      isValid = false;
    }

    setErrors(newErrors);
    return isValid;
  };

 const handleCreateAgent = async () => {
  if (!validateForm()) return;

  try {
    setLoading(true);
     // Get current user
    const  user  = await getCurrentUser();
  
        if(!user) {
          showAlert(t('Alerts', 'error'), t('CompanyCreateAgentFormScreen', 'userNotFound'));
          await signOut(navigation);
          
          return;

        }
    
        
    // Re-fetch countries to ensure we have the latest data
    const { data: refreshedCountries, error: countriesError } = await supabase
      .from('countries')
      .select('id, country_name')
      .order('country_name', { ascending: true });
    
    if (countriesError) throw new Error('Failed to validate country data. Please try again.');
    
    // Check if the selected country still exists
    const countryStillExists = refreshedCountries.some(country => country.id === agentCountry);
    
    if (!countryStillExists) {
      setErrors(prev => ({
        ...prev,
        agentCountry: t('CompanyCreateAgentFormScreen', 'countryNotAvailable')
      }));
      
      // Update the countries list with fresh data
      setCountries(refreshedCountries || []);
      
      // Reset the country selection
      setAgentCountry('');
      
      throw new Error(t('CompanyCreateAgentFormScreen', 'countryNotAvailable'));
    }
    
   
    // Prepare agent data
    const agentData = {
      first_name: firstName,
      second_name: secondName,
      agent_country: agentCountry,
      agent_email: agentEmail.toLowerCase().trim(),
      company_id: user.id
    };
    
    // Insert agent into database
    const { data, error } = await supabase
      .from('agents')
      .insert([agentData]);
    
    if (error) throw error;
    
    showAlert(
      t('Alerts', 'success'),
      t('CompanyCreateAgentFormScreen', 'createSuccess'),
      [{ text: t('Alerts', 'ok') }]
    );
    
    // Reset form
    setFirstName('');
    setSecondName('');
    setAgentEmail('');
    setAgentCountry('');
    
  } catch (error) {
    console.error('Error creating agent:', error);
    showAlert(t('Alerts', 'error'), t('CompanyCreateAgentFormScreen', 'createError'));
  } finally {
    setLoading(false);
  }
};

  if (loading && !countries.length) {
    return (
      <ScreenContainer>
        <LoadingState label={t('CompanyCreateAgentFormScreen', 'loading')} />
      </ScreenContainer>
    );
  }
const PermissionWarning = () => (
  <ScreenContainer>
    <View style={styles.warningContainer}>
      <Icon name="exclamation-triangle" type="font-awesome-5" size={40} color={theme.colors.warningIcon} />
      <Text style={styles.warningTitle}>{t('CompanyCreateAgentFormScreen', 'accessRestricted')}</Text>
      <Text style={styles.warningText}>
        {t('CompanyCreateAgentFormScreen', 'permissionDenied')}
      </Text>
    </View>
  </ScreenContainer>
);
  return (
    <>
    {!isPermittedToWork ? (
      <PermissionWarning />
    ) : (
      
    <ScreenContainer scroll maxWidth={640}>
      <ScreenHeader title={t('CompanyCreateAgentFormScreen', 'title')} />
      <Card containerStyle={styles.card}>
      <SectionGroup title={t('CompanyCreateAgentFormScreen', 'personalDetails')}>
      <View style={styles.formGroup}>
        <Text style={styles.label}>{t('CompanyCreateAgentFormScreen', 'firstName')}</Text>
        <TextInput
          style={[styles.input, errors.firstName ? styles.inputError : null]}
          value={firstName}
          onChangeText={setFirstName}
          placeholder={t('CompanyCreateAgentFormScreen', 'firstNamePlaceholder')}
          placeholderTextColor={theme.colors.textLight}
        />
        {errors.firstName ? <Text style={styles.errorText}>{errors.firstName}</Text> : null}
      </View>
      
      <View style={styles.formGroup}>
        <Text style={styles.label}>{t('CompanyCreateAgentFormScreen', 'secondName')}</Text>
        <TextInput
          style={[styles.input, errors.secondName ? styles.inputError : null]}
          value={secondName}
          onChangeText={setSecondName}
          placeholder={t('CompanyCreateAgentFormScreen', 'secondNamePlaceholder')}
          placeholderTextColor={theme.colors.textLight}
        />
        {errors.secondName ? <Text style={styles.errorText}>{errors.secondName}</Text> : null}
      </View>
      </SectionGroup>

      <SectionGroup title={t('CompanyCreateAgentFormScreen', 'workDetails')}>
      <View style={styles.formGroup}>
        <Text style={styles.label}>{t('CompanyCreateAgentFormScreen', 'workLocation')}</Text>
        <Dropdown
          style={[styles.dropdown, errors.agentCountry ? styles.inputError : null]}
          placeholderStyle={styles.placeholderStyle}
          selectedTextStyle={styles.selectedTextStyle}
          inputSearchStyle={styles.inputSearchStyle}
          iconStyle={styles.iconStyle}
          data={countries.map(country => ({
            label: country.country_name,
            value: country.id
          }))}
          search
          maxHeight={300}
          labelField="label"
          valueField="value"
          placeholder={t('CompanyCreateAgentFormScreen', 'workLocationPlaceholder')}
          searchPlaceholder={t('CompanyCreateAgentFormScreen', 'searchCountry')}
          value={agentCountry}
          onChange={item => {
            setAgentCountry(item.value);
          }}
          renderItem={item => (
            <View style={styles.dropdownItem}>
              <Text style={styles.textItem}>{item.label}</Text>
            </View>
          )}
        />
        {errors.agentCountry ? <Text style={styles.errorText}>{errors.agentCountry}</Text> : null}
      </View>
      <View style={styles.formGroup}>
        <Text style={styles.label}>{t('CompanyCreateAgentFormScreen', 'agentEmail')}</Text>
        <TextInput
          style={[styles.input, errors.agentEmail ? styles.inputError : null]}
          value={agentEmail}
          onChangeText={setAgentEmail}
          placeholder={t('CompanyCreateAgentFormScreen', 'agentEmailPlaceholder')}
          placeholderTextColor={theme.colors.textLight}
          keyboardType="email-address"
          autoCapitalize="none"
        />
        {errors.agentEmail ? <Text style={styles.errorText}>{errors.agentEmail}</Text> : null}
      </View>
      </SectionGroup>

      <AppButton
        title={t('CompanyCreateAgentFormScreen', 'createAgent')}
        onPress={handleCreateAgent}
        loading={loading}
        disabled={loading}
        fullWidth
        style={styles.submitButton}
      />
      </Card>
    </ScreenContainer>
  )}
</>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.lg,
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
    ...theme.shadows.md,
  },
  formGroup: {
    marginBottom: theme.spacing.md,
  },
  label: {
    fontSize: theme.responsiveTypography.fontSize.sm,
    marginBottom: theme.spacing.xs,
    fontWeight: theme.typography.fontWeight.medium,
    color: theme.colors.textSecondary,
  },
  input: {
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
    borderRadius: theme.borderRadius.md,
    paddingHorizontal: theme.spacing.md,
    fontSize: theme.responsiveTypography.fontSize.md,
    color: theme.colors.text,
    backgroundColor: theme.colors.backgroundGray,
    height: theme.responsiveComponents.input.height,
    ...(Platform.OS === 'web' && { outlineWidth: 0 }),
  },
  inputError: {
    borderColor: theme.colors.error,
  },
  errorText: {
    color: theme.colors.error,
    fontSize: theme.typography.fontSize.xs,
    marginTop: theme.spacing.xs,
  },
  dropdown: {
    height: theme.responsiveComponents.input.height,
    borderColor: theme.colors.borderLight,
    borderWidth: 1,
    borderRadius: theme.borderRadius.md,
    paddingHorizontal: theme.spacing.md,
    backgroundColor: theme.colors.backgroundGray,
  },
  placeholderStyle: {
    fontSize: theme.responsiveTypography.fontSize.md,
    color: theme.colors.textLight,
  },
  selectedTextStyle: {
    fontSize: theme.responsiveTypography.fontSize.md,
    color: theme.colors.text,
  },
  inputSearchStyle: {
    height: 40,
    fontSize: theme.responsiveTypography.fontSize.md,
  },
  iconStyle: {
    width: theme.spacing.xl,
    height: theme.spacing.xl,
  },
  dropdownItem: {
    padding: theme.spacing.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  textItem: {
    flex: 1,
    fontSize: theme.responsiveTypography.fontSize.md,
    color: theme.colors.text,
  },
  submitButton: {
    marginTop: theme.spacing.md,
  },
  warningContainer: {
    backgroundColor: theme.colors.warningContainer,
    borderColor: theme.colors.warningBorder,
    borderWidth: 1,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.xl,
    marginVertical: theme.spacing.lg,
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  warningTitle: {
    fontSize: theme.responsiveTypography.fontSize.lg,
    fontWeight: theme.typography.fontWeight.bold,
    color: theme.colors.warningTitle,
    textAlign: 'center',
  },
  warningText: {
    fontSize: theme.responsiveTypography.fontSize.sm,
    color: theme.colors.warningText,
    textAlign: 'center',
    lineHeight: 22,
  },
});
export default CompanyCreateAgentFormScreen;
