import React, { useState, useEffect } from 'react';
import { View, StyleSheet, TouchableOpacity, Linking } from 'react-native';
import { Text, Card, Button, Icon, Divider, Input, Overlay } from 'react-native-elements';
import supabase from '../config/supabase';
import { checkUserRole, getCurrentUser, signOut } from '../utils/auth';
import { validPasswordSignup } from '../utils/validation';
import { showAlert } from "../components/ShowAlert";
import { theme } from '../styles/theme';
import { useTranslation } from '../config/localization';
import { ScreenContainer, ScreenHeader, AppButton, LoadingState, EmptyState, ProfileHero } from '../components/ui';

const CompanyCompanyProfileScreen = ({ navigation }) => {
  const { t,language } = useTranslation();
  const [loading, setLoading] = useState(true);
  const [company, setCompany] = useState(null);
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [passwordData, setPasswordData] = useState({
    password: '',
    confirmPassword: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [passwordChangeLoading, setPasswordChangeLoading] = useState(false);
  const [passwordConfirmVisible, setPasswordConfirmVisible] = useState(false);

  useEffect(() => {
    const fetchCompanyProfile = async () => {
      try {
        // Check if user has company role
        const isValidCompany = await checkUserRole('company');
        if (!isValidCompany) {
          showAlert(
            t('CompanyCompanyProfileScreen', 'accessDenied'),
            t('CompanyCompanyProfileScreen', 'accessDeniedMessage')
          );
          navigation.goBack();
          return;
        }

        // Get current user
        const user = await getCurrentUser();
        if (!user) {
          showAlert(
            t('CompanyCompanyProfileScreen', 'error'),
            t('CompanyCompanyProfileScreen', 'userNotFound')
          );
          await signOut(navigation);
          return;
        }

        // Fetch company data
        const { data, error } = await supabase
          .from('companies')
          .select(`
            id, 
            company_name, 
            company_email, 
            address, 
            url, 
            user_id,
            countries (
              country_name
            )
          `)
          .eq('user_id', user.id)
          .single();

        if (error) {
          console.error('Error fetching company data:', error);
          showAlert(
            t('CompanyCompanyProfileScreen', 'error'),
            t('CompanyCompanyProfileScreen', 'failedToLoadProfile'),
            [
              { 
                text: t('CompanyCompanyProfileScreen', 'tryAgain'), 
                onPress: () => {
                  setTimeout(() => fetchCompanyProfile(), 100);
                }  
              },
              { text: t('CompanyCompanyProfileScreen', 'cancel'), style: 'cancel' }
            ]
          ); 
          return;
        }

        setCompany(data);
      } catch (error) {
        console.error('Error in fetchCompanyProfile:', error);
        showAlert(
          t('CompanyCompanyProfileScreen', 'error'),
          t('CompanyCompanyProfileScreen', 'unexpectedError')
        );
      } finally {
        setLoading(false);
      }
    };

    fetchCompanyProfile();
  }, [navigation]);

  const handlePasswordChange = (field, value) => {
    setPasswordData(prev => ({ ...prev, [field]: value }));
    setPasswordError('');
  };

  const confirmPasswordChange = () => {
    // Validate passwords
    if (passwordData.password !== passwordData.confirmPassword) {
      setPasswordError(t('CompanyCompanyProfileScreen', 'passwordsDoNotMatch'));
      return;
    }

    if (!validPasswordSignup(passwordData.password)) {
      setPasswordError(t('CompanyCompanyProfileScreen', 'passwordRequirements'));
      return;
    }

    setPasswordConfirmVisible(true);
  };

  const updatePassword = async () => {
    try {
      setPasswordChangeLoading(true);
      
      const { error } = await supabase.auth.updateUser({
        password: passwordData.password
      });

      if (error) throw error;
      
      setPasswordData({ password: '', confirmPassword: '' });
      setIsChangingPassword(false);
      setPasswordConfirmVisible(false);
      showAlert(
        t('CompanyCompanyProfileScreen', 'security'),
        t('CompanyCompanyProfileScreen', 'passwordUpdateSuccess')
      );
    } catch (error) {
      console.error('Error updating password:', error.message);
      showAlert(
        t('CompanyCompanyProfileScreen', 'error'),
        t('CompanyCompanyProfileScreen', 'passwordUpdateError')
      );
    } finally {
      setPasswordChangeLoading(false);
    }
  };

  const openUrl = (url) => {
    if (!url) return;
    
    // Add http:// if not present
    let fullUrl = url;
    if (!url.startsWith('http://') && !url.startsWith('https://')) {
      fullUrl = `http://${url}`;
    }
    
    Linking.canOpenURL(fullUrl)
      .then(supported => {
        if (supported) {
          return Linking.openURL(fullUrl);
        } else {
          showAlert(
            t('CompanyCompanyProfileScreen', 'error'),
            t('CompanyCompanyProfileScreen', 'cannotOpenUrl', { url: fullUrl })
          );
        }
      })
      .catch(err => console.error('Error opening URL:', err));
  };

  const handleDeleteAccount = async () => {
    try {
      // Get current user to verify permissions
      const user = await getCurrentUser();
      if (!user) {
        showAlert(
          t('CompanyCompanyProfileScreen', 'error'),
          t('CompanyCompanyProfileScreen', 'userNotFound')
        );
        await signOut(navigation);
        return;
      }

      // Check if user has permission to delete
      if (user.id !== company.user_id || user.app_metadata?.permitted_to_work !== true) {
        showAlert(
          t('CompanyCompanyProfileScreen', 'accessDenied'),
          t('CompanyCompanyProfileScreen', 'deleteAccountDenied')
        );
        return;
      }

      // Confirm deletion
      showAlert(
        t('CompanyCompanyProfileScreen', 'deleteAccountConfirmTitle'),
        t('CompanyCompanyProfileScreen', 'deleteAccountConfirmMessage'),
        [
          { text: t('CompanyCompanyProfileScreen', 'cancel'), style: 'cancel' },
          { 
            text: t('CompanyCompanyProfileScreen', 'delete'), 
            style: 'destructive',
            onPress: async () => {
              try {
                // Delete company from database
                const { error } = await supabase
                  .from('companies')
                  .delete()
                  .eq('id', company.id);

                if (error) {
                  console.error('Error deleting company:', error);
                  showAlert(
                    t('CompanyCompanyProfileScreen', 'error'),
                    t('CompanyCompanyProfileScreen', 'deleteAccountError')
                  );
                  return;
                }

                showAlert(
                  t('CompanyCompanyProfileScreen', 'accountDeleted'),
                  t('CompanyCompanyProfileScreen', 'accountDeletedMessage'),
                  [
                    { 
                      text: t('CompanyCompanyProfileScreen', 'ok'), 
                      onPress: async () => {
                        // Sign out user after successful deletion
                        await signOut(navigation);
                      }
                    }
                  ]
                );
              } catch (error) {
                console.error('Error in delete process:', error);
                showAlert(
                  t('CompanyCompanyProfileScreen', 'error'),
                  t('CompanyCompanyProfileScreen', 'deleteProcessError')
                );
              }
            }
          }
        ]
      );
    } catch (error) {
      console.error('Error in handleDeleteAccount:', error);
      showAlert(
        t('CompanyCompanyProfileScreen', 'error'),
        t('CompanyCompanyProfileScreen', 'unexpectedError')
      );
    }
  };

  if (loading) {
    return (
      <ScreenContainer>
        <LoadingState />
      </ScreenContainer>
    );
  }

  if (!company) {
    return (
      <ScreenContainer>
        <EmptyState
          icon="business-outline"
          title={t('CompanyCompanyProfileScreen', 'profileNotFound')}
        />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer scroll maxWidth={760}>
      <ScreenHeader title={t('CompanyCompanyProfileScreen', 'companyProfile')} />
      <Card containerStyle={styles.card}>
        <ProfileHero
          icon="business-outline"
          title={company.company_name}
          subtitle={company.company_email}
        />
        <Text style={styles.sectionTitle}>
          {t('CompanyCompanyProfileScreen', 'companyInformation')}
        </Text>
        <Divider style={styles.divider} />
        
        {/* Company Country */}
        {company.countries && (
          <View style={styles.infoRow}>
            <Icon name="globe-outline" type="ionicon"  size={theme.spacing.xl} color={theme.colors.primary} />
            <View style={styles.infoTextContainer}>
              <Text style={styles.label}>
                {t('CompanyCompanyProfileScreen', 'country')}
              </Text>
              <Text style={styles.value}>{company.countries.country_name}</Text>
            </View>
          </View>
        )}
        
        {/* Company Address (if available) */}
        {company.address && (
          <View style={styles.infoRow}>
            <Icon name="location-outline" type="ionicon"  size={theme.spacing.xl} color={theme.colors.primary} />
            <View style={styles.infoTextContainer}>
              <Text style={styles.label}>
                {t('CompanyCompanyProfileScreen', 'address')}
              </Text>
              <Text style={styles.value}>{company.address}</Text>
            </View>
          </View>
        )}
        
        {/* Company URL (if available) */}
        {company.url && (
          <View style={styles.infoRow}>
            <Icon name="globe-outline" type="ionicon"  size={theme.spacing.xl} color={theme.colors.primary} />
            <View style={styles.infoTextContainer}>
              <Text style={styles.label}>
                {t('CompanyCompanyProfileScreen', 'website')}
              </Text>
              <TouchableOpacity onPress={() => openUrl(company.url)}>
                <Text style={styles.linkValue}>{company.url}</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </Card>

      {/* Password Change Card */}
      <Card containerStyle={styles.card}>
        <Text style={styles.sectionTitle}>
          {t('CompanyCompanyProfileScreen', 'security')}
        </Text>
        <Divider style={styles.divider} />
        
        {!isChangingPassword ? (
          <AppButton
            title={t('CompanyCompanyProfileScreen', 'changePassword')}
            icon={<Icon name="lock-closed-outline" type="ionicon" color={theme.colors.primary} size={theme.spacing.xl} />}
            variant="outline"
            fullWidth
            onPress={() => setIsChangingPassword(true)}
          />
        ) : (
          <>
            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>
                {t('CompanyCompanyProfileScreen', 'newPassword')}
              </Text>
              <View style={styles.passwordInputContainer}>
                <Input
                  value={passwordData.password}
                  onChangeText={(value) => handlePasswordChange('password', value)}
                  placeholder={t('CompanyCompanyProfileScreen', 'enterNewPassword')}
                  placeholderTextColor={theme.colors.textLight}
                  secureTextEntry={!showPassword}
                  rightIcon={
                    <Icon
                      name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                      type="ionicon"
                      color={theme.colors.textSecondary}
                      onPress={() => setShowPassword(!showPassword)}
                    />
                  }
                  containerStyle={styles.passwordInput}
                  inputContainerStyle={styles.inputBox}
                  inputStyle={styles.inputText}
                />
              </View>
              
              <Text style={styles.inputLabel}>
                {t('CompanyCompanyProfileScreen', 'confirmPassword')}
              </Text>
              <View style={styles.passwordInputContainer}>
                <Input
                  value={passwordData.confirmPassword}
                  onChangeText={(value) => handlePasswordChange('confirmPassword', value)}
                  placeholder={t('CompanyCompanyProfileScreen', 'confirmNewPassword')}
                  placeholderTextColor={theme.colors.textLight}
                  secureTextEntry={!showPassword}
                  errorMessage={passwordError}
                  containerStyle={styles.passwordInput}
                  inputContainerStyle={styles.inputBox}
                  inputStyle={styles.inputText}
                />
              </View>
              
              <View style={styles.passwordButtonsContainer}>
                <AppButton
                  title={t('CompanyCompanyProfileScreen', 'cancel')}
                  variant="outline"
                  style={styles.passwordButtonContainer}
                  onPress={() => {
                    setPasswordData({ password: '', confirmPassword: '' });
                    setPasswordError('');
                    setIsChangingPassword(false);
                  }}
                />
                <AppButton
                  title={t('CompanyCompanyProfileScreen', 'updatePassword')}
                  style={styles.passwordButtonContainer}
                  onPress={confirmPasswordChange}
                />
              </View>
            </View>
          </>
        )}
      </Card>

      {/* Delete Account Button */}
      <Card containerStyle={styles.dangerCard}>
        <Text style={styles.dangerTitle}>
          {t('CompanyCompanyProfileScreen', 'dangerZone')}
        </Text>
        <Divider style={styles.divider} />
        <Text style={styles.dangerText}>
          {t('CompanyCompanyProfileScreen', 'deleteAccountWarning')}
        </Text>
        <AppButton
          title={t('CompanyCompanyProfileScreen', 'deleteAccount')}
          variant="danger"
          icon={<Icon name="trash-outline" type="ionicon" color={theme.colors.textWhite} size={theme.spacing.xl} />}
          fullWidth
          onPress={handleDeleteAccount}
        />
      </Card>

      {/* Password Change Confirmation Overlay */}
      <Overlay
        isVisible={passwordConfirmVisible}
        onBackdropPress={() => setPasswordConfirmVisible(false)}
        overlayStyle={styles.overlay}
      >
        <Text style={styles.overlayTitle}>
          {t('CompanyCompanyProfileScreen', 'changePasswordTitle')}
        </Text>
        <Text style={styles.overlayText}>
          {t('CompanyCompanyProfileScreen', 'changePasswordConfirmation')}
        </Text>
        <View style={styles.overlayButtons}>
          <Button
            title={t('CompanyCompanyProfileScreen', 'cancel')}
            type="outline"
            buttonStyle={styles.cancelButton}
            containerStyle={styles.overlayButtonContainer}
            onPress={() => setPasswordConfirmVisible(false)}
          />
          <Button
            title={passwordChangeLoading ? t('CompanyCompanyProfileScreen', 'updating') : t('CompanyCompanyProfileScreen', 'confirm')}
            buttonStyle={styles.saveButton}
            containerStyle={styles.overlayButtonContainer}
            onPress={updatePassword}
            disabled={passwordChangeLoading}
            loading={passwordChangeLoading}
          />
        </View>
      </Overlay>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: theme.borderRadius.lg,
    marginBottom: theme.spacing.lg,
    padding: theme.spacing.lg,
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
    backgroundColor: theme.colors.backgroundWhite,
    ...theme.shadows.md,
  },
  sectionTitle: {
    fontSize: theme.typography.h4.fontSize,
    fontWeight: theme.typography.h4.fontWeight,
    marginBottom: theme.spacing.md,
    color: theme.colors.text,
  },
  divider: {
    marginBottom: theme.spacing.lg,
    backgroundColor: theme.colors.borderLight,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: theme.colors.backgroundGray,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.sm,
  },
  infoTextContainer: {
    marginLeft: theme.spacing.md,
    flex: 1,
  },
  label: {
    fontSize: theme.responsiveTypography.fontSize.xs,
    fontWeight: theme.typography.fontWeight.medium,
    color: theme.colors.textSecondary,
    textTransform: 'uppercase',
  },
  value: {
    fontSize: theme.responsiveTypography.fontSize.md,
    fontWeight: theme.typography.fontWeight.semibold,
    color: theme.colors.text,
    marginTop: 2,
  },
  linkValue: {
    fontSize: theme.responsiveTypography.fontSize.md,
    color: theme.colors.primary,
    textDecorationLine: 'underline',
    marginTop: 2,
  },
  dangerCard: {
    borderRadius: theme.borderRadius.lg,
    marginBottom: theme.spacing.lg,
    padding: theme.spacing.lg,
    borderColor: theme.colors.errorLight,
    borderWidth: 1,
    backgroundColor: theme.colors.backgroundWhite,
    ...theme.shadows.md,
  },
  dangerTitle: {
    fontSize: theme.typography.dangerTitle.fontSize,
    fontWeight: theme.typography.dangerTitle.fontWeight,
    color: theme.typography.dangerTitle.color,
    marginBottom: theme.typography.dangerTitle.marginBottom,
  },
  dangerText: {
    marginBottom: theme.spacing.lg,
    color: theme.colors.dangerText,
    fontSize: theme.typography.fontSize.md,
  },
  deleteButton: {
    backgroundColor: theme.colors.error,
    borderRadius: theme.borderRadius.md,
  },
  buttonIcon: {
    marginRight: theme.spacing.md,
  },
  securityButton: {
    backgroundColor: theme.colors.primary,
    borderRadius: theme.borderRadius.md,
  },
  inputContainer: {
    marginBottom: theme.spacing.sm,
  },
  inputLabel: {
    fontSize: theme.responsiveTypography.fontSize.sm,
    fontWeight: theme.typography.fontWeight.medium,
    color: theme.colors.textSecondary,
    marginBottom: theme.spacing.xs,
  },
  passwordInputContainer: {
    marginBottom: theme.spacing.sm,
  },
  passwordInput: {
    paddingHorizontal: 0,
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
  passwordButtonsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: theme.spacing.md,
    gap: theme.spacing.md,
  },
  passwordButtonContainer: {
    flex: 1,
  },
  saveButton: {
    backgroundColor: theme.colors.success,
    borderRadius: theme.borderRadius.md,
  },
  cancelButton: {
    borderColor: theme.colors.textSecondary,
    borderRadius: theme.borderRadius.md,
  },
  overlay: {
    width: theme.components.overlay.widthPercentage * 100 + '%',
    padding: theme.components.overlay.padding,
    borderRadius: theme.components.overlay.borderRadius,
    backgroundColor: theme.colors.backgroundWhite,
  },
  overlayTitle: {
    fontSize: theme.typography.overlayTitle.fontSize,
    fontWeight: theme.typography.overlayTitle.fontWeight,
    marginBottom: theme.typography.overlayTitle.marginBottom,
    textAlign: theme.typography.overlayTitle.textAlign,
    color: theme.typography.overlayTitle.color,
  },
  overlayText: {
    fontSize: theme.typography.overlayText.fontSize,
    marginBottom: theme.typography.overlayText.marginBottom,
    textAlign: theme.typography.overlayText.textAlign,
    color: theme.typography.overlayText.color,
  },
  overlayButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: theme.spacing.md,
  },
  overlayButtonContainer: {
    flex: 1,
  },
});
export default CompanyCompanyProfileScreen;
