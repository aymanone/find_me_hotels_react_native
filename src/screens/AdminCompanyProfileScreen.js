import React, { useState, useEffect } from 'react';
import { View, StyleSheet, ScrollView, KeyboardAvoidingView, Platform, TouchableOpacity } from 'react-native';
import { Text, Card, Button, Divider, Icon, Input, Overlay, Switch } from 'react-native-elements';
import { Dropdown } from 'react-native-element-dropdown';
import supabase from '../config/supabase';
import { checkUserRole, getCurrentUser, signOut } from '../utils/auth';
import { validURL, validEmail, validPhoneNumber } from '../utils/validation';
import { showAlert } from "../components/ShowAlert";
import { theme } from '../styles/theme';
import { useTranslation } from '../config/localization';
import { ScreenContainer, ScreenHeader, AppButton, LoadingState, ProfileHero, Pill } from '../components/ui';

export default function AdminCompanyProfileScreen({ route, navigation }) {
  const { t,language } = useTranslation();
  const { companyId } = route.params;
  const [loading, setLoading] = useState(true);
  const [company, setCompany] = useState(null);
  const [countries, setCountries] = useState([]);
  const [editMode, setEditMode] = useState(false);
  const [deleteConfirmVisible, setDeleteConfirmVisible] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  
  // Form fields
  const [companyName, setCompanyName] = useState('');
  const [companyAddress, setCompanyAddress] = useState('');
  const [companyUrl, setCompanyUrl] = useState('');
  const [companyEmail, setCompanyEmail] = useState('');
  const [companyPhone, setCompanyPhone] = useState('');
  const [countryId, setCountryId] = useState(null);
  const [permittedToWork, setPermittedToWork] = useState(true);
  const [licenseNum, setLicenseNum] = useState('');
  // Validation errors
  const [urlError, setUrlError] = useState('');
  const [emailError, setEmailError] = useState('');
  const [phoneError, setPhoneError] = useState('');
  const [licenseError, setLicenseError] = useState('');
  // Agent summary stats
  const [agentsSummary, setAgentsSummary] = useState([]);
  const [summaryStats, setSummaryStats] = useState({
    totalAgents: 0,
     totalOffers: 0,  
    notViewedOffers: 0,
    viewedOffers: 0,
    rejectedOffers: 0,
    acceptedOffers: 0,
    contactedOffers:0
  });

  useEffect(() => {
    const checkPermissionAndFetchData = async () => {
      try {
        // Check if user is admin
        const isAdmin = await checkUserRole('admin');
        if (!isAdmin) {
          showAlert(t('AdminCompanyProfileScreen', 'accessDenied'), t('AdminCompanyProfileScreen', 'accessDenied'));
          navigation.goBack();
          return;
        }
        
        // Get current user
        const user = await getCurrentUser();
        if (!user) {
          showAlert(t('AdminCompanyProfileScreen', 'userNotFound'), t('AdminCompanyProfileScreen', 'userNotFound'));
          await signOut(navigation);
          return;
        }
        
        // Check if user is permitted to work
        if (user.app_metadata?.permitted_to_work === false) {
          showAlert(t('AdminCompanyProfileScreen', 'accessRestricted'), t('AdminCompanyProfileScreen', 'accessRestricted'));
          // We don't navigate away, just show the alert
        }
        
        await fetchCompanyDetails();
        await fetchCountries();
        // Don't call fetchAgentsSummary here
      } catch (error) {
        console.error('Error in initial setup:', error);
        showAlert(t('AdminCompanyProfileScreen', 'loadDataError'), t('AdminCompanyProfileScreen', 'loadDataError'));
      } finally {
        setLoading(false);
      }
    };
    
    checkPermissionAndFetchData();
  }, [companyId, navigation]);

  // Add a separate useEffect for fetching agent summary that depends on company
  useEffect(() => {
    if (company) {
      fetchAgentsSummary();
    }
  }, [company]);

  const fetchCompanyDetails = async () => {
    try {
      const { data, error } = await supabase
        .from('companies')
        .select(`
          *,
        countries:company_country(id, country_name)
        `)
        .eq('id', companyId)
        .single();
        
      if (error) throw error;
      if (!data) throw new Error('Company not found');
      
      setCompany(data);
      setCompanyName(data.company_name || '');
      setCompanyAddress(data.address || '');
      setCompanyUrl(data.url || '');
      setCompanyEmail(data.company_email || '');
      setCompanyPhone(data.phone || '');
      setCountryId(data?.countries?.id || null);
      setPermittedToWork(data.permitted_to_work);
      setLicenseNum(data.license_num || '');
    } catch (error) {
      console.error('Error fetching company details:', error);
         showAlert(
      t('AdminCompanyProfileScreen', 'loadError'), 
      t('AdminCompanyProfileScreen', 'loadError'),
      [
        { text: t('AdminCompanyProfileScreen', 'tryAgain'), onPress: () =>{
        setTimeout(() => fetchCompanyDetails(), 100);

               } 
      },
        { text: t('AdminCompanyProfileScreen', 'cancel'), style: 'cancel' }
      ]
    );
      return;
    }
  };

  const fetchCountries = async () => {
    try {
      const { data, error } = await supabase
        .from('countries')
        .select('id, country_name')
        .order('country_name');
        
      if (error) throw error;
      setCountries(data || []);
    } catch (error) {
      console.error('Error fetching countries:', error);
      showAlert(t('AdminCompanyProfileScreen', 'loadCountriesError'), t('AdminCompanyProfileScreen', 'loadCountriesError'));
    }
  };

  const fetchAgentsSummary = async () => {
    try {
      if (!company) return;
      
      // Check if company has a user_id
      if (!company.user_id) {
        console.log("Company doesn't have a user_id, can't fetch agent summary");
        // Set empty data for unsigned up companies
        setAgentsSummary([]);
        setSummaryStats({
          totalAgents: 0,
           totalOffers: 0,  
          notViewedOffers: 0,
          viewedOffers: 0,
          rejectedOffers: 0,
          acceptedOffers: 0,
          contactedOffers:0
        });
        return;
      }
      
      console.log("Fetching agent summary for company user_id:", company.user_id);
      
      const { data, error } = await supabase
        .rpc('get_agents_offers_summary', { company: company.user_id });
        
      if (error) throw error;
      
      
      
      if (data) {
        setAgentsSummary(data);
        
        // Calculate summary statistics
        const stats = {
          totalAgents: data.length,
          totalOffers: 0,
          notViewedOffers: 0,
          viewedOffers: 0,
          rejectedOffers: 0,
          acceptedOffers: 0,
          contactedOffers:0
        };
        
        data.forEach(agent => {
          stats.totalOffers += agent.total_offers || 0;
          stats.notViewedOffers += agent.not_viewed_offers || 0;
          stats.viewedOffers += agent.viewed_offers || 0;
          stats.rejectedOffers += agent.rejected_offers || 0;
          stats.acceptedOffers += agent.accepted_offers || 0;
          stats.contactedOffers += agent.contacted_offers || 0;
        });
        
        setSummaryStats(stats);
      }
    } catch (error) {
      console.error('Error fetching agents summary:', error);
      showAlert(t('AdminCompanyProfileScreen', 'loadAgentsSummaryError'), t('AdminCompanyProfileScreen', 'loadAgentsSummaryError'));
    }
  };

  const validateForm = () => {
    let isValid = true;
    
    // Reset errors
    setUrlError('');
    setEmailError('');
    setPhoneError('');
    setLicenseError(''); 
    // Validate URL if provided
    if (companyUrl && !validURL(companyUrl)) {
      setUrlError(t('AdminCompanyProfileScreen', 'validUrlError'));
      isValid = false;
    }
    
    // Validate email if provided
    if (companyEmail && !validEmail(companyEmail.trim())) {
      setEmailError(t('AdminCompanyProfileScreen', 'validEmailError'));
      isValid = false;
    }
    
    // Validate phone number if provided
    if (companyPhone && !validPhoneNumber(companyPhone)) {
      setPhoneError(t('AdminCompanyProfileScreen', 'validPhoneError'));
      isValid = false;
    }
    if (licenseNum && licenseNum.trim().length < 2) {
  setLicenseError(t('AdminCompanyProfileScreen', 'validLicenseError'));
  isValid = false;
}
    return isValid;
  };

  const handleUpdateCompany = async () => {
    try {
      // Check if user is authenticated and has permission
      const user = await getCurrentUser();
      if (!user) {
        showAlert(t('AdminCompanyProfileScreen', 'userNotFound'), t('AdminCompanyProfileScreen', 'userNotFound'));
        await signOut(navigation);
        return;
      }
      
      if (user.app_metadata?.permitted_to_work === false) {
        showAlert(t('AdminCompanyProfileScreen', 'updateDenied'), t('AdminCompanyProfileScreen', 'updateDenied'));
        return;
      }
      
      // Validate form
      if (!validateForm()) return;
      
      // Update company in database
      const { error } = await supabase
        .from('companies')
        .update({
          company_name: companyName,
          company_country: countryId,
          address: companyAddress,
          url: companyUrl,
          company_email: companyEmail.toLowerCase().trim(),
          phone: companyPhone,
          permitted_to_work: permittedToWork,
          license_num: licenseNum
        })
        .eq('id', companyId);

      if (error) throw error;

      // Update local state
      await fetchCompanyDetails();
      
      showAlert(t('AdminCompanyProfileScreen', 'updateSuccess'), t('AdminCompanyProfileScreen', 'updateSuccess'));
      setEditMode(false);
    } catch (error) {
      console.error('Error updating company:', error);
      showAlert(t('AdminCompanyProfileScreen', 'updateError'), t('AdminCompanyProfileScreen', 'updateError'));
    }
  };

  const handleDeleteCompany = async () => {
    try {
      setDeleteLoading(true);
      
      // Check if user is authenticated and has permission
      const user = await getCurrentUser();
      if (!user) {
        showAlert(t('AdminCompanyProfileScreen', 'userNotFound'), t('AdminCompanyProfileScreen', 'userNotFound'));
        await signOut(navigation);
        return;
      }
      
      if (user.app_metadata?.permitted_to_work === false) {
        showAlert(t('AdminCompanyProfileScreen', 'deleteDenied'), t('AdminCompanyProfileScreen', 'deleteDenied'));
        return;
      }

      // Delete company from database
      const { error } = await supabase
        .from('companies')
        .delete()
        .eq('id', companyId);

      if (error) throw error;

      showAlert(t('AdminCompanyProfileScreen', 'deleteSuccess'), t('AdminCompanyProfileScreen', 'deleteSuccess'));
      navigation.goBack();
    } catch (error) {
      console.error('Error deleting company:', error);
      showAlert(t('AdminCompanyProfileScreen', 'deleteError'), t('AdminCompanyProfileScreen', 'deleteError'));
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
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScreenContainer scroll maxWidth={760}>
        <ScreenHeader
          title={t('AdminCompanyProfileScreen', 'companyProfile')}
          right={!editMode && (
            <TouchableOpacity
              style={styles.headerAction}
              onPress={() => setEditMode(true)}
              accessibilityLabel={t('AdminCompanyProfileScreen', 'editCompany')}
            >
              <Icon name="pencil" type="ionicon" color={theme.colors.primary} size={18} />
            </TouchableOpacity>
          )}
        />
        {/* Company Info Card */}
        <Card containerStyle={styles.card}>
          <ProfileHero
            icon="business-outline"
            title={company?.company_name || t('AdminCompanyProfileScreen', 'companyProfile')}
            subtitle={company?.company_email || t('AdminCompanyProfileScreen', 'notSpecified')}
            badge={
              <Pill
                label={company?.permitted_to_work ? t('AdminCompanyProfileScreen', 'active') : t('AdminCompanyProfileScreen', 'inactive')}
                tone={company?.permitted_to_work ? 'success' : 'danger'}
              />
            }
          />
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>{t('AdminCompanyProfileScreen', 'companyDetails')}</Text>
          </View>
          
          <Divider style={styles.divider} />
          
          <View style={styles.infoRow}>
            <Text style={styles.label}>{t('AdminCompanyProfileScreen', 'companyName')}</Text>
            <Text style={styles.value}>{company?.company_name}</Text>
          </View>
          
          <View style={styles.infoRow}>
            <Text style={styles.label}>{t('AdminCompanyProfileScreen', 'country')}</Text>
            <Text style={styles.value}>{company?.countries?.country_name}</Text>
          </View>
          
          <View style={styles.infoRow}>
            <Text style={styles.label}>{t('AdminCompanyProfileScreen', 'headquarter')}</Text>
            <Text style={styles.value}>{company?.address || t('AdminCompanyProfileScreen', 'notSpecified')}</Text>
          </View>
          <View style={styles.infoRow}>
  <Text style={styles.label}>{t('AdminCompanyProfileScreen', 'licenseNumber')}</Text>
  <Text style={styles.value}>{company?.license_num || t('AdminCompanyProfileScreen', 'notSpecified')}</Text>
</View>
          <View style={styles.infoRow}>
            <Text style={styles.label}>{t('AdminCompanyProfileScreen', 'website')}</Text>
            <Text style={styles.value}>{company?.url || t('AdminCompanyProfileScreen', 'notSpecified')}</Text>
          </View>
          
          <View style={styles.infoRow}>
            <Text style={styles.label}>{t('AdminCompanyProfileScreen', 'email')}</Text>
            <Text style={styles.value}>{company?.company_email || t('AdminCompanyProfileScreen', 'notSpecified')}</Text>
          </View>
          
          <View style={styles.infoRow}>
            <Text style={styles.label}>{t('AdminCompanyProfileScreen', 'phone')}</Text>
            <Text style={styles.value}>{company?.phone || t('AdminCompanyProfileScreen', 'notSpecified')}</Text>
          </View>
          
          <View style={styles.infoRow}>
            <Text style={styles.label}>{t('AdminCompanyProfileScreen', 'status')}</Text>
            <Text style={[
              styles.statusText, 
              company?.permitted_to_work ? styles.activeStatus : styles.inactiveStatus
            ]}>
              {company?.permitted_to_work ? t('AdminCompanyProfileScreen', 'active') : t('AdminCompanyProfileScreen', 'inactive')}
            </Text>
          </View>
        </Card>
        
        {/* Agents Summary Card */}
        <Card containerStyle={styles.card}>
          <Text style={styles.cardTitle}>{t('AdminCompanyProfileScreen', 'agentsSummary')}</Text>
          <Divider style={styles.divider} />
          
          <View style={styles.statsContainer}>
            <View style={styles.statItem}>
              <Icon name="people" type="ionicon" color={theme.colors.primary} size={theme.spacing.xxl} />
              <Text style={styles.statValue}>{summaryStats.totalAgents}</Text>
              <Text style={styles.statLabel}>{t('AdminCompanyProfileScreen', 'totalAgents')}</Text>
            </View>
            <View style={styles.statItem}>
  <Icon name="document-text" type="ionicon" color={theme.colors.primary} size={theme.spacing.xxl} />
  <Text style={styles.statValue}>{summaryStats.totalOffers}</Text>
  <Text style={styles.statLabel}>{t('AdminCompanyProfileScreen', 'totalOffers')}</Text>
</View>
            <View style={styles.statItem}>
              <Icon name="eye-off" type="ionicon" color={theme.colors.accent} size={theme.spacing.xxl} />
              <Text style={styles.statValue}>{summaryStats.notViewedOffers}</Text>
              <Text style={styles.statLabel}>{t('AdminCompanyProfileScreen', 'notViewed')}</Text>
            </View>
            
            <View style={styles.statItem}>
              <Icon name="eye" type="ionicon" color={theme.colors.info} size={theme.spacing.xxl} />
              <Text style={styles.statValue}>{summaryStats.viewedOffers}</Text>
              <Text style={styles.statLabel}>{t('AdminCompanyProfileScreen', 'viewed')}</Text>
            </View>
            <View style={styles.statItem}>
  <Icon name="call" type="ionicon" color={theme.colors.accent} size={theme.spacing.xxl} />
  <Text style={styles.statValue}>{summaryStats.contactedOffers}</Text>
  <Text style={styles.statLabel}>{t('AdminCompanyProfileScreen', 'contacted')}</Text>
</View>
            <View style={styles.statItem}>
              <Icon name="close-circle" type="ionicon" color={theme.colors.error} size={theme.spacing.xxl}/>
              <Text style={styles.statValue}>{summaryStats.rejectedOffers}</Text>
              <Text style={styles.statLabel}>{t('AdminCompanyProfileScreen', 'rejected')}</Text>
            </View>
            
            <View style={styles.statItem}>
              <Icon name="checkmark-circle" type="ionicon" color={theme.colors.success} size={theme.spacing.xxl} />
              <Text style={styles.statValue}>{summaryStats.acceptedOffers}</Text>
              <Text style={styles.statLabel}>{t('AdminCompanyProfileScreen', 'accepted')}</Text>
            </View>
          </View>
        </Card>
        
        {/* Delete Button */}
        <AppButton
          title={t('AdminCompanyProfileScreen', 'deleteCompany')}
          variant="danger"
          icon={<Icon name="trash" type="ionicon" color={theme.colors.textWhite} />}
          style={styles.deleteButtonContainer}
          fullWidth
          onPress={() => setDeleteConfirmVisible(true)}
        />
        
        {/* Edit Company Overlay */}
        <Overlay
          isVisible={editMode}
          onBackdropPress={() => setEditMode(false)}
          overlayStyle={styles.overlay}
        >
        <KeyboardAvoidingView 
                  behavior={Platform.OS === "ios" ? "padding" : "height"}
                  style={{ maxHeight: '90%' }}
            >
          <ScrollView showsVerticalScrollIndicator={true} >
            <Text style={styles.overlayTitle}>{t('AdminCompanyProfileScreen', 'editCompany')}</Text>
            
            <Input
              label={t('AdminCompanyProfileScreen', 'companyNameLabel')}
              value={companyName}
              onChangeText={setCompanyName}
              placeholder={t('AdminCompanyProfileScreen', 'enterCompanyName')}
              placeholderTextColor={theme.colors.textLight}
              inputContainerStyle={styles.inputBox}
              inputStyle={styles.inputText}
              labelStyle={styles.inputLabel}
            />
            
            <Text style={styles.pickerLabel}>{t('AdminCompanyProfileScreen', 'countryLabel')}</Text>
            <Dropdown
              style={styles.dropdown}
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
              placeholder={t('AdminCompanyProfileScreen', 'selectCountry')}
              searchPlaceholder={t('AdminCompanyProfileScreen', 'searchCountry')}
              value={countryId}
              onChange={item => {
                setCountryId(item.value);
              }}
              renderItem={item => (
                <View style={styles.dropdownItem}>
                  <Text style={styles.textItem}>{item.label}</Text>
                </View>
              )}
            />
            <Input
  label={t('AdminCompanyProfileScreen', 'licenseNumberLabel')}
  value={licenseNum}
  onChangeText={(text) => {
    setLicenseNum(text);
    if (licenseError) setLicenseError('');
  }}
  placeholder={t('AdminCompanyProfileScreen', 'enterLicenseNumber')}
  placeholderTextColor={theme.colors.textLight}
  errorMessage={licenseError}
  inputContainerStyle={styles.inputBox}
  inputStyle={styles.inputText}
  labelStyle={styles.inputLabel}
/>
            <Input
              label={t('AdminCompanyProfileScreen', 'addressLabel')}
              value={companyAddress}
              onChangeText={setCompanyAddress}
              placeholder={t('AdminCompanyProfileScreen', 'enterAddress')}
              placeholderTextColor={theme.colors.textLight}
              multiline
              inputContainerStyle={[styles.inputBox, styles.multilineInput]}
              inputStyle={styles.inputText}
              labelStyle={styles.inputLabel}
            />
            
            <Input
              label={t('AdminCompanyProfileScreen', 'websiteUrlLabel')}
              value={companyUrl}
              onChangeText={(text) => {
                setCompanyUrl(text);
                if (urlError) setUrlError('');
              }}
              placeholder={t('AdminCompanyProfileScreen', 'enterWebsiteUrl')}
              placeholderTextColor={theme.colors.textLight}
              errorMessage={urlError}
              inputContainerStyle={styles.inputBox}
              inputStyle={styles.inputText}
              labelStyle={styles.inputLabel}
            />
            
            { !company.user_id &&  (<Input
              label={t('AdminCompanyProfileScreen', 'emailLabel')}
              value={companyEmail}
              onChangeText={(text) => {
                setCompanyEmail(text);
                if (emailError) setEmailError('');
              }}
              placeholder={t('AdminCompanyProfileScreen', 'enterEmail')}
              placeholderTextColor={theme.colors.textLight}
              errorMessage={emailError}
              inputContainerStyle={styles.inputBox}
              inputStyle={styles.inputText}
              labelStyle={styles.inputLabel}
            />) }
            
            <Input
              label={t('AdminCompanyProfileScreen', 'phoneLabel')}
              value={companyPhone}
              onChangeText={(text) => {
                setCompanyPhone(text);
                if (phoneError) setPhoneError('');
              }}
              placeholder={t('AdminCompanyProfileScreen', 'enterPhone')}
              placeholderTextColor={theme.colors.textLight}
              keyboardType="phone-pad"
              errorMessage={phoneError}
              inputContainerStyle={styles.inputBox}
              inputStyle={styles.inputText}
              labelStyle={styles.inputLabel}
            />
            
            <View style={styles.switchContainer}>
              <Text style={styles.switchLabel}>{t('AdminCompanyProfileScreen', 'permittedToWork')}</Text>
              <Switch
                value={permittedToWork}
                onValueChange={setPermittedToWork}
                trackColor={{ false: theme.colors.textSecondary, true: theme.colors.primaryLight }}
                thumbColor={permittedToWork ? theme.colors.switchThumbActive : theme.colors.switchThumbInactive}
                />
            </View>
            
            <Button
              title={t('AdminCompanyProfileScreen', 'updateCompany')}
              icon={<Icon name="save" type="ionicon"  color={theme.colors.textWhite}  />}
              buttonStyle={styles.updateButton}
              iconContainerStyle={{ marginRight: theme.spacing.md }}
              onPress={handleUpdateCompany}
            />
            
            <Button
              title={t('AdminCompanyProfileScreen', 'cancel')}
              type="outline"
              icon={<Icon name="close" type="ionicon"  color={theme.colors.primary}  />}
              buttonStyle={styles.cancelButton}
              iconContainerStyle={{ marginRight: theme.spacing.md }}
              onPress={() => setEditMode(false)}
            />
          </ScrollView>
          </KeyboardAvoidingView>
        </Overlay>
        
        {/* Delete Confirmation Overlay */}
        <Overlay
          isVisible={deleteConfirmVisible}
          onBackdropPress={() => setDeleteConfirmVisible(false)}
          overlayStyle={styles.confirmOverlay}
        >
          <Text style={styles.confirmTitle}>{t('AdminCompanyProfileScreen', 'confirmDeletion')}</Text>
          <Text style={styles.confirmMessage}>{t('AdminCompanyProfileScreen', 'confirmDeleteMessage')}</Text>
          <View style={styles.confirmButtons}>
            <Button
              title={t('AdminCompanyProfileScreen', 'cancel')}
              type="outline"
              icon={<Icon name="close" type="ionicon"  color={theme.colors.primary}   />}
              buttonStyle={styles.cancelButton}
              iconContainerStyle={{ marginRight: theme.spacing.md }}
              onPress={() => setDeleteConfirmVisible(false)}
            />
            <Button
              title={t('AdminCompanyProfileScreen', 'delete')}
              icon={<Icon name="trash" type="ionicon"  color={theme.colors.textWhite}  />}
              buttonStyle={styles.deleteConfirmButton}
              loading={deleteLoading}
              iconContainerStyle={{ marginRight: theme.spacing.md }}
              onPress={handleDeleteCompany}
            />
          </View>
        </Overlay>
      </ScreenContainer>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  headerAction: {
    width: 40,
    height: 40,
    borderRadius: theme.borderRadius.round,
    backgroundColor: theme.colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    borderRadius: theme.borderRadius.lg,
    marginBottom: theme.spacing.lg,
    padding: theme.spacing.lg,
    backgroundColor: theme.colors.backgroundWhite,
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
    ...theme.shadows.md,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.spacing.md,
  },
  cardTitle: {
    fontSize: theme.typography.h4.fontSize,
    fontWeight: theme.typography.h4.fontWeight,
    color: theme.colors.text,
  },
  divider: {
    marginBottom: theme.spacing.lg,
    backgroundColor: theme.colors.borderLight,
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
    fontWeight: theme.typography.fontWeight.medium,
    color: theme.colors.textSecondary,
    textTransform: 'uppercase',
  },
  value: {
    fontSize: theme.responsiveTypography.fontSize.md,
    fontWeight: theme.typography.fontWeight.semibold,
    color: theme.colors.text,
  },
  statusText: {
    fontSize: theme.responsiveTypography.fontSize.md,
    fontWeight: theme.typography.fontWeight.bold,
  },
  activeStatus: {
    color: theme.colors.success,
  },
  inactiveStatus: {
    color: theme.colors.error,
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
    fontSize: theme.typography.statValue.fontSize,
    fontWeight: theme.typography.statValue.fontWeight,
    color: theme.typography.statValue.color,
  },
  statLabel: {
    fontSize: theme.typography.statLabel.fontSize,
    color: theme.colors.textSecondary,
    textAlign: 'center',
  },
  deleteButtonContainer: {
    marginTop: theme.spacing.xs,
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
  multilineInput: {
    height: 96,
    paddingTop: theme.spacing.sm,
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
  overlay: {
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.xl,
    width: theme.components.overlay.widthPercentage * 100 + '%',
    backgroundColor: theme.colors.backgroundWhite,
    maxHeight:"95%",
  },
  overlayTitle: {
    fontSize: theme.typography.h3.fontSize,
    fontWeight: theme.typography.h3.fontWeight,
    marginBottom: theme.spacing.xl,
    textAlign: 'center',
    color: theme.typography.h3.color,
  },
  pickerLabel: {
    fontSize: theme.typography.pickerLabel.fontSize,
    fontWeight: theme.typography.pickerLabel.fontWeight,
    marginBottom: theme.typography.pickerLabel.marginBottom,
    color: theme.typography.pickerLabel.color,
  },
  dropdown: {
    height: theme.components.input.height,
    borderColor: theme.colors.border,
    borderWidth: theme.components.input.borderWidth,
    borderRadius: theme.borderRadius.md,
    paddingHorizontal: theme.spacing.sm,
    marginBottom: theme.spacing.xl,
    backgroundColor: theme.colors.backgroundWhite,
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
  switchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: theme.spacing.xl,
  },
  switchLabel: {
    fontSize: theme.typography.fontSize.md,
    fontWeight: theme.typography.fontWeight.bold,
    color: theme.colors.text,
  },
  updateButton: {
    backgroundColor: theme.colors.success,
    borderRadius: theme.borderRadius.md,
    marginBottom: theme.spacing.md,
  },
  cancelButton: {
    backgroundColor: 'transparent',
    borderRadius: theme.borderRadius.md,
    borderColor: theme.colors.primary,
    borderWidth: 1,
  },
  confirmOverlay: {
    borderRadius: theme.components.confirmOverlay.borderRadius,
    padding: theme.components.confirmOverlay.padding,
    width: theme.components.confirmOverlay.widthPercentage * 100 + '%',
    alignItems: 'center',
    backgroundColor: theme.colors.backgroundWhite,
  },
  confirmTitle: {
    fontSize: theme.typography.confirmTitle.fontSize,
    fontWeight: theme.typography.confirmTitle.fontWeight,
    marginBottom: theme.typography.confirmTitle.marginBottom,
    textAlign: theme.typography.confirmTitle.textAlign,
    color: theme.typography.confirmTitle.color,
  },
  confirmMessage: {
    fontSize: theme.typography.confirmMessage.fontSize,
    color: theme.typography.confirmMessage.color,
    marginBottom: theme.typography.confirmMessage.marginBottom,
    textAlign: theme.typography.confirmMessage.textAlign,
  },
  confirmButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    gap: theme.spacing.md,
  },
  deleteConfirmButton: {
    backgroundColor: theme.colors.error,
    borderRadius: theme.borderRadius.md,
    flex: 1,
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
});
