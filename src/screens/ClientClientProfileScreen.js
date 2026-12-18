import React, { useState, useEffect } from 'react';
import { View, StyleSheet, KeyboardAvoidingView, Platform } from 'react-native';
import { Text, Input, Icon, Card, Divider } from 'react-native-elements';
import { Dropdown } from 'react-native-element-dropdown';
import supabase from '../config/supabase';
import { checkUserRole, getCurrentUser, signOut } from '../utils/auth';
import { validPasswordSignup } from '../utils/validation';
import { showAlert } from "../components/ShowAlert";
import { theme, screenSize } from '../styles/theme';
import { useTranslation } from '../config/localization';
import { ScreenContainer, ScreenHeader, AppButton, LoadingState, ProfileHero } from '../components/ui';

export default function ClientClientProfileScreen({ navigation }) {
  const { t,language } = useTranslation();
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState(null);
  const [countries, setCountries] = useState([]);
  const [isEditing, setIsEditing] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [userEmail, setUserEmail] = useState('');
  const [userPhone, setUserPhone] = useState('');
  const [formData, setFormData] = useState({
    first_name: '',
    second_name: '',
    client_country: '',
  });
  const [passwordData, setPasswordData] = useState({
    password: '',
    confirmPassword: '',
  });
  const [passwordError, setPasswordError] = useState('');
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  useEffect(() => {
    checkUserAccess();
    fetchCountries();
  }, []);

  const checkUserAccess = async () => {
    try {
      const isClient = await checkUserRole('client');
      if (!isClient) {
        showAlert(
          t('ClientClientProfileScreen', 'accessDenied'),
          t('ClientClientProfileScreen', 'permissionDenied'),
          [{ text: t('ClientClientProfileScreen', 'ok'), onPress: () => navigation.goBack() }]
        );
        return;
      }
      
      // Get user email
      const currentUser = await getCurrentUser();
      if (currentUser ) {
        fetchClientProfile(currentUser.id);
        if(currentUser.email && currentUser.email != `${currentUser.id}@alghorfa.net`){
           setUserEmail(currentUser.email);
        }
        if(currentUser.phone){
          setUserPhone(currentUser.phone);
        }
      } else {
        throw new Error('User information not available');
      }
    } catch (error) {
      console.error('Error checking user role:', error);
      showAlert(t('ClientClientProfileScreen', 'error'), t('ClientClientProfileScreen', 'failedVerifyAccount'));
      navigation.goBack();
    }
  };

  const fetchClientProfile = async (userId) => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('clients')
        .select(`
          id,
          first_name,
          second_name,
          client_country,
          countries (
            id,
            country_name
          )
        `)
        .eq('user_id', userId)
        .single();

      if (error) throw error;

      if (data) {
        setProfile(data);
        setFormData({
          first_name: data.first_name || '',
          second_name: data.second_name || '',
          client_country: data.client_country || '',
        });
      }
    } catch (error) {
      console.error('Error fetching client profile:', error);
      showAlert(
        t('ClientClientProfileScreen', 'error'),
        t('ClientClientProfileScreen', 'failedLoadProfile'),
        [
          { text: t('ClientClientProfileScreen', 'tryAgain'), onPress: () => {
                setTimeout(() => checkUserAccess(), 100);
                   } },
          { text: t('ClientClientProfileScreen', 'close'), style: 'cancel', onPress: () => navigation.goBack() }
        ]
      );
    } finally {
      setLoading(false);
    }
  };

  const fetchCountries = async () => {
    try {
      const { data, error } = await supabase
        .from('countries')
        .select('id, country_name')
        .order('country_name');

      if (error) throw error;
      
      // Format countries for dropdown
      const formattedCountries = data.map(country => ({
        label: country.country_name,
        value: country.id
      }));
      
      setCountries(formattedCountries || []);
    } catch (error) {
      console.error('Error fetching countries:', error);
      showAlert(t('ClientClientProfileScreen', 'error'), t('ClientClientProfileScreen', 'failedLoadCountries'));
    }
  };

  const handleInputChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handlePasswordChange = (field, value) => {
    setPasswordData(prev => ({ ...prev, [field]: value }));
    
    // Clear error when user starts typing again
    if (passwordError) setPasswordError('');
  };

  const saveProfile = async () => {
    try {
      setLoading(true);
        const user = await getCurrentUser();
        if (!user) {
          showAlert(t('ClientClientProfileScreen', 'error'), t('ClientClientProfileScreen', 'userNotFound'));
          await signOut(navigation);
          return;
        }
      const { error } = await supabase
        .from('clients')
        .update({
          first_name: formData.first_name,
          second_name: formData.second_name,
          client_country: formData.client_country,
        })
        .eq('id', profile.id);

      if (error) throw error;
      
      // Get updated country name
      const selectedCountry = countries.find(c => c.value === formData.client_country);
      
      // Update local profile data
      setProfile(prev => ({
        ...prev,
        first_name: formData.first_name,
        second_name: formData.second_name,
        client_country: formData.client_country,
        countries: {
          id: formData.client_country,
          country_name: selectedCountry ? selectedCountry.label : ''
        }
      }));
      
      setIsEditing(false);
      showAlert(t('ClientClientProfileScreen', 'success'), t('ClientClientProfileScreen', 'profileUpdatedSuccessfully'));
    } catch (error) {
      console.error('Error updating profile:', error);
      showAlert(t('ClientClientProfileScreen', 'error'), t('ClientClientProfileScreen', 'failedUpdateProfile'));
    } finally {
      setLoading(false);
    }
  };

  const updatePassword = async () => {
    try {
      // Validate passwords
      if (passwordData.password !== passwordData.confirmPassword) {
        setPasswordError(t('ClientClientProfileScreen', 'passwordsDoNotMatch'));
        return;
      }

      if (!validPasswordSignup(passwordData.password)) {
        setPasswordError(t('ClientClientProfileScreen', 'passwordRequirements'));
        return;
      }

      setLoading(true);
      
      const { error } = await supabase.auth.updateUser({
        password: passwordData.password
      });

      if (error) throw error;
      
      setPasswordData({ password: '', confirmPassword: '' });
      setIsChangingPassword(false);
      showAlert(t('ClientClientProfileScreen', 'success'), t('ClientClientProfileScreen', 'passwordUpdatedSuccessfully'));
    } catch (error) {
      console.error('Error updating password:', error);
      showAlert(t('ClientClientProfileScreen', 'error'), t('ClientClientProfileScreen', 'failedUpdatePassword'));
    } finally {
      setLoading(false);
    }
  };

  const confirmDeleteAccount = () => {
    showAlert(
      t('ClientClientProfileScreen', 'deleteAccount'),
      t('ClientClientProfileScreen', 'deleteAccountConfirm'),
      [
        { text: t('ClientClientProfileScreen', 'cancel'), style: 'cancel' },
        { text: t('ClientClientProfileScreen', 'deleteAccount'), style: 'destructive', onPress: deleteAccount }
      ]
    );
  };

  const deleteAccount = async () => {
    try {
      setLoading(true);
      
      // First delete the client record
      const { error: clientError } = await supabase
        .from('clients')
        .delete()
        .eq('id', profile.id);

      if (clientError) throw clientError;
      
      // Then sign out the user
      await signOut(navigation);
      
      showAlert(
        t('ClientClientProfileScreen', 'accountDeleted'),
        t('ClientClientProfileScreen', 'accountDeletedSuccessfully'),
        [{ text: t('ClientClientProfileScreen', 'ok') }]
      );
    } catch (error) {
      console.error('Error deleting account:', error);
      showAlert(t('ClientClientProfileScreen', 'error'), t('ClientClientProfileScreen', 'failedDeleteAccount'));
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <ScreenContainer>
        <LoadingState />
      </ScreenContainer>
    );
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      <ScreenContainer scroll maxWidth={760}>
        <ScreenHeader title={t('ClientClientProfileScreen', 'myProfile')} />
        <Card containerStyle={styles.card}>
          <ProfileHero
            icon="person-outline"
            title={`${profile?.first_name || ''} ${profile?.second_name || ''}`.trim() || t('ClientClientProfileScreen', 'myProfile')}
            subtitle={userEmail || userPhone || t('ClientClientProfileScreen', 'notAvailable')}
          />
          {/* Profile Information Section */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t('ClientClientProfileScreen', 'personalInformation')}</Text>
            
            {isEditing ? (
              <>
                <Input
                  label={t('ClientClientProfileScreen', 'firstName')}
                  value={formData.first_name}
                  onChangeText={(value) => handleInputChange('first_name', value)}
                  placeholder={t('ClientClientProfileScreen', 'enterFirstName')}
                  placeholderTextColor={theme.colors.textLight}
                  containerStyle={styles.inputContainer}
                  inputContainerStyle={styles.inputBox}
                  inputStyle={styles.inputText}
                  labelStyle={styles.inputLabel}
                />
                
                <Input
                  label={t('ClientClientProfileScreen', 'lastName')}
                  value={formData.second_name}
                  onChangeText={(value) => handleInputChange('second_name', value)}
                  placeholder={t('ClientClientProfileScreen', 'enterLastName')}
                  placeholderTextColor={theme.colors.textLight}
                  containerStyle={styles.inputContainer}
                  inputContainerStyle={styles.inputBox}
                  inputStyle={styles.inputText}
                  labelStyle={styles.inputLabel}
                />
                
                <Text style={styles.pickerLabel}>{t('ClientClientProfileScreen', 'country')}</Text>
                <Dropdown
                  style={styles.dropdown}
                  placeholderStyle={styles.placeholderStyle}
                  selectedTextStyle={styles.selectedTextStyle}
                  iconStyle={styles.iconStyle}
                  data={countries}
                  maxHeight={300}
                  labelField="label"
                  valueField="value"
                  placeholder={t('ClientClientProfileScreen', 'selectCountry')}
                  value={formData.client_country}
                  onChange={item => {
                    handleInputChange('client_country', item.value);
                  }}
                  search
                  searchPlaceholder={t('ClientClientProfileScreen', 'searchCountry')}
                  inputSearchStyle={styles.dropdownSearchInput}
                  renderItem={item => (
                    <View style={styles.dropdownItem}>
                      <Text style={styles.textItem}>{item.label}</Text>
                    </View>
                  )}
                />
                
                <View style={styles.buttonRow}>
                  <AppButton
                    title={t('ClientClientProfileScreen', 'cancel')}
                    variant="outline"
                    onPress={() => {
                      setFormData({
                        first_name: profile.first_name || '',
                        second_name: profile.second_name || '',
                        client_country: profile.client_country || '',
                      });
                      setIsEditing(false);
                    }}
                    style={styles.buttonContainer}
                  />
                  <AppButton
                    title={t('ClientClientProfileScreen', 'save')}
                    onPress={saveProfile}
                    style={styles.buttonContainer}
                  />
                </View>
              </>
            ) : (
              <>
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>{t('ClientClientProfileScreen', 'emailLabel')}</Text>
                  <Text style={styles.infoValue}>{userEmail || t('ClientClientProfileScreen', 'notAvailable')}</Text>
                </View>
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>{t('ClientClientProfileScreen', 'phoneLabel')}</Text>
                  <Text style={styles.infoValue}>{userPhone || t('ClientClientProfileScreen', 'notAvailable')}</Text>
                </View>
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>{t('ClientClientProfileScreen', 'firstNameLabel')}</Text>
                  <Text style={styles.infoValue}>{profile?.first_name || t('ClientClientProfileScreen', 'notSet')}</Text>
                </View>
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>{t('ClientClientProfileScreen', 'lastNameLabel')}</Text>
                  <Text style={styles.infoValue}>{profile?.second_name || t('ClientClientProfileScreen', 'notSet')}</Text>
                </View>
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>{t('ClientClientProfileScreen', 'countryLabel')}</Text>
                  <Text style={styles.infoValue}>
                    {profile?.countries?.country_name || t('ClientClientProfileScreen', 'notSet')}
                  </Text>
                </View>
                
                <AppButton
                  title={t('ClientClientProfileScreen', 'editProfile')}
                  icon={<Icon name="pencil-alt" type="font-awesome-5" solid color={theme.colors.textWhite} size={theme.responsiveComponents.icon.medium} />}
                  onPress={() => setIsEditing(true)}
                  fullWidth
                />
              </>
            )}
          </View>

          <Divider style={styles.divider} />

          {/* Password Section */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t('ClientClientProfileScreen', 'security')}</Text>
            
            {isChangingPassword ? (
              <>
                <Input
                  label={t('ClientClientProfileScreen', 'newPassword')}
                  value={passwordData.password}
                  onChangeText={(value) => handlePasswordChange('password', value)}
                  placeholder={t('ClientClientProfileScreen', 'enterNewPassword')}
                  placeholderTextColor={theme.colors.textLight}
                  secureTextEntry={!showPassword}
                  rightIcon={
                   <Icon
                     name={showPassword ? 'eye-off' : 'eye'}
                     type="ionicon"
                     color={theme.colors.textSecondary}
                     size={theme.responsiveComponents.icon.medium}
                     onPress={() => setShowPassword(!showPassword)}
                    />
                  }
                  containerStyle={styles.inputContainer}
                  inputContainerStyle={styles.inputBox}
                  inputStyle={styles.inputText}
                  labelStyle={styles.inputLabel}
                />
                
                <Input
                  label={t('ClientClientProfileScreen', 'confirmPassword')}
                  value={passwordData.confirmPassword}
                  onChangeText={(value) => handlePasswordChange('confirmPassword', value)}
                  placeholder={t('ClientClientProfileScreen', 'confirmNewPassword')}
                  placeholderTextColor={theme.colors.textLight}
                  secureTextEntry={!showPassword}
                  errorMessage={passwordError}
                  containerStyle={styles.inputContainer}
                  inputContainerStyle={styles.inputBox}
                  inputStyle={styles.inputText}
                  labelStyle={styles.inputLabel}
                />
                
                <View style={styles.buttonRow}>
                  <AppButton
                    title={t('ClientClientProfileScreen', 'cancel')}
                    variant="outline"
                    onPress={() => {
                      setPasswordData({ password: '', confirmPassword: '' });
                      setPasswordError('');
                      setIsChangingPassword(false);
                    }}
                    style={styles.buttonContainer}
                  />
                  <AppButton
                    title={t('ClientClientProfileScreen', 'updatePassword')}
                    onPress={updatePassword}
                    style={styles.buttonContainer}
                  />
                </View>
              </>
            ) : (
              <AppButton
                title={t('ClientClientProfileScreen', 'changePassword')}
                variant="outline"
                icon={<Icon name="lock" type="font-awesome-5" solid color={theme.colors.primary} size={theme.responsiveComponents.icon.medium} />}
                onPress={() => setIsChangingPassword(true)}
                fullWidth
              />
            )}
          </View>

          <Divider style={styles.divider} />

          {/* Delete Account Section */}
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, styles.dangerTitle]}>{t('ClientClientProfileScreen', 'dangerZone')}</Text>
            <AppButton
              title={t('ClientClientProfileScreen', 'deleteAccount')}
              variant="danger"
              icon={<Icon name="trash-alt" type="font-awesome-5" solid color={theme.colors.textWhite} size={theme.responsiveComponents.icon.medium} />}
              onPress={confirmDeleteAccount}
              fullWidth
            />
          </View>
        </Card>
      </ScreenContainer>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  
  scrollContainer: {
    flexGrow: 1,
    padding: theme.spacing.lg,
  },
  
  
  card: {
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.lg,
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
    ...theme.shadows.md,
  },
  
  divider: {
    height: 1,
    backgroundColor: theme.colors.borderLight,
    marginVertical: theme.spacing.lg,
  },
  
  section: {
    marginBottom: theme.spacing.sm,
  },
  
  sectionTitle: {
    fontSize: theme.responsiveTypography.fontSize.lg,
    fontWeight: theme.typography.fontWeight.bold,
    color: theme.colors.text,
    marginBottom: theme.spacing.md,
  },
  dangerTitle: {
    color: theme.colors.error,
  },
  
  inputContainer: {
    marginBottom: theme.spacing.xs,
  },
  inputBox: {
    borderWidth: 1,
    borderBottomWidth: 1,
    borderColor: theme.colors.borderLight,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.backgroundGray,
    paddingHorizontal: theme.spacing.md,
    height: theme.responsiveComponents.input.height,
  },
  inputText: {
    fontSize: theme.responsiveTypography.fontSize.md,
    color: theme.colors.text,
  },
  inputLabel: {
    fontSize: theme.responsiveTypography.fontSize.sm,
    fontWeight: theme.typography.fontWeight.medium,
    color: theme.colors.textSecondary,
    marginBottom: theme.spacing.xs,
  },
  
  pickerLabel: {
    fontSize: theme.responsiveTypography.fontSize.sm,
    fontWeight: theme.typography.fontWeight.medium,
    color: theme.colors.textSecondary,
    marginBottom: theme.spacing.xs,
  },
  
  dropdown: {
    height: theme.responsiveComponents.input.height,
    borderColor: theme.colors.borderLight,
    borderWidth: 1,
    borderRadius: theme.borderRadius.md,
    paddingHorizontal: theme.spacing.md,
    marginBottom: theme.spacing.lg,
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
    width: theme.responsiveComponents.icon.medium,
    height: theme.responsiveComponents.icon.medium,
  },
  
  dropdownItem: {
    padding: theme.spacing.sm,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  
  textItem: {
    flex: 1,
    fontSize: theme.responsiveTypography.fontSize.md,
    color: theme.colors.text,
  },
  
  infoRow: {
    backgroundColor: theme.colors.backgroundGray,
    borderRadius: theme.borderRadius.md,
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    marginBottom: theme.spacing.sm,
    gap: theme.spacing.xs,
  },
  
  infoLabel: {
    fontSize: theme.responsiveTypography.fontSize.xs,
    fontWeight: theme.typography.fontWeight.medium,
    color: theme.colors.textSecondary,
    textTransform: 'uppercase',
  },
  
  infoValue: {
    fontSize: theme.responsiveTypography.fontSize.md,
    fontWeight: theme.typography.fontWeight.semibold,
    color: theme.colors.text,
  },
  
  buttonRow: {
    flexDirection: screenSize.isXSmall ? 'column' : 'row',
    justifyContent: 'space-between',
    gap: theme.spacing.sm,
    marginTop: theme.spacing.sm,
  },
  
  buttonContainer: {
    flex: 1,
  },
  dropdownSearchInput: {
  fontSize: theme.responsiveTypography.fontSize.md,
  borderColor: theme.colors.border,
  ...(Platform.OS === 'web' && {
    outline: 'none',
    outlineWidth: 0,
  }),
},
});
