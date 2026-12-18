import React, { useState, useEffect } from 'react';
import { View, StyleSheet, KeyboardAvoidingView, Platform, TouchableOpacity } from 'react-native';
import { Text, Card, Button, Divider, Icon, Input, Overlay } from 'react-native-elements';
import { Dropdown } from 'react-native-element-dropdown';
import supabase from '../config/supabase';
import { MESSAGING_APPS } from '../config/CONSTANTS';
import { checkUserRole, getCurrentUser, signOut } from '../utils/auth';
import { validPhoneNumber, validPasswordSignup } from '../utils/validation';
import { showAlert } from "../components/ShowAlert";
import { theme, responsive } from '../styles/theme';
import { useTranslation } from "../config/localization";
import { ScreenContainer, ScreenHeader, AppButton, LoadingState, ProfileHero, Pill } from '../components/ui';
export default function AgentAgentProfileScreen({ navigation }) {
  const { t,language } = useTranslation();
  const [loading, setLoading] = useState(true);
  const [profileData, setProfileData] = useState(null);
  const [editMode, setEditMode] = useState(false);
  const [phoneNumber, setPhoneNumber] = useState('');
  const [messagingApp, setMessagingApp] = useState('');
  const [phoneError, setPhoneError] = useState('');
  const [offerStats, setOfferStats] = useState(null);
  const [deleteConfirmVisible, setDeleteConfirmVisible] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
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
    const checkPermission = async () => {
      const isAgent = await checkUserRole('agent');
      if (!isAgent) {
        showAlert(t('AgentAgentProfileScreen', 'error'), t('AgentAgentProfileScreen', 'accessDenied'));
        navigation.goBack();
        return;
      }
      
      fetchAgentProfile();
      fetchOfferStats();
    };
    
    checkPermission();
  }, []);

  const fetchAgentProfile = async () => {
    try {
      setLoading(true);
      
      const user = await getCurrentUser();
      if (!user) {
        showAlert(t('AgentAgentProfileScreen', 'error'), t('AgentAgentProfileScreen', 'userNotFound'));
        await signOut(navigation);
        return;
      }
      
      const { data, error } = await supabase
        .from('agents')
        .select(`
          id,
          first_name,
          second_name,
          phone_number,
          messaging_app,
          agent_country,
          countries(country_name),
          permitted_to_work,
          company_id
        `)
        .eq('user_id', user.id)
        .single();
      
      if (error) throw error;
      
      setProfileData(data);
      setPhoneNumber(data.phone_number || '');
      setMessagingApp(data.messaging_app || '');
    } catch (error) {
      console.error('Error fetching agent profile:', error.message);
       showAlert(
      t('AgentAgentProfileScreen', 'error'), 
      t('AgentAgentProfileScreen', 'failedToLoadProfile'),
      [
        { text: t('AgentAgentProfileScreen', 'tryAgain'), onPress: () => {
            setTimeout(() => fetchAgentProfile(), 100);
             }  },
        { text: t('AgentAgentProfileScreen', 'cancel'), style: 'cancel' }
      ]
    );
     return; 
    } finally {
      setLoading(false);
    }
  };

  const fetchOfferStats = async () => {
    try {
      const user = await getCurrentUser();
      if (!user) return;
      
      const { data, error } = await supabase
        .from('agents')
        .select(`id, company_id,
          permitted_to_work, first_name, second_name,
          countries(country_name)`)
        .eq('user_id', user.id)
        .single();
      
      if (error || !data) throw error;
      
      const agentId = data.id;
      
      // Get offer statistics
      const { data: stats, error: statsError } = await supabase
        .rpc('get_agent_offers_summary', { company: data.company_id, agent: agentId });
      
      if (statsError) throw statsError;
      
      setOfferStats(stats[0]);
    } catch (error) {
      console.error('Error fetching offer stats:', error.message);
    }
  };
  const handlePasswordChange = (field, value) => {
  setPasswordData(prev => ({ ...prev, [field]: value }));
  setPasswordError('');
};

