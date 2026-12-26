import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  ScrollView,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { Button, Icon } from '../components/rne';
import { Dropdown } from 'react-native-element-dropdown';
import { useNavigation } from '@react-navigation/native';
import { checkUserRole, getCurrentUser } from '../utils/auth';
import supabase from '../config/supabase';
import { MAXIMUM_OFFERS } from '../config/CONSTANTS';
import { showAlert } from '../components/ShowAlert';
import { useTranslation } from '../config/localization';
import storage from '../utils/storage';
import { theme, breakpoints } from '../styles/theme';
import DropdownSearchInput from '../components/DropdownSearchInput';

const TRANSLATION_KEY = 'AgentSearchTravelRequestsScreen';

const LIST_MAX_WIDTH = {
  1: 520,
  2: 960,
  3: 1180,
};

const CONTROL_HEIGHT = theme.responsiveComponents.button.height;

// The dropdown list is rendered inside a Modal, but React context still makes its
// FlatList think it is nested inside the screen's FlatList, so the library swaps
// its ScrollView for a plain View and the list becomes non-scrollable. Force a
// real ScrollView so long lists (countries, sort fields) can scroll.
const dropdownScrollComponent = (props) => <ScrollView {...props} />;
const dropdownListProps = { renderScrollComponent: dropdownScrollComponent };

const getDuration = (r) =>
  Math.ceil((new Date(r.end_date) - new Date(r.start_date)) / (1000 * 60 * 60 * 24)) || 0;

const MONTH_NAMES_EN = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

const MONTH_NAMES_AR = [
  'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
  'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر',
];

const formatDate = (dateValue, isArabic) => {
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return '';

  const day = date.getDate();
  const monthName = (isArabic ? MONTH_NAMES_AR : MONTH_NAMES_EN)[date.getMonth()];
  const year = date.getFullYear();

  return isArabic
    ? `${day} ${monthName} ${year}`
    : `${monthName} ${day}, ${year}`;
};

