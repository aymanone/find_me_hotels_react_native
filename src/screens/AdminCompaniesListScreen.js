import React, { useState, useEffect } from 'react';
import { View, StyleSheet, FlatList, useWindowDimensions } from 'react-native';
import { Text, Card, Button, Icon, SearchBar } from 'react-native-elements';
import supabase from '../config/supabase';
import { checkUserRole, getCurrentUser } from '../utils/auth';
import { showAlert } from "../components/ShowAlert";
import { theme, breakpoints } from '../styles/theme';
import { useTranslation } from '../config/localization';
import { EmptyState, LoadingState } from '../components/ui';

export default function AdminCompaniesListScreen({ navigation }) {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const numColumns = width < breakpoints.md ? 1 : width < breakpoints.xl ? 2 : 3;

  const [companies, setCompanies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filteredCompanies, setFilteredCompanies] = useState([]);
  const [search, setSearch] = useState('');

  // Check if user is an admin
  useEffect(() => {
    const checkRole = async () => {
      const isAdmin = await checkUserRole('admin');
      if (!isAdmin) {
        showAlert(t('Alerts', 'error'), t('AdminCompaniesListScreen', 'accessDenied'));
        navigation.goBack();
      }
    };

    checkRole();
  }, [navigation]);

  // Fetch companies for the admin
  useEffect(() => {
    fetchCompanies();
  }, []);

  const fetchCompanies = async () => {
    try {
      setLoading(true);

      const user = await getCurrentUser();
      if (!user) {
        showAlert(t('Alerts', 'error'), t('AdminCompaniesListScreen', 'userNotFound'));
        return;
      }

      // Fetch companies where admin_id equals user.id
      const { data, error } = await supabase
        .from('companies')
        .select(`
          id,
          company_name,
          company_email,
          address,
          company_country,
          countries:company_country (country_name)
        `)
        .eq('admin_id', user.id)
        .order('created_at', { ascending: false });

      if (error) throw error;

      setCompanies(data || []);
      setFilteredCompanies(data || []);
    } catch (error) {
      console.error('Error fetching companies:', error.message);
      showAlert(t('Alerts', 'error'), t('AdminCompaniesListScreen', 'loadError'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const updateSearch = (text) => {
    setSearch(text);

    if (text.trim() === '') {
      setFilteredCompanies(companies);
      return;
    }

    const filtered = companies.filter(company => {
      const searchTerm = text.toLowerCase();

      return company.company_name?.toLowerCase().includes(searchTerm) ||
             company.company_email?.toLowerCase().includes(searchTerm) ||
             company.countries?.country_name?.toLowerCase().includes(searchTerm);
    });

    setFilteredCompanies(filtered);
  };

  const handleRefresh = () => {
    setRefreshing(true);
    fetchCompanies();
  };

  const viewCompanyProfile = (companyId) => {
    navigation.navigate("Home", { screen: 'AdminCompanyProfile', params: { companyId } });
  };

  if (loading && !refreshing) {
    return <LoadingState />;
  }

  const renderCompany = ({ item: company }) => (
    <View style={[styles.gridItem, { maxWidth: `${100 / numColumns}%` }]}>
      <Card containerStyle={styles.card}>
        <Card.Title style={styles.cardTitle}>{company.company_name}</Card.Title>

        <View style={styles.infoRow}>
          <Icon name="mail-outline" type="ionicon" size={theme.spacing.lg} color={theme.colors.primary} />
          <Text style={styles.infoText}>{company.company_email || t('AdminCompaniesListScreen', 'noEmailProvided')}</Text>
        </View>

        <View style={styles.infoRow}>
          <Icon name="globe-outline" type="ionicon" size={theme.spacing.lg} color={theme.colors.primary} />
          <Text style={styles.infoText}>
            {company.countries?.country_name || t('AdminCompaniesListScreen', 'countryNotSpecified')}
          </Text>
        </View>

        <View style={styles.infoRow}>
          <Icon name="location-outline" type="ionicon" size={theme.spacing.lg} color={theme.colors.primary} />
          <Text style={styles.infoText}>{company.address || t('AdminCompaniesListScreen', 'noAddressProvided')}</Text>
        </View>

        <Button
          title={t('AdminCompaniesListScreen', 'viewProfile')}
          onPress={() => viewCompanyProfile(company.id)}
          buttonStyle={styles.viewButton}
          icon={<Icon name="arrow-forward" type="ionicon" color={theme.colors.textWhite} size={theme.spacing.lg} />}
          iconRight
          iconContainerStyle={styles.buttonIcon}
        />
      </Card>
    </View>
  );

  return (
    <View style={styles.container}>
      <FlatList
        data={filteredCompanies}
        renderItem={renderCompany}
        keyExtractor={(item) => String(item.id)}
        numColumns={numColumns}
        key={numColumns}
        columnWrapperStyle={numColumns > 1 ? styles.columnWrapper : undefined}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshing={refreshing}
        onRefresh={handleRefresh}
        ListHeaderComponent={
          <>
            <View style={styles.header}>
              <Text h4 style={styles.title}>{t('AdminCompaniesListScreen', 'title')}</Text>
              <Button
                onPress={handleRefresh}
                loading={refreshing}
                type="clear"
                title={t('AdminCompaniesListScreen', 'updateCompanies')}
                titleStyle={{ color: theme.colors.primary }}
              />
            </View>
            <SearchBar
              searchIcon={{ type: 'font-awesome-5', name: 'search', solid: true, size: 18 }}
              clearIcon={{ type: 'font-awesome-5', name: 'times-circle', solid: true, size: 18 }}
              placeholder={t('AdminCompaniesListScreen', 'searchCompaniesPlaceholder')}
              onChangeText={updateSearch}
              value={search}
              containerStyle={styles.searchBarContainer}
              inputContainerStyle={styles.searchBarInputContainer}
              lightTheme
              round
            />
          </>
        }
        ListEmptyComponent={
          <EmptyState
            icon="business-outline"
            title={t('AdminCompaniesListScreen', 'noCompaniesFound')}
          />
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  listContent: {
    padding: theme.spacing.md,
    paddingBottom: 80,
  },
  gridItem: {
    flex: 1,
    width: '100%',
  },
  columnWrapper: {
    gap: theme.spacing.md,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.spacing.md,
  },
  title: {
    fontSize: theme.typography.h3.fontSize,
    fontWeight: theme.typography.h3.fontWeight,
    color: theme.typography.h3.color,
  },
  card: {
    borderRadius: theme.borderRadius.lg,
    margin: 0,
    marginBottom: theme.spacing.md,
    padding: theme.spacing.lg,
    backgroundColor: theme.colors.backgroundWhite,
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
    ...theme.shadows.card,
  },
  cardTitle: {
    fontSize: theme.typography.fontSize.lg,
    textAlign: 'left',
    marginBottom: theme.spacing.md,
    fontWeight: theme.typography.fontWeight.semibold,
    color: theme.colors.text,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: theme.spacing.md,
  },
  infoText: {
    flex: 1,
    marginLeft: theme.spacing.md,
    fontSize: theme.typography.fontSize.md,
    color: theme.colors.text,
  },
  viewButton: {
    backgroundColor: theme.colors.primary,
    borderRadius: theme.borderRadius.md,
    marginTop: theme.spacing.md,
  },
  buttonIcon: {
    marginLeft: theme.spacing.xs,
  },
  searchBarContainer: {
    backgroundColor: 'transparent',
    borderBottomColor: 'transparent',
    borderTopColor: 'transparent',
    paddingHorizontal: 0,
    marginBottom: theme.spacing.md,
  },
  searchBarInputContainer: {
    backgroundColor: theme.colors.backgroundGray,
  },
});