const confirmPasswordChange = () => {
  // Validate passwords
  if (passwordData.password !== passwordData.confirmPassword) {
    setPasswordError(t('AgentAgentProfileScreen', 'passwordsDoNotMatch'));
    return;
  }

  if (!validPasswordSignup(passwordData.password)) {
    setPasswordError(t('AgentAgentProfileScreen', 'passwordRequirements'));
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
    showAlert(t('AgentAgentProfileScreen', 'success'), t('AgentAgentProfileScreen', 'passwordUpdatedSuccessfully'));
  } catch (error) {
    console.error('Error updating password:', error.message);
    showAlert(t('AgentAgentProfileScreen', 'error'), t('AgentAgentProfileScreen', 'failedToUpdatePassword'));
  } finally {
    setPasswordChangeLoading(false);
  }
};
  const handleSaveChanges = async () => {
    try {
      // Validate phone number
      if (!validPhoneNumber(phoneNumber)) {
        setPhoneError(t('AgentAgentProfileScreen', 'enterValidPhoneNumber'));
        return;
      }
      
      setPhoneError('');
      
      const user = await getCurrentUser();
      if (!user) {
        showAlert(t('AgentAgentProfileScreen', 'error'), t('AgentAgentProfileScreen', 'userNotFound'));
        await signOut(navigation);
        return;
      }
      
      const { error } = await supabase
        .from('agents')
        .update({
          phone_number: phoneNumber,
          messaging_app: messagingApp
        })
        .eq('user_id', user.id);
      
      if (error) throw error;
      
      showAlert(t('AgentAgentProfileScreen', 'success'), t('AgentAgentProfileScreen', 'profileUpdatedSuccessfully'));
      setEditMode(false);
      fetchAgentProfile();
    } catch (error) {
      console.error('Error updating profile:', error.message);
      showAlert(t('AgentAgentProfileScreen', 'error'), t('AgentAgentProfileScreen', 'failedToUpdateProfile'));
    }
  };

  const handleDeleteAccount = async () => {
    setDeleteConfirmVisible(true);
  };

  const confirmDeleteAccount = async () => {
    try {
      setDeleteLoading(true);
      
      const user = await getCurrentUser();
      if (!user) {
        showAlert(t('AgentAgentProfileScreen', 'error'), t('AgentAgentProfileScreen', 'userNotFound'));
        await signOut(navigation);
        return;
      }
      
      // Check if agent is permitted to work
      if (profileData && profileData.permitted_to_work === false) {
        showAlert(
          t('AgentAgentProfileScreen', 'cannotDeleteAccount'),
          t('AgentAgentProfileScreen', 'accountSuspendedDeleteError')
        );
        setDeleteConfirmVisible(false);
        setDeleteLoading(false);
        return;
      }
      
      // Delete agent record
      const { error: deleteError } = await supabase
        .from('agents')
        .delete()
        .eq('user_id', user.id);
      
      if (deleteError) throw deleteError;
      
      showAlert(
        t('AgentAgentProfileScreen', 'accountDeleted'),
        t('AgentAgentProfileScreen', 'accountDeletedSuccessfully'),
        [{ text: t('AgentAgentProfileScreen', 'ok'), onPress: () => signOut(navigation) }]
      );
    } catch (error) {
      console.error('Error deleting account:', error.message);
      showAlert(t('AgentAgentProfileScreen', 'error'), t('AgentAgentProfileScreen', 'failedToDeleteAccount'));
    } finally {
      setDeleteLoading(false);
      setDeleteConfirmVisible(false);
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
        <ScreenHeader
          title={t('AgentAgentProfileScreen', 'agentProfile')}
          right={
            <TouchableOpacity
              style={styles.headerAction}
              onPress={() => {
                if (!editMode) {
                  setEditMode(true);
                } else {
                  setEditMode(false);
                  setPhoneNumber(profileData.phone_number || '');
                  setMessagingApp(profileData.messaging_app || '');
                  setPhoneError('');
                }
              }}
              accessibilityLabel={editMode ? t('AgentAgentProfileScreen', 'cancel') : t('AgentAgentProfileScreen', 'editProfile')}
            >
              <Icon
                name={editMode ? 'times' : 'pencil-alt'}
                type="font-awesome-5"
                solid
                size={responsive(16)}
                color={editMode ? theme.colors.error : theme.colors.primary}
              />
            </TouchableOpacity>
          }
        />
        <Card containerStyle={styles.card}>
          <ProfileHero
            icon="person-outline"
            title={`${profileData?.first_name || ''} ${profileData?.second_name || ''}`.trim() || t('AgentAgentProfileScreen', 'agentProfile')}
            subtitle={profileData?.countries?.country_name || t('AgentAgentProfileScreen', 'notSpecified')}
            badge={
              <Pill
                label={profileData?.permitted_to_work ? t('AgentAgentProfileScreen', 'active') : t('AgentAgentProfileScreen', 'suspended')}
                tone={profileData?.permitted_to_work ? 'success' : 'danger'}
              />
            }
          />
          {/* Personal Information */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t('AgentAgentProfileScreen', 'personalInformation')}</Text>
            
            <View style={styles.infoRow}>
              <Text style={styles.label}>{t('AgentAgentProfileScreen', 'firstName')}:</Text>
              <Text style={styles.value}>{profileData?.first_name}</Text>
            </View>
            
            <View style={styles.infoRow}>
              <Text style={styles.label}>{t('AgentAgentProfileScreen', 'lastName')}:</Text>
              <Text style={styles.value}>{profileData?.second_name}</Text>
            </View>
            
            <View style={styles.infoRow}>
              <Text style={styles.label}>{t('AgentAgentProfileScreen', 'location')}:</Text>
              <Text style={styles.value}>{profileData?.countries?.country_name || t('AgentAgentProfileScreen', 'notSpecified')}</Text>
            </View>
            
            <View style={styles.infoRow}>
              <Text style={styles.label}>{t('AgentAgentProfileScreen', 'accountStatus')}:</Text>
              <View style={styles.statusContainer}>
               <Icon
                   name={profileData?.permitted_to_work ? 'check-circle' : 'times-circle'}
                   type="font-awesome-5"
                   solid
                  color={profileData?.permitted_to_work ? theme.colors.success : theme.colors.error}
                  size={theme.responsiveComponents.icon.small}
                  style={styles.statusIcon}
             />
               <Text style={[
                  styles.statusText,
                  { color: profileData?.permitted_to_work ? theme.colors.success : theme.colors.error }
               ]}>
                  {profileData?.permitted_to_work ? t('AgentAgentProfileScreen', 'active') : t('AgentAgentProfileScreen', 'suspended')}
                </Text>
              </View>
            </View>
          </View>
          
          <Divider style={styles.divider} />
          
          {/* Contact Information */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t('AgentAgentProfileScreen', 'contactInformation')}</Text>
            
            {!editMode ? (
              <>
                <View style={styles.infoRow}>
                  <Text style={styles.label}>{t('AgentAgentProfileScreen', 'phoneNumber')}:</Text>
                  <Text style={styles.value}>{profileData?.phone_number}</Text>
                </View>
                
                <View style={styles.infoRow}>
                  <Text style={styles.label}>{t('AgentAgentProfileScreen', 'messagingApp')}:</Text>
                  <Text style={styles.value}>{profileData?.messaging_app || t('AgentAgentProfileScreen', 'notSpecified')}</Text>
                </View>
              </>
            ) : (
              <>
                <Input
                  label={t('AgentAgentProfileScreen', 'phoneNumber')}
                  value={phoneNumber}
                  onChangeText={setPhoneNumber}
                  errorMessage={phoneError}
                  keyboardType="phone-pad"
                  placeholderTextColor={theme.colors.textLight}
                  containerStyle={styles.inputContainer}
                  inputContainerStyle={styles.inputBox}
                  inputStyle={styles.inputText}
                  labelStyle={styles.inputLabel}
                />
                
                <Text style={styles.dropdownLabel}>{t('AgentAgentProfileScreen', 'messagingApp')}</Text>
                <View style={styles.dropdownContainer}>
                  <Dropdown
                    style={styles.dropdown}
                    data={MESSAGING_APPS.map(app => ({ label: app, value: app }))}
                    labelField="label"
                    valueField="value"
                    value={messagingApp}
                    onChange={item => setMessagingApp(item.value)}
                    placeholder={t('AgentAgentProfileScreen', 'selectMessagingApp')}
                    placeholderStyle={styles.placeholderStyle}
                    selectedTextStyle={styles.selectedTextStyle}
                  />
                </View>
                
                <AppButton
                  title={t('AgentAgentProfileScreen', 'saveChanges')}
                  onPress={handleSaveChanges}
                  fullWidth
                  style={styles.buttonContainer}
                />
              </>
            )}
          </View>
          <Divider style={styles.divider} />

{/* Password Section */}
<View style={styles.section}>
  <Text style={styles.sectionTitle}>{t('AgentAgentProfileScreen', 'security')}</Text>
  
  {!isChangingPassword ? (
     <AppButton
         title={t('AgentAgentProfileScreen', 'changePassword')}
         icon={<Icon name="lock" type="font-awesome-5" color={theme.colors.primary} size={theme.responsiveComponents.icon.medium} />}
         variant="outline"
         fullWidth
         onPress={() => setIsChangingPassword(true)}
        />
  ) : (
    <>
      <Input
        label={t('AgentAgentProfileScreen', 'newPassword')}
        value={passwordData.password}
        onChangeText={(value) => handlePasswordChange('password', value)}
        placeholder={t('AgentAgentProfileScreen', 'enterNewPassword')}
        placeholderTextColor={theme.colors.textLight}
        secureTextEntry={!showPassword}
        rightIcon={
          <Icon
            name={showPassword ? 'eye-off' : 'eye'}
            type="ionicon"
            color={theme.colors.textSecondary}
            onPress={() => setShowPassword(!showPassword)}
          />
        }
        containerStyle={styles.inputContainer}
        inputContainerStyle={styles.inputBox}
        inputStyle={styles.inputText}
        labelStyle={styles.inputLabel}
      />
      
      <Input
        label={t('AgentAgentProfileScreen', 'confirmPassword')}
        value={passwordData.confirmPassword}
        onChangeText={(value) => handlePasswordChange('confirmPassword', value)}
        placeholder={t('AgentAgentProfileScreen', 'confirmNewPassword')}
        placeholderTextColor={theme.colors.textLight}
        secureTextEntry={!showPassword}
        errorMessage={passwordError}
        containerStyle={styles.inputContainer}
        inputContainerStyle={styles.inputBox}
        inputStyle={styles.inputText}
        labelStyle={styles.inputLabel}
      />
      
      <View style={styles.passwordButtonsContainer}>
        <AppButton
          title={t('AgentAgentProfileScreen', 'cancel')}
          variant="outline"
          style={styles.passwordButtonContainer}
          onPress={() => {
            setPasswordData({ password: '', confirmPassword: '' });
            setPasswordError('');
            setIsChangingPassword(false);
          }}
        />
        <AppButton
          title={t('AgentAgentProfileScreen', 'updatePassword')}
          style={styles.passwordButtonContainer}
          onPress={confirmPasswordChange}
        />
      </View>
    </>
  )}
</View>
          {offerStats && (
            <>
              <Divider style={styles.divider} />
              
              {/* Offer Statistics */}
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>{t('AgentAgentProfileScreen', 'offerStatistics')}</Text>
                
                <View style={styles.statsContainer}>
                  <View style={styles.statItem}>
                    <Text style={styles.statValue}>{offerStats.total_offers || 0}</Text>
                    <Text style={styles.statLabel}>{t('CompanyAgentProfileScreen', 'totalOffers')}</Text>
                  </View>
                  
                  <View style={styles.statItem}>
                    <Text style={[styles.statValue, { color: theme.colors.success  }]}>{offerStats.accepted_offers || 0}</Text>
                    <Text style={styles.statLabel}>{t('CompanyAgentProfileScreen', 'accepted')}</Text>
                  </View>
                  
                  <View style={styles.statItem}>
                    <Text style={[styles.statValue, { color: theme.colors.error  }]}>{offerStats.rejected_offers || 0}</Text>
                    <Text style={styles.statLabel}>{t('CompanyAgentProfileScreen', 'rejected')}</Text>
                  </View>
                  <View style={styles.statItem}>
  <Text style={[styles.statValue, { color: theme.colors.accent }]}>{offerStats.contacted_offers || 0}</Text>
  <Text style={styles.statLabel}>{t('AdminCompanyProfileScreen', 'contacted')}</Text>
</View>
                  <View style={styles.statItem}>
                    <Text style={[styles.statValue, { color: theme.colors.info}]}>{offerStats.viewed_offers || 0}</Text>
                    <Text style={styles.statLabel}>{t('CompanyAgentProfileScreen', 'viewed')}</Text>
                  </View>
                  
                  <View style={styles.statItem}>
                    <Text style={[styles.statValue, { color: theme.colors.warning }]}>{offerStats.not_viewed_offers || 0}</Text>
                    <Text style={styles.statLabel}>{t('CompanyAgentProfileScreen', 'notViewed')}</Text>
                  </View>
                </View>
              </View>
            </>
          )}
          
          <Divider style={styles.divider} />
          
          {/* Account Actions */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t('AgentAgentProfileScreen', 'accountActions')}</Text>
            
            <AppButton
              title={t('AgentAgentProfileScreen', 'deleteAccount')}
              variant="danger"
              fullWidth
              style={styles.buttonContainer}
              onPress={handleDeleteAccount}
            />
          </View>
        </Card>
      </ScreenContainer>
      {/* Password Change Confirmation Overlay */}
<Overlay
  isVisible={passwordConfirmVisible}
  onBackdropPress={() => setPasswordConfirmVisible(false)}
  overlayStyle={styles.overlay}
>
  <Text style={styles.overlayTitle}>{t('AgentAgentProfileScreen', 'changePasswordConfirmTitle')}</Text>
  <Text style={styles.overlayText}>
    {t('AgentAgentProfileScreen', 'changePasswordConfirmMessage')}
  </Text>
  <View style={styles.overlayButtons}>
    <Button
      title={t('AgentAgentProfileScreen', 'cancel')}
      type="outline"
      buttonStyle={styles.cancelButton}
      containerStyle={styles.overlayButtonContainer}
      onPress={() => setPasswordConfirmVisible(false)}
    />
    <Button
      title={passwordChangeLoading ? t('AgentAgentProfileScreen', 'updating') : t('AgentAgentProfileScreen', 'confirm')}
      buttonStyle={styles.saveButton}
      containerStyle={styles.overlayButtonContainer}
      onPress={updatePassword}
      disabled={passwordChangeLoading}
      loading={passwordChangeLoading}
    />
  </View>
</Overlay>
      {/* Delete Confirmation Overlay */}
      <Overlay
        isVisible={deleteConfirmVisible}
        onBackdropPress={() => setDeleteConfirmVisible(false)}
        overlayStyle={styles.overlay}
      >
        <Text style={styles.overlayTitle}>{t('AgentAgentProfileScreen', 'deleteAccountConfirmTitle')}</Text>
        <Text style={styles.overlayText}>
          {t('AgentAgentProfileScreen', 'deleteAccountConfirmMessage')}
        </Text>
        <View style={styles.overlayButtons}>
          <Button
            title={t('AgentAgentProfileScreen', 'cancel')}
            type="outline"
            buttonStyle={styles.cancelButton}
            containerStyle={styles.overlayButtonContainer}
            onPress={() => setDeleteConfirmVisible(false)}
          />
          <Button
            title={deleteLoading ? t('AgentAgentProfileScreen', 'deleting') : t('AgentAgentProfileScreen', 'delete')}
            buttonStyle={styles.confirmDeleteButton}
            containerStyle={styles.overlayButtonContainer}
            onPress={confirmDeleteAccount}
            disabled={deleteLoading}
            loading={deleteLoading}
          />
        </View>
      </Overlay>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  card: {
    borderRadius: theme.borderRadius.lg,
    marginBottom: theme.spacing.lg,
    padding: theme.spacing.lg,
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
    ...theme.shadows.md,
  },
  headerAction: {
    width: 40,
    height: 40,
    borderRadius: theme.borderRadius.round,
    backgroundColor: theme.colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  divider: {
    marginVertical: theme.spacing.lg,
    backgroundColor: theme.colors.borderLight,
  },
  section: {
    marginBottom: theme.spacing.md,
  },
  sectionTitle: {
    fontSize: theme.responsiveTypography.fontSize.lg,
    fontWeight: theme.typography.fontWeight.bold,
    marginBottom: theme.spacing.md,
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
  label: {
    fontSize: theme.responsiveTypography.fontSize.xs,
    color: theme.colors.textSecondary,
    fontWeight: theme.typography.fontWeight.medium,
    textTransform: 'uppercase',
  },
  value: {
    fontSize: theme.responsiveTypography.fontSize.md,
    fontWeight: theme.typography.fontWeight.semibold,
    color: theme.colors.text,
  },
  statusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusIcon: {
    marginRight: theme.spacing.xs,
  },
  statusText: {
    fontSize: theme.responsiveTypography.fontSize.md,
    fontWeight: theme.typography.fontWeight.semibold,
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
  dropdownLabel: {
    fontSize: theme.responsiveTypography.fontSize.sm,
    color: theme.colors.textSecondary,
    marginBottom: theme.spacing.xs,
    fontWeight: theme.typography.fontWeight.medium,
  },
  dropdownContainer: {
    marginBottom: theme.spacing.lg,
  },
  dropdown: {
    height: theme.responsiveComponents.input.height,
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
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
  saveButton: {
    backgroundColor: theme.colors.primary,
  },
  buttonContainer: {
    width: '100%',
    marginTop: theme.spacing.sm,
    marginBottom: theme.spacing.sm,
  },
  statsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.sm,
  },
  statItem: {
    flexGrow: 1,
    flexBasis: '28%',
    alignItems: 'center',
    paddingVertical: theme.spacing.md,
    paddingHorizontal: theme.spacing.sm,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.backgroundGray,
  },
  statValue: {
    fontSize: theme.responsiveTypography.statValue.fontSize,
    fontWeight: theme.responsiveTypography.statValue.fontWeight,
    color: theme.responsiveTypography.statValue.color,
  },
  statLabel: {
    fontSize: theme.responsiveTypography.statLabel.fontSize,
    color: theme.responsiveTypography.statLabel.color,
    textAlign: 'center',
  },
  deleteButton: {
    borderColor: theme.colors.error,
  },
  deleteButtonText: {
    color: theme.colors.error,
  },
  overlay: {
    borderRadius: theme.responsiveComponents.overlay.borderRadius,
    padding: theme.responsiveComponents.overlay.padding,
    width: '80%',
  },
  overlayTitle: {
    fontSize: theme.responsiveTypography.fontSize.xl,
    fontWeight: theme.typography.fontWeight.bold,
    textAlign: 'center',
    marginBottom: theme.spacing.lg,
    color: theme.colors.text,
  },
  overlayText: {
    fontSize: theme.responsiveTypography.fontSize.md,
    textAlign: 'center',
    marginBottom: theme.spacing.xl,
    color: theme.colors.text,
  },
  overlayButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  cancelButton: {
    borderColor: theme.colors.primary,
  },
  confirmDeleteButton: {
    backgroundColor: theme.colors.error,
  },
  overlayButtonContainer: {
    width: '48%',
  },
  securityButton: {
    borderColor: theme.colors.primary,
  },
  passwordButtonsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: theme.spacing.lg,
    gap: theme.spacing.sm,
  },
  passwordButtonContainer: {
    flex: 1,
  },
});
