import React, { useState, useEffect } from 'react';
import { View, StyleSheet, FlatList, useWindowDimensions } from 'react-native';
import { Text, Button, Card, SearchBar, Icon } from 'react-native-elements';
import supabase from '../config/supabase';
import { checkUserRole, getCurrentUser } from '../utils/auth';
import { showAlert } from "../components/ShowAlert";
import { theme, breakpoints } from '../styles/theme';
import { useTranslation } from '../config/localization';
import { EmptyState, LoadingState } from '../components/ui';

const CompanyAgentsListScreen = ({ navigation }) => {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const numColumns = width < breakpoints.md ? 1 : width < breakpoints.xl ? 2 : 3;

  const [agents, setAgents] = useState([]);
  const [filteredAgents, setFilteredAgents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [user, setUser] = useState(null);

  const fetchAgents = async () => {
    try {
      setRefreshing(true);

      // Get current user
      const currentUser = await getCurrentUser();
      if (!currentUser) {
        showAlert(t('CompanyAgentsListScreen', 'error'), t('CompanyAgentsListScreen', 'userNotFound'));
        navigation.navigate('Signin');
        return;
      }

      // Fetch agents for this company
      const { data, error } = await supabase
        .from('agents')
        .select(`
          id,
          first_name,
          second_name,
          agent_country,
          countries (
            country_name
          )
        `)
        .eq('company_id', currentUser.id);

      if (error) throw error;

      setAgents(data);
      setFilteredAgents(data);
    } catch (error) {
      console.error('Error fetching agents:', error);
      showAlert(t('CompanyAgentsListScreen', 'error'), t('CompanyAgentsListScreen', 'failedToLoadAgentsList'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    const checkUserAndFetchAgents = async () => {
      try {
        // Check if user is a company
        const userRole = await checkUserRole('company');
        if (!userRole) {
          showAlert(t('CompanyAgentsListScreen', 'accessDenied'), t('CompanyAgentsListScreen', 'onlyCompaniesAccess'));
          navigation.navigate('Home');
          return;
        }

        // Get current user
        const currentUser = await getCurrentUser();
        if (!currentUser) {
          showAlert(t('CompanyAgentsListScreen', 'error'), t('CompanyAgentsListScreen', 'userNotFound'));
          navigation.navigate('Login');
          return;
        }

        setUser(currentUser);

        // Fetch agents
        await fetchAgents();
      } catch (error) {
        console.error('Error fetching agents:', error);
        showAlert(t('CompanyAgentsListScreen', 'error'), t('CompanyAgentsListScreen', 'failedToLoadAgentsList'));
        setLoading(false);
      }
    };

    checkUserAndFetchAgents();
  }, [navigation]);

  const updateSearch = (text) => {
    setSearch(text);

    if (text.trim() === '') {
      setFilteredAgents(agents);
      return;
    }

    const filtered = agents.filter(agent => {
      const fullName = `${agent.first_name} ${agent.second_name}`.toLowerCase();
      const searchTerm = text.toLowerCase();

      return agent.first_name.toLowerCase().includes(searchTerm) ||
             agent.second_name.toLowerCase().includes(searchTerm) ||
             fullName.includes(searchTerm);
    });

    setFilteredAgents(filtered);
  };

  const handleDeleteAgent = async (agentId, agentName) => {
    try {
      // Confirm deletion
      showAlert(
        t('CompanyAgentsListScreen', 'confirmDeletion'),
        t('CompanyAgentsListScreen', 'deleteAgentConfirm', { agentName }),
        [
          {
            text: t('CompanyAgentsListScreen', 'cancel'),
            style: 'cancel'
          },
          {
            text: t('CompanyAgentsListScreen', 'delete'),
            onPress: async () => {
              // Get current user again to check permissions
              const currentUser = await getCurrentUser();

              if (!currentUser) {
                showAlert(t('CompanyAgentsListScreen', 'error'), t('CompanyAgentsListScreen', 'userNotFound'));
                return;
              }

              // Check if user is permitted to work
              if (currentUser.app_metadata?.permitted_to_work !== true) {
                showAlert(t('CompanyAgentsListScreen', 'permissionDenied'), t('CompanyAgentsListScreen', 'permissionDenied'));
                return;
              }

              // Delete the agent
              const { error } = await supabase
                .from('agents')
                .delete()
                .eq('id', agentId);

              if (error) throw error;

              // Update the agents list
              setAgents(agents.filter(agent => agent.id !== agentId));
              setFilteredAgents(filteredAgents.filter(agent => agent.id !== agentId));

              showAlert(t('CompanyAgentsListScreen', 'success'), t('CompanyAgentsListScreen', 'agentDeleted'));
            },
            style: 'destructive'
          }
        ]
      );
    } catch (error) {
      console.error('Error deleting agent:', error);
      showAlert(t('CompanyAgentsListScreen', 'error'), t('CompanyAgentsListScreen', 'failedToDeleteAgent'));
    }
  };

  if (loading) {
    return <LoadingState />;
  }

  const renderAgent = ({ item: agent }) => (
    <View style={[styles.gridItem, { maxWidth: `${100 / numColumns}%` }]}>
      <Card containerStyle={styles.agentCard}>
        <View style={styles.agentHeader}>
          <Text style={styles.agentName}>
            {agent.first_name} {agent.second_name}
          </Text>
        </View>

        <Text style={styles.agentCountry}>
          {t('CompanyAgentsListScreen', 'country')}: {agent.countries?.country_name || t('CompanyAgentsListScreen', 'notSpecified')}
        </Text>

        <View style={styles.actionButtons}>
          <Button
            title={t('CompanyAgentsListScreen', 'viewProfile')}
            type="outline"
            buttonStyle={styles.viewButton}
            onPress={() => navigation.navigate("Home", {
              screen: "CompanyAgentProfile",
              params: { agentId: agent.id }
            })}
          />

          <Button
            icon={<Icon name="trash-outline" type="ionicon" color={theme.colors.textWhite} size={theme.spacing.xl} />}
            buttonStyle={styles.deleteButton}
            onPress={() => handleDeleteAgent(agent.id, `${agent.first_name} ${agent.second_name}`)}
          />
        </View>
      </Card>
    </View>
  );

  return (
    <View style={styles.container}>
      <FlatList
        data={filteredAgents}
        renderItem={renderAgent}
        keyExtractor={(item) => String(item.id)}
        numColumns={numColumns}
        key={numColumns}
        columnWrapperStyle={numColumns > 1 ? styles.columnWrapper : undefined}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshing={refreshing}
        onRefresh={fetchAgents}
        ListHeaderComponent={
          <>
            <View style={styles.header}>
              <Text h4 style={styles.headerTitle}>{t('CompanyAgentsListScreen', 'yourAgents')}</Text>
              <Button
                title={t('CompanyAgentsListScreen', 'refreshAgents')}
                type="clear"
                loading={refreshing}
                onPress={fetchAgents}
                buttonStyle={styles.refreshButton}
                titleStyle={{ color: theme.colors.primary }}
              />
            </View>

            <SearchBar
              searchIcon={{ type: 'font-awesome-5', name: 'search', solid: true, size: 18 }}
              clearIcon={{ type: 'font-awesome-5', name: 'times-circle', solid: true, size: 18 }}
              placeholder={t('CompanyAgentsListScreen', 'searchAgentsPlaceholder')}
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
          <EmptyState icon="people-outline" title={t('CompanyAgentsListScreen', 'noAgents')} />
        }
      />
    </View>
  );
};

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
  headerTitle: {
    fontSize: theme.typography.h3.fontSize,
    fontWeight: theme.typography.h3.fontWeight,
    color: theme.typography.h3.color,
  },
  refreshButton: {
    padding: theme.spacing.sm,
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
  agentCard: {
    borderRadius: theme.borderRadius.lg,
    margin: 0,
    marginBottom: theme.spacing.md,
    padding: theme.spacing.lg,
    backgroundColor: theme.colors.backgroundWhite,
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
    ...theme.shadows.card,
  },
  agentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.spacing.md,
  },
  agentName: {
    fontSize: theme.typography.fontSize.lg,
    fontWeight: theme.typography.fontWeight.bold,
    color: theme.colors.text,
  },
  agentCountry: {
    fontSize: theme.typography.fontSize.md,
    marginBottom: theme.spacing.lg,
    color: theme.colors.text,
  },
  actionButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: theme.spacing.md,
  },
  viewButton: {
    borderColor: theme.colors.primary,
    borderRadius: theme.borderRadius.md,
    paddingHorizontal: theme.spacing.xl,
  },
  deleteButton: {
    backgroundColor: theme.colors.error,
    borderRadius: theme.borderRadius.md,
    paddingHorizontal: theme.spacing.xl,
  },
});

export default CompanyAgentsListScreen;