const AgentSearchTravelRequestsScreen = () => {
  const navigation = useNavigation();
  const { t, language } = useTranslation();
  const { width: windowWidth } = useWindowDimensions();

  const isArabic = useMemo(
    () => language === 'ar' || /[\u0600-\u06FF]/.test(t(TRANSLATION_KEY, 'destination')),
    [language, t]
  );

  const numColumns =
    windowWidth < breakpoints.md ? 1 : windowWidth < breakpoints.xl ? 2 : 3;
  const cardWidth =
    numColumns === 1 ? '100%' : numColumns === 2 ? '48%' : '31.5%';
  const isStacked = windowWidth < breakpoints.sm;
  const labelAlign = isArabic ? styles.textRight : styles.textLeft;

  const [agent, setAgent] = useState(null);
  const [countries, setCountries] = useState([]);
  const [selectedCountry, setSelectedCountry] = useState(null);
  const [requestOption, setRequestOption] = useState('preferred requests');
  const [searchType, setSearchType] = useState('destination');
  const [requestsWithDetails, setRequestsWithDetails] = useState([]);
  const [sortOption, setSortOption] = useState('smaller first');
  const [sortField, setSortField] = useState('min_budget');
  const [showSortOptions, setShowSortOptions] = useState(false);

  const LIMIT = 400;
  const topScreenRef = useRef(null);

  const plainLabel = useCallback(
    (key) => t(TRANSLATION_KEY, key).replace(/[:：]\s*$/, ''),
    [t]
  );

  const requestOptions = [
    { label: t(TRANSLATION_KEY, 'preferredRequests'), value: 'preferred requests' },
    { label: t(TRANSLATION_KEY, 'allRequests'), value: 'all requests' },
  ];

  const searchTypeOptions = [
    { label: t(TRANSLATION_KEY, 'searchByDestination'), value: 'destination' },
    { label: t(TRANSLATION_KEY, 'searchByNationality'), value: 'nationality' },
  ];

  const sortOptions = [
    { label: t(TRANSLATION_KEY, 'smallerFirst'), value: 'smaller first' },
    { label: t(TRANSLATION_KEY, 'biggerFirst'), value: 'bigger first' },
  ];

  const sortFieldOptions = [
    { label: t(TRANSLATION_KEY, 'minBudget'), value: 'min_budget' },
    { label: t(TRANSLATION_KEY, 'maxBudget'), value: 'max_budget' },
    { label: t(TRANSLATION_KEY, 'numberOfOffers'), value: 'offers_number' },
    { label: t(TRANSLATION_KEY, 'duration'), value: 'duration' },
    { label: t(TRANSLATION_KEY, 'country'), value: 'request_country_name' },
    { label: t(TRANSLATION_KEY, 'nationality'), value: 'travelers_nationality_name' },
    { label: t(TRANSLATION_KEY, 'startDate'), value: 'start_date' },
    { label: t(TRANSLATION_KEY, 'createdAt'), value: 'created_at' },
  ];

  useEffect(() => {
    (async () => {
      const raw = await storage.getItem('pendingTravelRequest');
      if (!raw) return;
      const { id } = JSON.parse(raw);
      await storage.removeItem('pendingTravelRequest');
      navigation.navigate('AgentTravelRequestDetails', { requestId: id });
    })();
  }, []);

  useEffect(() => {
    checkUserIsAgent();
    fetchCountries();
  }, []);

  const checkUserIsAgent = async () => {
    const isAgent = await checkUserRole('agent');
    if (!isAgent) {
      showAlert(
        t(TRANSLATION_KEY, 'accessDenied'),
        t(TRANSLATION_KEY, 'accessDeniedMessage')
      );
      navigation.goBack();
      return;
    }
    fetchAgentData();
  };

  const fetchAgentData = async () => {
    try {
      const user = await getCurrentUser();
      if (!user) return;

      const { data, error } = await supabase
        .from('agents')
        .select('*')
        .eq('user_id', user.id)
        .single();

      if (error) throw error;
      setAgent(data);
    } catch (error) {
      console.error('Error fetching agent data:', error);
      showAlert(
        t(TRANSLATION_KEY, 'error'),
        t(TRANSLATION_KEY, 'failedToFetchAgentData')
      );
    }
  };

  const fetchCountries = async () => {
    try {
      const { data, error } = await supabase
        .from('countries')
        .select('id, country_name')
        .order('country_name');

      if (error) throw error;
      setCountries([
        { label: t(TRANSLATION_KEY, 'preferredRequests'), value: 'preferred' },
        ...data.map((country) => ({
          label: country.country_name,
          value: country.id,
        })),
      ]);
    } catch (error) {
      console.error('Error fetching countries:', error);
      showAlert(
        t(TRANSLATION_KEY, 'error'),
        t(TRANSLATION_KEY, 'failedToFetchCountries')
      );
    }
  };

  const handleSearch = () => {
    if (searchType === 'destination') {
      searchTravelRequests();
    } else {
      searchByNationality();
    }
  };

  const searchByNationality = async () => {
    if (!selectedCountry) {
      showAlert(
        t(TRANSLATION_KEY, 'error'),
        t(TRANSLATION_KEY, 'pleaseSelectNationality')
      );
      return;
    }

    try {
      const user = await getCurrentUser();
      if (!user) {
        showAlert(
          t(TRANSLATION_KEY, 'error'),
          t(TRANSLATION_KEY, 'userNotAuthenticated')
        );
        return;
      }

      if (selectedCountry !== 'preferred') {
        const { data: countryCheck, error: countryError } = await supabase
          .from('countries')
          .select('id')
          .eq('id', selectedCountry)
          .single();
        if (!countryCheck) {
          console.error('Country validation error:', countryError);
          await fetchCountries();
          showAlert(
            t(TRANSLATION_KEY, 'error'),
            t(TRANSLATION_KEY, 'nationalityNoLongerAvailable')
          );
          return;
        }
      }

      let response;
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const formattedDate = today.toISOString();

      if (selectedCountry === 'preferred') {
        response = await supabase.rpc('agent_preferred_travel_requests', {
          p_agent_id: user.id,
          p_agent_country: agent.agent_country,
          p_max_offers: MAXIMUM_OFFERS,
          p_start_date: formattedDate,
          p_limit: LIMIT,
        });
      } else if (requestOption === 'preferred requests') {
        response = await supabase.rpc('agent_preferred_travel_requests_by_nationality', {
          p_agent_id: user.id,
          p_travelers_nationality: selectedCountry,
          p_agent_country: agent?.agent_country || null,
          p_max_offers: MAXIMUM_OFFERS,
          p_start_date: formattedDate,
          p_limit: LIMIT,
        });
      } else {
        response = await supabase.rpc('agent_available_travel_requests_by_nationality', {
          p_agent_id: user.id,
          p_travelers_nationality: selectedCountry,
          p_max_offers: MAXIMUM_OFFERS,
          p_start_date: formattedDate,
          p_limit: LIMIT,
        });
      }

      if (response.error) throw response.error;
      setRequestsWithDetails(response.data || []);
      setShowSortOptions((response.data || []).length > 0);
    } catch (error) {
      console.error('Error searching by nationality:', error);
      showAlert(
        t(TRANSLATION_KEY, 'error'),
        t(TRANSLATION_KEY, 'failedToSearchByNationality')
      );
    }
  };

  const searchTravelRequests = async () => {
    if (!selectedCountry) {
      showAlert(
        t(TRANSLATION_KEY, 'error'),
        t(TRANSLATION_KEY, 'pleaseSelectCountry')
      );
      return;
    }

    try {
      const user = await getCurrentUser();
      if (!user) {
        showAlert(
          t(TRANSLATION_KEY, 'error'),
          t(TRANSLATION_KEY, 'userNotAuthenticated')
        );
        return;
      }

      if (selectedCountry !== 'preferred') {
        const { data: countryCheck, error: countryError } = await supabase
          .from('countries')
          .select('id')
          .eq('id', selectedCountry)
          .single();
        if (!countryCheck) {
          console.error('Country validation error:', countryError);
          await fetchCountries();
          showAlert(
            t(TRANSLATION_KEY, 'error'),
            t(TRANSLATION_KEY, 'countryNoLongerAvailable')
          );
          return;
        }
      }

      let response;
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const formattedDate = today.toISOString();

      if (selectedCountry === 'preferred') {
        response = await supabase.rpc('agent_preferred_travel_requests', {
          p_agent_id: user.id,
          p_agent_country: agent.agent_country,
          p_max_offers: MAXIMUM_OFFERS,
          p_start_date: formattedDate,
          p_limit: LIMIT,
        });
      } else if (requestOption === 'preferred requests') {
        response = await supabase.rpc('agent_preferred_travel_requests', {
          p_agent_id: user.id,
          p_request_country: selectedCountry,
          p_start_date: formattedDate,
          p_agent_country: agent?.agent_country || null,
          p_max_offers: MAXIMUM_OFFERS,
          p_limit: LIMIT,
        });
      } else {
        response = await supabase.rpc('agent_available_travel_requests', {
          p_agent_id: user.id,
          p_request_country: selectedCountry,
          p_start_date: formattedDate,
          p_max_offers: MAXIMUM_OFFERS,
          p_limit: LIMIT,
        });
      }

      if (response.error) throw response.error;

      setRequestsWithDetails(response.data || []);
      setShowSortOptions((response.data || []).length > 0);
    } catch (error) {
      console.error('Error searching travel requests:', error);
      showAlert(
        t(TRANSLATION_KEY, 'error'),
        t(TRANSLATION_KEY, 'failedToSearchTravelRequests')
      );
    }
  };

  const fetchRequestDetails = async (requests) => {
    try {
      const countryIds = [...new Set(requests.map((req) => req.request_country))];
      const areaIds = [...new Set(requests.map((req) => req.request_area))];

      const { data: countriesData, error: countriesError } = await supabase
        .from('countries')
        .select('id, country_name')
        .in('id', countryIds);

      if (countriesError) throw countriesError;

      const { data: areasData, error: areasError } = await supabase
        .from('areas')
        .select('id, area_name')
        .in('id', areaIds);

      if (areasError) throw areasError;

      const countryMap = {};
      countriesData.forEach((country) => {
        countryMap[country.id] = country.country_name;
      });

      const areaMap = {};
      areasData.forEach((area) => {
        areaMap[area.id] = area.area_name;
      });

      const detailedRequests = requests.map((req) => {
        const startDate = new Date(req.start_date);
        const endDate = new Date(req.end_date);
        const durationInDays = Math.ceil((endDate - startDate) / (1000 * 60 * 60 * 24));

        return {
          ...req,
          country_name: countryMap[req.request_country] || 'Unknown',
          area_name: areaMap[req.request_area] || 'Unknown',
          duration: durationInDays,
        };
      });

      sortRequests(detailedRequests);
    } catch (error) {
      console.error('Error fetching request details:', error);
      showAlert(
        t(TRANSLATION_KEY, 'error'),
        t(TRANSLATION_KEY, 'failedToFetchRequestDetails')
      );
    }
  };

  const sortRequests = (requests, field = sortField, option = sortOption) => {
    const sortedRequests = [...requests];

    sortedRequests.sort((a, b) => {
      let valueA;
      let valueB;

      if (field === 'duration') {
        valueA = getDuration(a);
        valueB = getDuration(b);
      } else if (field === 'start_date' || field === 'created_at') {
        valueA = new Date(a[field] || 0);
        valueB = new Date(b[field] || 0);

        if (option === 'smaller first') {
          return valueA - valueB;
        }
        return valueB - valueA;
      } else if (field === 'request_country_name' || field === 'travelers_nationality_name') {
        valueA = a[field] || '';
        valueB = b[field] || '';

        if (option === 'smaller first') {
          return valueA.localeCompare(valueB);
        }
        return valueB.localeCompare(valueA);
      } else if (field === 'offers_number') {
        valueA = a.offers_number || 0;
        valueB = b.offers_number || 0;
      } else {
        valueA = a[field] || 0;
        valueB = b[field] || 0;
      }

      if (option === 'smaller first') {
        return valueA - valueB;
      }
      return valueB - valueA;
    });

    setRequestsWithDetails(sortedRequests);
  };

  const handleSort = () => {
    if (requestsWithDetails.length > 0) {
      sortRequests(requestsWithDetails);
    }
  };

  const handleSortFieldChange = (item) => {
    setSortField(item.value);
  };

  const handleSortOptionChange = (item) => {
    setSortOption(item.value);
  };

  const navigateToRequestDetails = useCallback(
    (requestId) => {
      navigation.navigate('AgentTravelRequestDetails', { requestId });
    },
    [navigation]
  );

  const renderTravelRequest = useCallback(
    ({ item }) => {
      const offersCount = item.offers_number ?? 0;
      const hasMaxOffers = offersCount >= MAXIMUM_OFFERS;
      const hasOffers = offersCount > 0;
      const nights = getDuration(item);
      const childrenCount = Array.isArray(item.children) ? item.children.length : 0;

      const adultsText = t(TRANSLATION_KEY, 'adultsLabel', {
        adults: item.adults,
      });
      const travelersText =
        childrenCount > 0
          ? `${adultsText} • ${t(TRANSLATION_KEY, 'childrenLabel', {
              children: childrenCount,
            })}`
          : adultsText;

      const dateRange = `${formatDate(item.start_date, isArabic)} – ${formatDate(
        item.end_date,
        isArabic
      )}`;
      const nightsLabel =
        nights === 1
          ? t(TRANSLATION_KEY, 'nightSingular')
          : t(TRANSLATION_KEY, 'nights');

      const offersBadgeStyle = hasMaxOffers
        ? styles.offersBadgeDanger
        : hasOffers
        ? styles.offersBadgePrimary
        : styles.offersBadgeWarning;
      const offersBadgeTextStyle = hasMaxOffers
        ? styles.offersBadgeTextDanger
        : hasOffers
        ? styles.offersBadgeTextPrimary
        : styles.offersBadgeTextWarning;
      const offersWrapAlignStyle = isStacked
        ? isArabic
          ? styles.alignItemsEnd
          : styles.alignItemsStart
        : isArabic
        ? styles.alignItemsStart
        : styles.alignItemsEnd;

      return (
        <TouchableOpacity
          style={[
            styles.requestCard,
            { width: cardWidth },
            hasMaxOffers && styles.requestCardMaxOffers,
          ]}
          onPress={() => navigateToRequestDetails(item.id)}
          activeOpacity={0.8}
          accessibilityRole={Platform.OS === 'web' ? undefined : 'button'}
        >
          <View
            style={[
              styles.cardHeader,
              isArabic && styles.rowReverse,
              isStacked && styles.cardSectionStacked,
            ]}
          >
            <View style={styles.cardHeaderMain}>
              <Text style={[styles.fieldLabel, labelAlign]}>
                {plainLabel('destination')}
              </Text>
              <Text style={[styles.destinationTitle, labelAlign]}>
                {item.request_country_name}, {item.request_area_name}
              </Text>
            </View>

            <View
              style={[
                styles.offersWrap,
                offersWrapAlignStyle,
                isStacked && styles.offersWrapStacked,
              ]}
            >
              <View style={[styles.offersBadge, offersBadgeStyle]}>
                <Text style={[styles.offersBadgeText, offersBadgeTextStyle]}>
                  {t(TRANSLATION_KEY, 'offersLabel', { count: offersCount })}
                </Text>
              </View>
              {hasMaxOffers && (
                <Text style={[styles.maxOffersNote, labelAlign]}>
                  {t(TRANSLATION_KEY, 'cantMakeNewOffers')}
                </Text>
              )}
            </View>
          </View>

          <View
            style={[
              styles.dateBar,
              isArabic && styles.rowReverse,
              isStacked && styles.cardSectionStacked,
            ]}
          >
            <Text
              style={[
                styles.dateRangeText,
                labelAlign,
                isArabic ? styles.rtlText : styles.ltrText,
              ]}
            >
              {dateRange}
            </Text>
            {nights > 0 && (
              <View style={styles.nightsBadge}>
                <Text style={styles.nightsBadgeText}>
                  {`${nights} ${nightsLabel}`}
                </Text>
              </View>
            )}
          </View>

          <View
            style={[
              styles.metricsRow,
              isArabic && styles.rowReverse,
              isStacked && styles.cardSectionStacked,
            ]}
          >
            <View style={styles.metricBlock}>
              <Text style={[styles.fieldLabel, labelAlign]}>
                {plainLabel('budget')}
              </Text>
              <Text
                style={[styles.budgetValue, labelAlign, styles.ltrText]}
              >
                {`$${item.min_budget} – $${item.max_budget}`}
              </Text>
            </View>

            <View
              style={[
                styles.metricBlock,
                !isStacked &&
                  (isArabic ? styles.metricBlockRTL : styles.metricBlockLTR),
              ]}
            >
              <Text style={[styles.fieldLabel, labelAlign]}>
                {plainLabel('travelers')}
              </Text>
              <Text style={[styles.travelersValue, labelAlign]}>
                {travelersText}
              </Text>
            </View>
          </View>

          <View
            style={[
              styles.cardFooter,
              isArabic && styles.rowReverse,
              isStacked && styles.cardSectionStacked,
            ]}
          >
            <View style={styles.nationalityBlock}>
              <Text style={[styles.fieldLabel, labelAlign]}>
                {plainLabel('nationality')}
              </Text>
              <Text style={[styles.nationalityValue, labelAlign]}>
                {item.travelers_nationality_name}
              </Text>
            </View>

            <Button
              title={t(TRANSLATION_KEY, 'viewDetails')}
              type={hasOffers ? 'solid' : 'outline'}
              onPress={() => navigateToRequestDetails(item.id)}
              containerStyle={[
                styles.detailsButtonContainer,
                isStacked && styles.detailsButtonContainerStacked,
              ]}
              buttonStyle={[
                styles.detailsButton,
                hasOffers ? styles.detailsButtonSolid : styles.detailsButtonSoft,
              ]}
              titleStyle={[
                styles.detailsButtonText,
                hasOffers && styles.detailsButtonTextSolid,
              ]}
              icon={{
                name: hasMaxOffers
                  ? 'eye'
                  : isArabic
                  ? 'arrow-left'
                  : 'arrow-right',
                type: 'font-awesome',
                size: theme.responsiveComponents.icon.small,
                color: hasOffers
                  ? theme.colors.textWhite
                  : theme.colors.primaryDark,
              }}
              iconRight
            />
          </View>
        </TouchableOpacity>
      );
    },
    [t, plainLabel, isArabic, isStacked, cardWidth, navigateToRequestDetails]
  );

  const dropdownCommonProps = {
    autoScroll: false,
    flatListProps: dropdownListProps,
    activeColor: theme.colors.backgroundGray,
    iconColor: theme.colors.textSecondary,
    placeholderStyle: [styles.selectPlaceholder, labelAlign],
    selectedTextStyle: [styles.selectText, labelAlign],
    itemTextStyle: [styles.itemText, labelAlign],
  };

  const searchAndSortHeader = (
    <View style={styles.filterCard}>
      {/* Row 1: Scope + Country + Search */}
      <View
        style={[
          styles.filterRow,
          isArabic && styles.rowReverse,
          isStacked && styles.filterRowStacked,
        ]}
      >
        <Dropdown
          {...dropdownCommonProps}
          style={[
            styles.selectBase,
            !isStacked && styles.scopeDropdown,
            isStacked && styles.stackedControl,
          ]}
          data={requestOptions}
          labelField="label"
          valueField="value"
          placeholder={t(TRANSLATION_KEY, 'requestType')}
          value={requestOption}
          onChange={(item) => setRequestOption(item.value)}
        />

        <Dropdown
          {...dropdownCommonProps}
          style={[
            styles.selectBase,
            !isStacked && styles.countryDropdown,
            isStacked && styles.stackedControl,
          ]}
          data={countries}
          labelField="label"
          valueField="value"
          placeholder={
            searchType === 'destination'
              ? t(TRANSLATION_KEY, 'selectCountry')
              : t(TRANSLATION_KEY, 'selectNationality')
          }
          value={selectedCountry}
          search
          renderInputSearch={(onChangeText) => (
            <DropdownSearchInput
              onChangeText={onChangeText}
              placeholder={t(TRANSLATION_KEY, 'search')}
              height={45}
            />
          )}
          maxHeight={300}
          onChange={(item) => setSelectedCountry(item.value)}
        />

        <TouchableOpacity
          style={[
            styles.searchButton,
            isStacked && styles.stackedControl,
          ]}
          onPress={handleSearch}
          accessibilityRole="button"
          accessibilityLabel={t(TRANSLATION_KEY, 'search')}
          activeOpacity={0.7}
        >
          <Icon
            name="search"
            type="font-awesome"
            size={theme.responsiveComponents.icon.small}
            color={theme.colors.textWhite}
          />
        </TouchableOpacity>
      </View>

      {/* Row 2: Search by + Conditional max offers info */}
      <View
        style={[
          styles.searchMetaRow,
          isArabic && styles.rowReverse,
          isStacked && styles.searchMetaRowStacked,
        ]}
      >
        <View
          style={[
            styles.searchTypeGroup,
            isArabic && styles.rowReverse,
            isStacked && styles.searchTypeGroupStacked,
          ]}
        >
          <Text style={[styles.searchTypeLabel, labelAlign]}>
            {t(TRANSLATION_KEY, 'searchBy')}
          </Text>
          <Dropdown
            {...dropdownCommonProps}
            style={[
              styles.selectBase,
              !isStacked && styles.searchTypeDropdown,
              isStacked && styles.stackedControl,
            ]}
            data={searchTypeOptions}
            labelField="label"
            valueField="value"
            placeholder={t(TRANSLATION_KEY, 'selectSearchType')}
            value={searchType}
            onChange={(item) => setSearchType(item.value)}
          />
        </View>

        {requestsWithDetails.length > 0 && (
          <Text style={[styles.maxOffersInfo, labelAlign]}>
            {t(TRANSLATION_KEY, 'maxOffersInfo', {
              maxOffers: MAXIMUM_OFFERS,
            })}
          </Text>
        )}
      </View>

      {/* Row 3: Sort area (only when requests exist) */}
      {showSortOptions && (
        <View
          style={[
            styles.sortRow,
            isArabic && styles.rowReverse,
            isStacked && styles.sortRowStacked,
          ]}
        >
          <Dropdown
            {...dropdownCommonProps}
            style={[
              styles.selectBase,
              !isStacked && styles.sortDirectionDropdown,
              isStacked && styles.stackedControl,
            ]}
            data={sortOptions}
            labelField="label"
            valueField="value"
            placeholder={t(TRANSLATION_KEY, 'sortOrder')}
            value={sortOption}
            onChange={handleSortOptionChange}
          />

          <Dropdown
            {...dropdownCommonProps}
            style={[
              styles.selectBase,
              !isStacked && styles.sortFieldDropdown,
              isStacked && styles.stackedControl,
            ]}
            data={sortFieldOptions}
            labelField="label"
            valueField="value"
            placeholder={t(TRANSLATION_KEY, 'sortBy')}
            value={sortField}
            onChange={handleSortFieldChange}
          />

          <Button
            title={t(TRANSLATION_KEY, 'sort')}
            onPress={handleSort}
            containerStyle={
              isStacked
                ? styles.sortButtonContainerStacked
                : styles.sortButtonContainer
            }
            buttonStyle={styles.sortButton}
            titleStyle={styles.sortButtonText}
          />
        </View>
      )}
    </View>
  );

  return (
    <>
      <FlatList
        ref={topScreenRef}
        key={numColumns}
        numColumns={numColumns}
        data={requestsWithDetails}
        renderItem={renderTravelRequest}
        keyExtractor={(item) => item.id.toString()}
        contentContainerStyle={[
          styles.requestsList,
          { maxWidth: LIST_MAX_WIDTH[numColumns] },
        ]}
        columnWrapperStyle={numColumns > 1 ? styles.columnWrapper : null}
        ListHeaderComponent={searchAndSortHeader}
        ListEmptyComponent={
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>
              {t(TRANSLATION_KEY, 'noRequestsTitle')}
            </Text>
            <Text style={styles.emptySubtitle}>
              {t(TRANSLATION_KEY, 'noRequestsFound')}
            </Text>
          </View>
        }
        style={styles.container}
        removeClippedSubviews={Platform.OS === 'android'}
        initialNumToRender={6}
        maxToRenderPerBatch={8}
        windowSize={7}
      />

      {requestsWithDetails.length > 0 && (
        <TouchableOpacity
          style={[
            styles.scrollToTopButton,
            isArabic ? styles.scrollToTopLeft : styles.scrollToTopRight,
          ]}
          onPress={() => {
            topScreenRef.current?.scrollToOffset({ offset: 0, animated: true });
          }}
          accessibilityRole="button"
          accessibilityLabel={t(TRANSLATION_KEY, 'title')}
          activeOpacity={0.7}
        >
          <Icon
            name="arrow-up"
            type="ionicon"
            size={theme.responsiveComponents.icon.medium}
            color={theme.colors.textWhite}
          />
        </TouchableOpacity>
      )}
    </>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  requestsList: {
    width: '100%',
    alignSelf: 'center',
    flexGrow: 1,
    paddingHorizontal: theme.responsiveSpacing.lg,
    paddingTop: theme.spacing.md,
    paddingBottom: theme.spacing.huge,
  },
  columnWrapper: {
    justifyContent: 'flex-start',
    gap: theme.spacing.sm,
  },
  rowReverse: {
    flexDirection: 'row-reverse',
  },
  textLeft: {
    textAlign: 'left',
  },
  textRight: {
    textAlign: 'right',
  },
  ltrText: {
    writingDirection: 'ltr',
  },
  rtlText: {
    writingDirection: 'rtl',
  },
  alignItemsStart: {
    alignItems: 'flex-start',
  },
  alignItemsEnd: {
    alignItems: 'flex-end',
  },

  // ---- Filter / search card ----
  filterCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.xl,
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
    padding: theme.spacing.md,
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.md,
    ...theme.shadows.sm,
  },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
  },
  filterRowStacked: {
    flexDirection: 'column',
    alignItems: 'stretch',
  },
  stackedControl: {
    flexGrow: 0,
    flexShrink: 0,
    width: '100%',
  },
  selectBase: {
    minHeight: CONTROL_HEIGHT,
    backgroundColor: theme.colors.background,
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
    borderRadius: theme.borderRadius.lg,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
    minWidth: 0,
  },
  scopeDropdown: {
    flex: 1,
    minWidth: 0,
  },
  countryDropdown: {
    flex: 1,
    minWidth: 0,
  },
  selectText: {
    flexShrink: 1,
    fontSize: theme.responsiveTypography.fontSize.sm,
    fontWeight: theme.typography.fontWeight.bold,
    color: theme.colors.text,
  },
  selectPlaceholder: {
    flexShrink: 1,
    fontSize: theme.responsiveTypography.fontSize.sm,
    color: theme.colors.textLight,
  },
  itemText: {
    fontSize: theme.responsiveTypography.fontSize.sm,
    color: theme.colors.text,
  },
  searchButton: {
    width: CONTROL_HEIGHT,
    height: CONTROL_HEIGHT,
    borderRadius: theme.borderRadius.lg,
    backgroundColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    ...theme.shadows.sm,
  },
  searchMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.sm,
  },
  searchMetaRowStacked: {
    flexDirection: 'column',
    alignItems: 'stretch',
    flexWrap: 'nowrap',
  },
  searchTypeGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
    flexGrow: 1,
    flexShrink: 0,
    minWidth: '80%',
  },
  searchTypeGroupStacked: {
    flexDirection: 'column',
    alignItems: 'stretch',
    flexGrow: 0,
    flexShrink: 0,
    flexBasis: 'auto',
    width: '100%',
    minWidth: 0,
  },
  searchTypeLabel: {
    fontSize: theme.responsiveTypography.fontSize.sm,
    fontWeight: theme.typography.fontWeight.semibold,
    color: theme.colors.textSecondary,
    flexShrink: 0,
  },
  searchTypeDropdown: {
    flex: 1,
    minWidth: 0,
  },
  maxOffersInfo: {
    fontSize: theme.responsiveTypography.fontSize.xs,
    fontWeight: theme.typography.fontWeight.bold,
    color: theme.colors.primaryDark,
    backgroundColor: theme.colors.primaryLight,
    borderWidth: 1,
    borderColor: theme.colors.primary,
    borderRadius: theme.borderRadius.md,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs / 2,
    alignSelf: 'flex-start',
  },
  sortRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
    paddingTop: theme.spacing.sm,
    borderTopWidth: 1,
    borderTopColor: theme.colors.borderLight,
  },
  sortRowStacked: {
    flexDirection: 'column',
    alignItems: 'stretch',
  },
  sortDirectionDropdown: {
    flex: 4,
    minWidth: 0,
  },
  sortFieldDropdown: {
    flex: 5,
    minWidth: 0,
  },
  sortButtonContainer: {
    flex: 3,
    borderRadius: theme.borderRadius.md,
  },
  sortButtonContainerStacked: {
    width: '100%',
    borderRadius: theme.borderRadius.md,
  },
  sortButton: {
    height: CONTROL_HEIGHT,
    backgroundColor: theme.colors.primary,
    borderRadius: theme.borderRadius.md,
    paddingHorizontal: theme.spacing.xs,
  },
  sortButtonText: {
    fontSize: theme.responsiveTypography.fontSize.xs,
    fontWeight: theme.typography.fontWeight.bold,
    color: theme.colors.textWhite,
  },

  // ---- Request cards ----
  requestCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.xl,
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
    padding: theme.spacing.md,
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.md,
    ...theme.shadows.sm,
  },
  requestCardMaxOffers: {
    borderWidth: 2,
    borderColor: theme.colors.error,
    opacity: 0.85,
  },
  cardSectionStacked: {
    flexDirection: 'column',
    alignItems: 'stretch',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: theme.spacing.sm,
  },
  cardHeaderMain: {
    flex: 1,
    minWidth: 0,
  },
  fieldLabel: {
    fontSize: theme.responsiveTypography.fontSize.xs,
    fontWeight: theme.typography.fontWeight.medium,
    color: theme.colors.textLight,
  },
  destinationTitle: {
    fontSize: theme.responsiveTypography.fontSize.sm,
    fontWeight: theme.typography.fontWeight.bold,
    color: theme.colors.text,
  },
  offersWrap: {
    alignItems: 'flex-end',
    flexShrink: 0,
    maxWidth: '45%',
    gap: theme.spacing.xs / 2,
  },
  offersWrapStacked: {
    maxWidth: '100%',
  },
  offersBadge: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs / 2,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
  },
  offersBadgeWarning: {
    backgroundColor: theme.colors.warningLight,
    borderColor: theme.colors.warningBorder,
  },
  offersBadgePrimary: {
    backgroundColor: theme.colors.primaryLight,
    borderColor: theme.colors.primary,
  },
  offersBadgeDanger: {
    backgroundColor: theme.colors.errorLight,
    borderColor: theme.colors.error,
  },
  offersBadgeText: {
    fontSize: theme.responsiveTypography.fontSize.xs,
    fontWeight: theme.typography.fontWeight.bold,
  },
  offersBadgeTextWarning: {
    color: theme.colors.warningTitle,
  },
  offersBadgeTextPrimary: {
    color: theme.colors.primaryDark,
  },
  offersBadgeTextDanger: {
    color: theme.colors.error,
  },
  maxOffersNote: {
    fontSize: theme.responsiveTypography.fontSize.xs,
    fontWeight: theme.typography.fontWeight.semibold,
    color: theme.colors.error,
  },
  dateBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: theme.spacing.xs,
    backgroundColor: theme.colors.background,
    borderRadius: theme.borderRadius.md,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
  },
  dateRangeText: {
    fontSize: theme.responsiveTypography.fontSize.xs,
    fontWeight: theme.typography.fontWeight.bold,
    color: theme.colors.text,
  },
  nightsBadge: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
    borderRadius: theme.borderRadius.sm,
    paddingHorizontal: theme.spacing.xs,
    paddingVertical: theme.spacing.xs / 2,
  },
  nightsBadgeText: {
    fontSize: theme.responsiveTypography.fontSize.xs,
    fontWeight: theme.typography.fontWeight.bold,
    color: theme.colors.textSecondary,
  },
  metricsRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing.sm,
  },
  metricBlock: {
    flex: 1,
    minWidth: 0,
  },
  metricBlockLTR: {
    borderLeftWidth: 1,
    borderLeftColor: theme.colors.borderLight,
    paddingLeft: theme.spacing.sm,
  },
  metricBlockRTL: {
    borderRightWidth: 1,
    borderRightColor: theme.colors.borderLight,
    paddingRight: theme.spacing.sm,
  },
  budgetValue: {
    fontSize: theme.responsiveTypography.fontSize.sm,
    fontWeight: theme.typography.fontWeight.bold,
    color: theme.colors.successDark,
  },
  travelersValue: {
    fontSize: theme.responsiveTypography.fontSize.sm,
    fontWeight: theme.typography.fontWeight.bold,
    color: theme.colors.text,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.sm,
    paddingTop: theme.spacing.sm,
    borderTopWidth: 1,
    borderTopColor: theme.colors.borderLight,
  },
  nationalityBlock: {
    flex: 1,
    minWidth: 0,
  },
  nationalityValue: {
    fontSize: theme.responsiveTypography.fontSize.sm,
    fontWeight: theme.typography.fontWeight.semibold,
    color: theme.colors.textSecondary,
  },
  detailsButtonContainer: {
    borderRadius: theme.borderRadius.md,
    flexShrink: 0,
  },
  detailsButtonContainerStacked: {
    width: '100%',
  },
  detailsButton: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.borderRadius.md,
  },
  detailsButtonSoft: {
    backgroundColor: theme.colors.primaryLight,
    borderColor: theme.colors.primary,
    borderWidth: 1,
  },
  detailsButtonSolid: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  detailsButtonText: {
    fontSize: theme.responsiveTypography.fontSize.xs,
    fontWeight: theme.typography.fontWeight.bold,
    color: theme.colors.primaryDark,
  },
  detailsButtonTextSolid: {
    color: theme.colors.textWhite,
  },

  // ---- Empty state ----
  emptyCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.xl,
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
    padding: theme.spacing.xl,
    alignItems: 'center',
    gap: theme.spacing.xs,
    marginTop: theme.spacing.xs,
    ...theme.shadows.sm,
  },
  emptyTitle: {
    fontSize: theme.responsiveTypography.fontSize.sm,
    fontWeight: theme.typography.fontWeight.bold,
    color: theme.colors.text,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: theme.responsiveTypography.fontSize.xs,
    color: theme.colors.textLight,
    textAlign: 'center',
  },

  // ---- Scroll to top ----
  scrollToTopButton: {
    position: 'absolute',
    bottom: theme.spacing.lg,
    backgroundColor: theme.colors.primary,
    width: theme.responsiveComponents.button.height,
    height: theme.responsiveComponents.button.height,
    borderRadius: theme.borderRadius.round,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 999,
    ...theme.shadows.lg,
  },
  scrollToTopLeft: {
    left: theme.spacing.lg,
  },
  scrollToTopRight: {
    right: theme.spacing.lg,
  },
});

export default AgentSearchTravelRequestsScreen;
