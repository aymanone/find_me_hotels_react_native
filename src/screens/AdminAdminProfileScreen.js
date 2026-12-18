import React, { useState, useEffect } from 'react';
import { View, StyleSheet, KeyboardAvoidingView, Platform, TouchableOpacity } from 'react-native';
import { Text, Input, Icon, Card, Divider } from 'react-native-elements';
import supabase from '../config/supabase';
import { checkUserRole, getCurrentUser, signOut } from '../utils/auth';
import { validPasswordSignup } from '../utils/validation';
import { showAlert } from "../components/ShowAlert";
import { theme } from '../styles/theme';
import { useTranslation } from '../config/localization';
import { ScreenContainer, ScreenHeader, AppButton, LoadingState, EmptyState, ProfileHero, Pill } from '../components/ui';

export default function AdminAdminProfileScreen({ navigation }) {
  const { t,language } = useTranslation();
  const [loading, setLoading] = useState(true);
  const [admin, setAdmin] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    loadAdminProfile();
  }, []);

  const loadAdminProfile = async () => {
    setLoading(true);
    setError(null);
    
    try {
      // Check if user is admin
      const isAdmin = await checkUserRole("admin");
      
      if (!isAdmin) {
        setError(t('AdminAdminProfileScreen', 'accessDenied'));
        setLoading(false);
        return;
      }
      
      // Fetch admin details
       const user = await getCurrentUser();
      if (!user) {
        showAlert(t('AdminAdminProfileScreen', 'error'), t('AdminAdminProfileScreen', 'userNotFound'));
        await signOut(navigation);
        return;
      }
      const { data, error } = await supabase
        .from('admins')
        .select('*')
        .eq('user_id', user.id)
        .single();
      
      if (error) throw error;
      
      if (data) {
        setAdmin(data);
      } else {
        setError(t('AdminAdminProfileScreen', 'profileNotFound'));
      }
    } catch (err) {
      console.error('Error loading admin profile:', err);
      setError(t('AdminAdminProfileScreen', 'loadError'));
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordChange = async () => {
    // Validate passwords
    if (!newPassword || !confirmPassword) {
      showAlert(t('AdminAdminProfileScreen', 'error'), t('AdminAdminProfileScreen', 'passwordFieldsRequired'));
      return;
    }

    if (newPassword !== confirmPassword) {
      showAlert(t('AdminAdminProfileScreen', 'error'), t('AdminAdminProfileScreen', 'passwordsDoNotMatch'));
      return;
    }

    if (!validPasswordSignup(newPassword)) {
      showAlert(t('AdminAdminProfileScreen', 'error'), t('AdminAdminProfileScreen', 'passwordRequirements'));
      return;
    }

    setUpdating(true);
    
    try {
         const user = await getCurrentUser();
        if (!user) {
          showAlert(t('AdminAdminProfileScreen', 'error'), t('AdminAdminProfileScreen', 'userNotFound'));
          await signOut(navigation);
          return;
        }
      const { error } = await supabase.auth.updateUser({
        password: newPassword
      });
      
      if (error) throw error;
      
      showAlert(t('AdminAdminProfileScreen', 'success'), t('AdminAdminProfileScreen', 'passwordUpdateSuccess'));
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      console.error('Error updating password:', err);
      showAlert(t('AdminAdminProfileScreen', 'error'), t('AdminAdminProfileScreen', 'passwordUpdateError'));
    } finally {
      setUpdating(false);
    }
  };

  if (loading) {
    return (
      <ScreenContainer>
        <LoadingState />
      </ScreenContainer>
    );
  }

  if (error) {
    return (
      <ScreenContainer>
        <EmptyState
          icon="alert-circle-outline"
          iconColor={theme.colors.error}
          title={error}
          action={
            <View style={styles.errorActions}>
              <AppButton
                title={t('AdminAdminProfileScreen', 'reload')}
                onPress={loadAdminProfile}
                fullWidth
              />
              <AppButton
                title={t('AdminAdminProfileScreen', 'goBack')}
                onPress={() => navigation.goBack()}
                variant="outline"
                fullWidth
              />
            </View>
          }
        />
      </ScreenContainer>
    );
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      <ScreenContainer scroll maxWidth={760}>
        <ScreenHeader title={t('AdminAdminProfileScreen', 'adminProfile')} />
        <Card containerStyle={styles.card}>
          <ProfileHero
            icon="shield-checkmark-outline"
            title={`${admin.first_name || ''} ${admin.second_name || ''}`.trim() || t('AdminAdminProfileScreen', 'adminProfile')}
            subtitle={admin.admin_email}
            badge={
              <Pill
                label={admin.permitted_to_work ? t('AdminAdminProfileScreen', 'permittedToWork') : t('AdminAdminProfileScreen', 'notPermittedToWork')}
                tone={admin.permitted_to_work ? 'success' : 'danger'}
              />
            }
          />
          <Text style={styles.sectionTitle}>{t('AdminAdminProfileScreen', 'personalInformation')}</Text>
          
          <View style={styles.infoRow}>
            <Text style={styles.label}>{t('AdminAdminProfileScreen', 'firstName')}</Text>
            <Text style={styles.value}>{admin.first_name}</Text>
          </View>
          
          <View style={styles.infoRow}>
            <Text style={styles.label}>{t('AdminAdminProfileScreen', 'lastName')}</Text>
            <Text style={styles.value}>{admin.second_name}</Text>
          </View>
          
          <View style={styles.infoRow}>
            <Text style={styles.label}>{t('AdminAdminProfileScreen', 'email')}</Text>
            <Text style={styles.value}>{admin.admin_email}</Text>
          </View>
          
          <View style={styles.infoRow}>
            <Text style={styles.label}>{t('AdminAdminProfileScreen', 'permissionStatus')}</Text>
            <View style={styles.statusContainer}>
              <View style={[
                styles.statusIndicator, 
                admin.permitted_to_work ? styles.statusActive : styles.statusInactive
              ]} />
              <Text style={styles.value}>
                {admin.permitted_to_work ? t('AdminAdminProfileScreen', 'permittedToWork') : t('AdminAdminProfileScreen', 'notPermittedToWork')}
              </Text>
            </View>
          </View>
        </Card>

        <Card containerStyle={styles.card}>
          <Text style={styles.sectionTitle}>{t('AdminAdminProfileScreen', 'changePassword')}</Text>
          <Divider style={styles.divider} />
          
          <Input
            placeholder={t('AdminAdminProfileScreen', 'newPassword')}
            value={newPassword}
            onChangeText={setNewPassword}
            secureTextEntry={!showPassword}
            placeholderTextColor={theme.colors.textLight}
            containerStyle={styles.inputContainer}
            inputContainerStyle={styles.inputBox}
            inputStyle={styles.inputText}
            rightIcon={
              <TouchableOpacity onPress={() => setShowPassword(!showPassword)}>
                <Icon 
                  name={showPassword ? 'eye-off-outline' : 'eye-outline'} 
                  type="ionicon" 
                  color={theme.colors.textSecondary}
                />
              </TouchableOpacity>
            }
          />
          
          <Input
            placeholder={t('AdminAdminProfileScreen', 'confirmPassword')}
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            secureTextEntry={!showPassword}
            placeholderTextColor={theme.colors.textLight}
            containerStyle={styles.inputContainer}
            inputContainerStyle={styles.inputBox}
            inputStyle={styles.inputText}
          />
          
          <AppButton
            title={t('AdminAdminProfileScreen', 'updatePassword')}
            onPress={handlePasswordChange}
            loading={updating}
            fullWidth
            style={styles.buttonContainer}
          />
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
  card: {
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.lg,
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
    ...theme.shadows.md,
  },
  errorActions: {
    gap: theme.spacing.sm,
  },
  sectionTitle: {
    marginBottom: theme.spacing.md,
    fontSize: theme.typography.h4.fontSize,
    fontWeight: theme.typography.h4.fontWeight,
    color: theme.typography.h4.color,
  },
  divider: {
    backgroundColor: theme.colors.borderLight,
    marginBottom: theme.spacing.lg,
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
    fontWeight: theme.typography.fontWeight.medium,
    fontSize: theme.responsiveTypography.fontSize.xs,
    color: theme.colors.textSecondary,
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
  statusIndicator: {
    width: theme.components.statusIndicator.width,
    height: theme.components.statusIndicator.height,
    borderRadius: theme.components.statusIndicator.borderRadius,
    marginRight: theme.components.statusIndicator.marginRight,
  },
  statusActive: {
    backgroundColor: theme.colors.statusActive,
  },
  statusInactive: {
    backgroundColor: theme.colors.statusInactive,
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
  buttonContainer: {
    marginTop: theme.spacing.md,
  },
});