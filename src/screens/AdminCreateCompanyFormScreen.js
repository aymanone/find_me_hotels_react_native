import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, StyleSheet, Platform } from 'react-native';
import { Dropdown } from 'react-native-element-dropdown';
import { Icon } from 'react-native-elements';
import supabase from '../config/supabase';
import { checkUserRole, getCurrentUser } from '../utils/auth';
import { validEmail, validPhoneNumber, validURL } from '../utils/validation';
import { useNavigation } from '@react-navigation/native';
import { showAlert } from "../components/ShowAlert";
import { theme } from '../styles/theme';
import { useTranslation } from '../config/localization';
import { ScreenContainer, ScreenHeader, Card, AppButton, LoadingState, SectionGroup } from '../components/ui';
const AdminCreateCompanyFormScreen = () => {
  const navigation = useNavigation();
  const { t,language } = useTranslation();
  const [loading, setLoading] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [countries, setCountries] = useState([]);
  const [isPermittedToWork, setIsPermittedToWork] = useState(true);
  const [licenseNum, setLicenseNum] = useState('');
  // Form state
  const [companyName, setCompanyName] = useState('');
  const [companyCountry, setCompanyCountry] = useState('');
  const [companyEmail, setCompanyEmail] = useState('');
  const [address, setAddress] = useState('');
  const [url, setUrl] = useState('');
  const [phone, setPhone] = useState('');
  
  // Error states
  const [errors, setErrors] = useState({
    companyName: '',
    companyCountry: '',
    companyEmail: '',
    address: '',
    url: '',
    phone: '',
   licenseNum: '', 
  });

  useEffect(() => {
    checkAdminStatus();
    fetchCountries();
  }, []);

  

  const checkAdminStatus = async () => {
     
    try {
      const isUserAdmin = await checkUserRole('admin');
      setIsAdmin(isUserAdmin);
      
      if (!isUserAdmin) {
        showAlert(t('AdminCreateCompanyFormScreen', 'accessDenied'), t('AdminCreateCompanyFormScreen', 'permissionDenied'));
        navigation.goBack();
        return;
      }
      // Check if the user is permitted to work
      const  user  = await getCurrentUser();
    if (user?.app_metadata?.permitted_to_work === false) {
      setIsPermittedToWork(false);
    }
    } catch (error) {
      console.error('Error checking admin status:', error);
      showAlert(t('Alerts', 'error'), t('AdminCreateCompanyFormScreen', 'failedVerifyPermissions'));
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
      showAlert(t('Alerts', 'error'), t('AdminCreateCompanyFormScreen', 'loadCountriesError'));
    } finally {
      setLoading(false);
    }
  };

  const validateForm = () => {
    let isValid = true;
    const newErrors = {
      companyName: '',
      companyCountry: '',
      companyEmail: '',
      address: '',
      url: '',
      phone: '',
    };
    
    // Validate company name
    if (!companyName.trim()) {
      newErrors.companyName = t('AdminCreateCompanyFormScreen', 'companyNameRequired');
      isValid = false;
    }

    // Validate country
    if (!companyCountry) {
      newErrors.companyCountry = t('AdminCreateCompanyFormScreen', 'companyCountryRequired');
      isValid = false;
    }

    // Validate email
    if (!companyEmail.trim()) {
      newErrors.companyEmail = t('AdminCreateCompanyFormScreen', 'companyEmailRequired');
      isValid = false;
    } else if (!validEmail(companyEmail.trim())) {
      newErrors.companyEmail = t('AdminCreateCompanyFormScreen', 'companyEmailInvalid');
      isValid = false;
    }

    // Validate address
    if (!address.trim()) {
      newErrors.address = t('AdminCreateCompanyFormScreen', 'companyAddressRequired');
      isValid = false;
    }
   if (licenseNum.trim() && licenseNum.trim().length < 2) {
  newErrors.licenseNum = t('AdminCreateCompanyFormScreen', 'licenseNumLength');
  isValid = false;
  }
    // Validate URL if provided
    if (url.trim() && !validURL(url)) {
      newErrors.url = t('AdminCreateCompanyFormScreen', 'companyUrlInvalid');
      isValid = false;
    }

    // Validate phone if provided
    if (phone.trim() && !validPhoneNumber(phone)) {
      newErrors.phone = t('AdminCreateCompanyFormScreen', 'companyPhoneInvalid');
      isValid = false;
    }

    setErrors(newErrors);
    return isValid;
  };

  const handleCreateCompany = async () => {
    if (!validateForm()) return;

    try {
      setLoading(true);
      
      // Get current user
      const  user  = await getCurrentUser();
      
      if (!user) throw "problems validating the user";
       // Re-fetch countries to ensure we have the latest data
    const { data: refreshedCountries, error: countriesError } = await supabase
      .from('countries')
      .select('id, country_name')
      .order('country_name', { ascending: true });
    
    if (countriesError) throw new Error(t('AdminCreateCompanyFormScreen', 'loadCountriesError'));
    
    // Check if the selected country still exists
    const countryStillExists = refreshedCountries.some(country => country.id === companyCountry);
    
    if (!countryStillExists) {
      setErrors(prev => ({
        ...prev,
        companyCountry: t('AdminCreateCompanyFormScreen', 'countryNotAvailable')
      }));
      
      // Update the countries list with fresh data
      setCountries(refreshedCountries || []);
      
      // Reset the country selection
      setCompanyCountry('');
      
      throw new Error(t('AdminCreateCompanyFormScreen', 'countryNotAvailable'));
    }
    
      // Prepare company data
      const companyData = {
        company_name: companyName,
        company_country: companyCountry,
        company_email: companyEmail.toLowerCase().trim(),
        address: address,
        admin_id: user.id,
        license_num:licenseNum
      };
      
      // Add optional fields if they exist
      if (url.trim()) companyData.url = url;
      if (phone.trim()) companyData.phone = phone;
      
      // Insert company into database
 //   const { data, error } = await supabase.rpc('debug_jwt_roles');
//console.log('JWT roles debug:', data, error);
  
      const { data, error } = await supabase
      .from('companies')
       .insert([companyData]);
      
      if (error) throw error;
      
      showAlert(
        t('Alerts', 'success'),
        t('AdminCreateCompanyFormScreen', 'createSuccess'),
        [{ text: t('Alerts', 'ok') }]
      );
      
      // Reset form
      setCompanyName('');
      setCompanyCountry('');
      setCompanyEmail('');
      setAddress('');
      setUrl('');
      setPhone('');
      setLicenseNum('');
    } catch (error) {
      console.error('Error creating company:', error);
      showAlert(t('Alerts', 'error'), t('AdminCreateCompanyFormScreen', 'createError'));
    } finally {
      setLoading(false);
    }
  };

  if (loading && !countries.length) {
    return (
      <ScreenContainer>
        <LoadingState label={t('AdminCreateCompanyFormScreen', 'loading')} />
      </ScreenContainer>
    );
  }
  const PermissionWarning = () => (
    <ScreenContainer>
      <View style={styles.warningContainer}>
        <Icon name="exclamation-triangle" type="font-awesome-5" size={40} color={theme.colors.warningIcon} />
        <Text style={styles.warningTitle}>{t('AdminCreateCompanyFormScreen', 'permissionWarning')}</Text>
        <Text style={styles.warningText}>
          {t('AdminCreateCompanyFormScreen', 'notPermittedToWork')}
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
      <ScreenHeader title={t('AdminCreateCompanyFormScreen', 'title')} />
      <Card containerStyle={styles.card}>
      <SectionGroup title={t('AdminCreateCompanyFormScreen', 'companyDetails')}>
      <View style={styles.formGroup}>
        <Text style={styles.label}>{t('AdminCreateCompanyFormScreen', 'companyName')} *</Text>
        <TextInput
          style={[styles.input, errors.companyName ? styles.inputError : null]}
          value={companyName}
          onChangeText={setCompanyName}
          placeholder={t('AdminCreateCompanyFormScreen', 'companyNamePlaceholder')}
          placeholderTextColor={theme.colors.textLight}
        />
        {errors.companyName ? <Text style={styles.errorText}>{errors.companyName}</Text> : null}
      </View>
      
      <View style={styles.formGroup}>
        <Text style={styles.label}>{t('AdminCreateCompanyFormScreen', 'companyEmail')} *</Text>
        <TextInput
          style={[styles.input, errors.companyEmail ? styles.inputError : null]}
          value={companyEmail}
          onChangeText={setCompanyEmail}
          placeholder={t('AdminCreateCompanyFormScreen', 'companyEmailPlaceholder')}
          placeholderTextColor={theme.colors.textLight}
          keyboardType="email-address"
          autoCapitalize="none"
        />
        {errors.companyEmail ? <Text style={styles.errorText}>{errors.companyEmail}</Text> : null}
      </View>
      
      <View style={styles.formGroup}>
        <Text style={styles.label}>{t('AdminCreateCompanyFormScreen', 'companyCountry')} *</Text>
        <Dropdown
          style={[styles.dropdown, errors.companyCountry ? styles.inputError : null]}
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
          placeholder={t('AdminCreateCompanyFormScreen', 'selectCountryPlaceholder')}
          searchPlaceholder={t('AdminCreateCompanyFormScreen', 'searchCountry')}
          value={companyCountry}
          onChange={item => {
            setCompanyCountry(item.value);
          }}
          renderItem={item => (
            <View style={styles.dropdownItem}>
              <Text style={styles.textItem}>{item.label}</Text>
            </View>
          )}
        />
        {errors.companyCountry ? <Text style={styles.errorText}>{errors.companyCountry}</Text> : null}
      </View>
      <View style={styles.formGroup}>
        <Text style={styles.label}>{t('AdminCreateCompanyFormScreen', 'licenseNumber')}</Text>
        <TextInput
          style={[styles.input, errors.licenseNum ? styles.inputError : null]}
          value={licenseNum}
          onChangeText={setLicenseNum}
          placeholder={t('AdminCreateCompanyFormScreen', 'licenseNumberPlaceholder')}
          placeholderTextColor={theme.colors.textLight}
        />
        {errors.licenseNum ? <Text style={styles.errorText}>{errors.licenseNum}</Text> : null}
      </View>
      </SectionGroup>
      
      <SectionGroup title={t('AdminCreateCompanyFormScreen', 'contactDetails')}>
      <View style={styles.formGroup}>
        <Text style={styles.label}>{t('AdminCreateCompanyFormScreen', 'companyAddress')} *</Text>
        <TextInput
          style={[styles.input, styles.multilineInput, errors.address ? styles.inputError : null]}
          value={address}
          onChangeText={setAddress}
          placeholder={t('AdminCreateCompanyFormScreen', 'companyAddressPlaceholder')}
          placeholderTextColor={theme.colors.textLight}
          multiline
        />
        {errors.address ? <Text style={styles.errorText}>{errors.address}</Text> : null}
      </View>
      <View style={styles.formGroup}>
        <Text style={styles.label}>{t('AdminCreateCompanyFormScreen', 'companyUrl')} (Optional)</Text>
        <TextInput
          style={[styles.input, errors.url ? styles.inputError : null]}
          value={url}
          onChangeText={setUrl}
          placeholder={t('AdminCreateCompanyFormScreen', 'companyUrlPlaceholder')}
          placeholderTextColor={theme.colors.textLight}
          keyboardType="url"
          autoCapitalize="none"
        />
        {errors.url ? <Text style={styles.errorText}>{errors.url}</Text> : null}
      </View>
      
      <View style={styles.formGroup}>
        <Text style={styles.label}>{t('AdminCreateCompanyFormScreen', 'companyPhone')} (Optional)</Text>
        <TextInput
          style={[styles.input, errors.phone ? styles.inputError : null]}
          value={phone}
          onChangeText={setPhone}
          placeholder={t('AdminCreateCompanyFormScreen', 'companyPhonePlaceholder')}
          placeholderTextColor={theme.colors.textLight}
          keyboardType="phone-pad"
        />
        {errors.phone ? <Text style={styles.errorText}>{errors.phone}</Text> : null}
      </View>
      </SectionGroup>
      
      <AppButton
        title={t('AdminCreateCompanyFormScreen', 'createCompany')}
        onPress={handleCreateCompany}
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
  multilineInput: {
    height: 96,
    paddingTop: theme.spacing.sm,
    textAlignVertical: 'top',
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
    fontSize: theme.typography.fontSize.md,
    color: theme.colors.textLight,
  },
  selectedTextStyle: {
    fontSize: theme.typography.fontSize.md,
    color: theme.colors.text,
  },
  inputSearchStyle: {
    height: 40,
    fontSize: theme.typography.fontSize.md,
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
    fontSize: theme.typography.fontSize.md,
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

export default AdminCreateCompanyFormScreen;
