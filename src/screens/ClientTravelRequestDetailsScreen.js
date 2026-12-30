import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Share,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import format from 'date-fns/format';
import { Dropdown } from 'react-native-element-dropdown';
import { Text, Icon } from '../components/rne';
import supabase from '../config/supabase';
import { inDateReq } from '../utils/dateUtils';
import { checkUserRole, signOut } from '../utils/auth';
import { showAlert } from '../components/ShowAlert';
import { theme, breakpoints } from '../styles/theme';
import { useTranslation } from '../config/localization';
import { ScreenContainer, LoadingState, EmptyState } from '../components/ui';

const MAX_CONTENT_WIDTH = 520;
const REQUEST_DESKTOP_MAX_WIDTH = 720;
const OFFERS_TWO_COL_MAX_WIDTH = 960;
const OFFERS_THREE_COL_MAX_WIDTH = 1180;

// react-native-element-dropdown renders a non-scrollable list on web by
// default. Force a real ScrollView so long lists can scroll.
const dropdownScrollComponent = (props) => <ScrollView {...props} />;
const dropdownListProps = { renderScrollComponent: dropdownScrollComponent };

const isArabicText = (language, title) =>
  language === 'ar' || /[\u0600-\u06FF]/.test(title || '');

/**
 * Redesigned client travel request details screen.
 * Compact request summary card + compact offers section.
 */
export default function ClientTravelRequestDetailsScreen({ route, navigation }) {
  const { t, language } = useTranslation();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const { id } = route.params;

  const gridColumns =
    windowWidth < breakpoints.lg ? 1 : windowWidth < breakpoints.xl ? 2 : 3;
  const gridItemWidth =
    gridColumns === 1 ? '100%' : gridColumns === 2 ? '48%' : '31.5%';
  const requestMaxWidth =
    gridColumns === 1 ? MAX_CONTENT_WIDTH : REQUEST_DESKTOP_MAX_WIDTH;
  const offersMaxWidth =
    gridColumns === 1
      ? MAX_CONTENT_WIDTH
      : gridColumns === 2
      ? OFFERS_TWO_COL_MAX_WIDTH
      : OFFERS_THREE_COL_MAX_WIDTH;

  const [request, setRequest] = useState(null);
  const [offers, setOffers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [requestSectionExpanded, setRequestSectionExpanded] = useState(false);
  const [offersSectionExpanded, setOffersSectionExpanded] = useState(true);
  const [refreshingOffers, setRefreshingOffers] = useState(false);
  const [visitedOffers, setVisitedOffers] = useState({});

  // Sort state
  const [sortField, setSortField] = useState('created_at');
  const [sortDirection, setSortDirection] = useState('desc');

  const isRTL = useMemo(
    () => isArabicText(language, t('ClientTravelRequestDetailsScreen', 'title')),
    [language, t]
  );

  const sortFieldOptions = [
    { label: t('ClientTravelRequestDetailsScreen', 'createdDate'), value: 'created_at' },
    { label: t('ClientTravelRequestDetailsScreen', 'updatedDate'), value: 'updated_at' },
    { label: t('ClientTravelRequestDetailsScreen', 'maxCost'), value: 'max_cost' },
    { label: t('ClientTravelRequestDetailsScreen', 'minCost'), value: 'min_cost' },
    { label: t('ClientTravelRequestDetailsScreen', 'maxRating'), value: 'max_rating' },
    { label: t('ClientTravelRequestDetailsScreen', 'minRating'), value: 'min_rating' },
    { label: t('ClientTravelRequestDetailsScreen', 'numberOfHotels'), value: 'num_of_hotels' },
  ];

  const sortDirectionOptions = [
    { label: t('ClientTravelRequestDetailsScreen', 'biggerFirst'), value: 'desc' },
    { label: t('ClientTravelRequestDetailsScreen', 'smallerFirst'), value: 'asc' },
  ];

  const offerUpToDateState = (offer) => {
    if (!request) return '';
    if (new Date(offer.updated_at) < new Date(request.updated_at)) {
      return t('ClientTravelRequestDetailsScreen', 'beforeLastUpdate');
    }
    if (offer.new_update) {
      return t('ClientTravelRequestDetailsScreen', 'newUpdates');
    }
    return t('ClientTravelRequestDetailsScreen', 'upToDate');
  };

  const getSortedOffers = () => {
    if (!offers || offers.length === 0) return [];

    return [...offers].sort((a, b) => {
      let valueA;
      let valueB;

      if (sortField === 'created_at' || sortField === 'updated_at') {
        valueA = new Date(a[sortField]).getTime();
        valueB = new Date(b[sortField]).getTime();
      } else {
        valueA = a[sortField];
        valueB = b[sortField];
      }

      if (valueA === null || valueA === undefined) {
        valueA = sortDirection === 'asc' ? Infinity : -Infinity;
      }
      if (valueB === null || valueB === undefined) {
        valueB = sortDirection === 'asc' ? Infinity : -Infinity;
      }

      if (sortDirection === 'asc') {
        return valueA - valueB;
      }
      return valueB - valueA;
    });
  };

  // Check if user is a client
  useEffect(() => {
    const checkRole = async () => {
      const isClient = await checkUserRole('client');
      if (!isClient) {
        showAlert(t('ClientTravelRequestDetailsScreen', 'accessDenied'));
        navigation.goBack();
      }
    };

    checkRole();
  }, [id]);

  // Fetch travel request details and offers
  useEffect(() => {
    const fetchRequestDetails = async () => {
      try {
        setLoading(true);

        const {
          data: { session },
        } = await supabase.auth.getSession();
        const user = session?.user;
        if (!user) {
          showAlert(
            t('ClientTravelRequestDetailsScreen', 'error'),
            t('ClientTravelRequestDetailsScreen', 'userNotFound')
          );
          await signOut(navigation);
          return;
        }

        const { data: requestData, error: requestError } = await supabase
          .from('travel_requests_agent')
          .select('*')
          .eq('id', id)
          .eq('creator_id', user.id)
          .single();

        if (requestError) throw requestError;
        if (!requestData) {
          throw new Error(t('ClientTravelRequestDetailsScreen', 'requestNotFound'));
        }

        setRequest(requestData);

        const { data: offersData, error: offersError } = await supabase
          .from('offers')
          .select('*')
          .eq('request_id', id)
          .order('created_at', { ascending: false });

        if (offersError) throw offersError;
        setOffers(offersData || []);

        if (requestData.new_offers) {
          const { error: updateError } = await supabase
            .from('travel_requests')
            .update({ new_offers: false })
            .eq('id', id);

          if (updateError) {
            console.error('Error updating new_offers status:', updateError);
          }
        }
      } catch (error) {
        console.error('Error fetching request details:', error.message);
        showAlert(
          t('ClientTravelRequestDetailsScreen', 'error'),
          t('ClientTravelRequestDetailsScreen', 'failedLoadRequestDetails'),
          [
            {
              text: t('ClientTravelRequestDetailsScreen', 'tryAgain'),
              onPress: () => {
                setTimeout(() => fetchRequestDetails(), 100);
              },
            },
            { text: t('ClientTravelRequestDetailsScreen', 'cancel'), style: 'cancel' },
          ]
        );
      } finally {
        setLoading(false);
      }
    };

    fetchRequestDetails();
  }, [id]);

  const viewOfferDetails = (offerId) => {
    setVisitedOffers((prev) => ({ ...prev, [offerId]: true }));
    navigation.navigate('ClientOfferDetails', { offerId });
  };

  const refreshOffers = async () => {
    try {
      setRefreshingOffers(true);

      if (offers.length > 0) {
        const sortedOffers = [...offers].sort(
          (a, b) => new Date(b.updated_at) - new Date(a.updated_at)
        );
        const updatedAtFilter = sortedOffers[0].updated_at;

        const { data: newOffersData, error: newOffersError } = await supabase
          .from('offers')
          .select(
            `id, num_of_hotels, status, min_rating, max_rating, min_cost, max_cost,
             updated_at, created_at, new_update`
          )
          .eq('request_id', id)
          .gt('updated_at', updatedAtFilter)
          .order('created_at', { ascending: false });

        if (newOffersError) throw newOffersError;

        if (newOffersData && newOffersData.length > 0) {
          setOffers((prevOffers) => {
            const existingOffersMap = {};
            prevOffers.forEach((offer) => {
              existingOffersMap[offer.id] = true;
            });

            let updateCount = 0;
            let newCount = 0;

            const updatedOffers = newOffersData.map((newOffer) => {
              if (existingOffersMap[newOffer.id]) {
                updateCount++;
              } else {
                newCount++;
              }
              return newOffer;
            });

            const result = prevOffers.filter(
              (offer) =>
                !updatedOffers.some((updatedOffer) => updatedOffer.id === offer.id)
            );
            result.push(...updatedOffers);
            result.sort(
              (a, b) => new Date(b.updated_at) - new Date(a.updated_at)
            );

            if (updateCount > 0 && newCount > 0) {
              showAlert(
                `${newCount} ${t('ClientTravelRequestDetailsScreen', 'newOffer')}${
                  newCount > 1 ? 's' : ''
                } ${t('ClientTravelRequestDetailsScreen', 'and')} ${updateCount} ${t(
                  'ClientTravelRequestDetailsScreen',
                  'updatedOffer'
                )}${updateCount > 1 ? 's' : ''} ${t(
                  'ClientTravelRequestDetailsScreen',
                  'found'
                )}!`
              );
            } else if (updateCount > 0) {
              showAlert(
                `${updateCount} ${t(
                  'ClientTravelRequestDetailsScreen',
                  'offer'
                )}${updateCount > 1 ? 's' : ''} ${t(
                  'ClientTravelRequestDetailsScreen',
                  'haveBeenUpdated'
                )}!`
              );
            } else if (newCount > 0) {
              showAlert(
                `${newCount} ${t(
                  'ClientTravelRequestDetailsScreen',
                  'newOffer'
                )}${newCount > 1 ? 's' : ''} ${t(
                  'ClientTravelRequestDetailsScreen',
                  'found'
                )}!`
              );
            }

            return result;
          });
        } else {
          showAlert(t('ClientTravelRequestDetailsScreen', 'noOffersUpdatesAvailable'));
        }
      } else {
        const { data: allOffersData, error: allOffersError } = await supabase
          .from('offers')
          .select(
            `id, num_of_hotels, status, min_rating, max_rating, min_cost, max_cost,
             updated_at, created_at, new_update`
          )
          .eq('request_id', id)
          .order('created_at', { ascending: false });

        if (allOffersError) throw allOffersError;
        setOffers(allOffersData || []);

        if (!allOffersData || allOffersData.length === 0) {
          showAlert(t('ClientTravelRequestDetailsScreen', 'noOffersAvailableYet'));
        }
      }
    } catch (error) {
      console.error('Error refreshing offers:', error.message);
      showAlert(t('ClientTravelRequestDetailsScreen', 'failedRefreshOffers'));
    } finally {
      setRefreshingOffers(false);
    }
  };

  const handleEditRequest = () => {
    showAlert(
      t('ClientTravelRequestDetailsScreen', 'editRequest'),
      t('ClientTravelRequestDetailsScreen', 'areYouSureEditRequest'),
      [
        {
          text: t('ClientTravelRequestDetailsScreen', 'cancel'),
          style: 'cancel',
        },
        {
          text: t('ClientTravelRequestDetailsScreen', 'edit'),
          onPress: () =>
            navigation.navigate('ClientTabs', {
              screen: 'NewRequest',
              params: { requestId: id },
            }),
        },
      ]
    );
  };

  const handleDeleteRequest = () => {
    showAlert(
      t('ClientTravelRequestDetailsScreen', 'deleteRequest'),
      t('ClientTravelRequestDetailsScreen', 'areYouSureDeleteRequest'),
      [
        {
          text: t('ClientTravelRequestDetailsScreen', 'cancel'),
          style: 'cancel',
        },
        {
          text: t('ClientTravelRequestDetailsScreen', 'delete'),
          style: 'destructive',
          onPress: async () => {
            try {
              setLoading(true);

              const { error } = await supabase
                .from('travel_requests')
                .delete()
                .eq('id', id);

              if (error) throw error;

              showAlert(
                t('ClientTravelRequestDetailsScreen', 'success'),
                t('ClientTravelRequestDetailsScreen', 'travelRequestDeletedSuccessfully')
              );
              navigation.popTo('ClientTabs', { screen: 'Requests' });
            } catch (error) {
              console.error('Error deleting travel request:', error.message);
              showAlert(
                t('ClientTravelRequestDetailsScreen', 'error'),
                t('ClientTravelRequestDetailsScreen', 'failedDeleteTravelRequest')
              );
            } finally {
              setLoading(false);
            }
          },
        },
      ]
    );
  };

  const shareRequest = async () => {
    if (!request) return;

    try {
      const requestUrl = `https://alghorfa.net/travel-request/${id}`;
      const simpleText = `${t(
        'ClientTravelRequestDetailsScreen',
        'travelRequestLabel'
      )} ${request.country_name}${request.area_name ? `, ${request.area_name}` : ''}
${t('ClientTravelRequestDetailsScreen', 'travelers')}: ${request.adults} ${t(
        'ClientTravelRequestDetailsScreen',
        'adults'
      )}${
        request.children?.length > 0
          ? `, ${request.children.length} ${t(
              'ClientTravelRequestDetailsScreen',
              'children'
            )}`
          : ''
      }
${t('ClientTravelRequestDetailsScreen', 'budgetLabel')} $${request.min_budget} - $${
        request.max_budget
      }
${requestUrl}`;

      if (Platform.OS === 'ios' || Platform.OS === 'android') {
        await Share.share({
          message: simpleText,
          title: t('ClientTravelRequestDetailsScreen', 'travelRequestTitle'),
          url: requestUrl,
        });
      } else if (Platform.OS === 'web' && navigator.share) {
        await navigator.share({
          title: t('ClientTravelRequestDetailsScreen', 'travelRequestTitle'),
          text: simpleText,
          url: requestUrl,
        });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(simpleText);
        showAlert(
          t('ClientTravelRequestDetailsScreen', 'success'),
          t('ClientTravelRequestDetailsScreen', 'requestCopiedToClipboard')
        );
      }
    } catch (error) {
      if (error.name !== 'AbortError') {
        console.error('Error sharing:', error);
        showAlert(
          t('ClientTravelRequestDetailsScreen', 'error'),
          t('ClientTravelRequestDetailsScreen', 'failedToShareRequest')
        );
      }
    }
  };

  if (loading) {
    return (
      <ScreenContainer>
        <LoadingState />
      </ScreenContainer>
    );
  }

  if (!request) {
    return (
      <ScreenContainer>
        <EmptyState
          icon="document-text-outline"
          title={t('ClientTravelRequestDetailsScreen', 'requestNotFound')}
        />
      </ScreenContainer>
    );
  }

  // Text alignment helpers (the app mirrors RTL manually per screen)
  const labelAlign = isRTL
    ? { textAlign: 'right', writingDirection: 'rtl' }
    : { textAlign: 'left' };
  const ltrValueAlign = {
    writingDirection: 'ltr',
    textAlign: isRTL ? 'right' : 'left',
  };
  const centerLtrAlign = { textAlign: 'center', writingDirection: 'ltr' };

  const wrappable = Platform.select({
    web: { wordBreak: 'break-word', overflowWrap: 'anywhere' },
    default: null,
  });

  const kids = Array.isArray(request.children)
    ? request.children
    : request.children !== null && request.children !== undefined
    ? [request.children]
    : [];
  const hasChildren = kids.length > 0;

  const destinationTitle = `${request.country_name || ''}${
    request.area_name ? `, ${request.area_name}` : ''
  }`;
  const nationality = request.travelers_nationality_name || '';
  const notSpecified = t('ClientTravelRequestDetailsScreen', 'notSpecified');

  const formatDate = (date) => {
    if (!date) return '';
    try {
      return format(new Date(date), 'MMM dd, yyyy');
    } catch (error) {
      return '';
    }
  };
  const dateRange = `${formatDate(request.start_date)} – ${formatDate(request.end_date)}`;

  const formatRange = (min, max, formatValue) => {
    const hasMin = min !== null && min !== undefined && min !== '';
    const hasMax = max !== null && max !== undefined && max !== '';
    if (hasMin && hasMax) {
      const minText = formatValue(min);
      const maxText = formatValue(max);
      return minText === maxText ? minText : `${minText} – ${maxText}`;
    }
    if (hasMin) return formatValue(min);
    if (hasMax) return formatValue(max);
    return notSpecified;
  };

  const budgetRangeText = formatRange(
    request.min_budget,
    request.max_budget,
    (value) => `$${value}`
  );

  const mealsList = Array.isArray(request.meals)
    ? request.meals.filter(Boolean)
    : typeof request.meals === 'string' && request.meals.trim()
    ? request.meals
        .split(',')
        .map((meal) => meal.trim())
        .filter(Boolean)
    : [];
  const mealsText = mealsList.length
    ? mealsList.join(', ')
    : t('ClientTravelRequestDetailsScreen', 'noMealsSpecified');

  const roomsLabel = `${request.rooms ?? 0} ${
    Number(request.rooms) === 1
      ? t('ClientTravelRequestDetailsScreen', 'room')
      : t('ClientTravelRequestDetailsScreen', 'rooms')
  }`;
  const adultsLabel = `${request.adults ?? 0} ${
    Number(request.adults) === 1
      ? t('ClientTravelRequestDetailsScreen', 'adult')
      : t('ClientTravelRequestDetailsScreen', 'adults')
  }`;
  const childrenChipLabel = `${kids.length} ${
    kids.length === 1
      ? t('ClientTravelRequestDetailsScreen', 'child')
      : t('ClientTravelRequestDetailsScreen', 'children')
  }`;

  const canEdit = inDateReq(request);
  const hasNotes = !!(request.notes && String(request.notes).trim());

  return (
    <View style={styles.root}>
      <ScrollView
        style={styles.flex}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: Math.max(insets.top, 12),
            paddingBottom: Math.max(insets.bottom, 12) + 24,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Request card */}
        <View style={[styles.section, { maxWidth: requestMaxWidth }]}>
          <View style={styles.card}>
            <View style={styles.requestHero}>
              <View style={[styles.heroRow, isRTL && styles.rowReverse]}>
                <View style={[styles.heroMain, isRTL && styles.rowReverse]}>
                  <View style={styles.heroIconWrap}>
                    <Icon
                      name="location-outline"
                      type="ionicon"
                      size={theme.responsiveComponents.icon.medium}
                      color={theme.colors.primary}
                    />
                  </View>
                  <View style={styles.heroTextBox}>
                    <Text
                      style={[
                        styles.heroTitle,
                        labelAlign,
                        styles.wrappableText,
                        wrappable,
                      ]}
                    >
                      {destinationTitle}
                    </Text>
                    <View style={[styles.dateRow, isRTL && styles.rowReverse]}>
                      <Icon
                        name="calendar-outline"
                        type="ionicon"
                        size={theme.responsiveComponents.icon.small}
                        color={theme.colors.textLight}
                      />
                      <Text style={[styles.heroDates, ltrValueAlign]}>
                        {dateRange}
                      </Text>
                    </View>
                  </View>
                </View>

                <View style={[styles.heroActions, isRTL && styles.rowReverse]}>
                  {canEdit && (
                    <TouchableOpacity
                      style={[styles.heroActionButton, styles.editButton]}
                      onPress={handleEditRequest}
                      accessibilityRole="button"
                      accessibilityLabel={t(
                        'ClientTravelRequestDetailsScreen',
                        'edit'
                      )}
                      activeOpacity={0.7}
                    >
                      <Icon
                        name="create-outline"
                        type="ionicon"
                        size={theme.responsiveComponents.icon.medium}
                        color={theme.colors.primary}
                      />
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity
                    style={[styles.heroActionButton, styles.deleteButton]}
                    onPress={handleDeleteRequest}
                    accessibilityRole="button"
                    accessibilityLabel={t(
                      'ClientTravelRequestDetailsScreen',
                      'delete'
                    )}
                    activeOpacity={0.7}
                  >
                    <Icon
                      name="trash-outline"
                      type="ionicon"
                      size={theme.responsiveComponents.icon.medium}
                      color={theme.colors.error}
                    />
                  </TouchableOpacity>
                </View>
              </View>

              {/* Quick summary chips */}
              <View style={[styles.chipsRow, isRTL && styles.rowReverse]}>
                <View style={[styles.chip, styles.chipAdults]}>
                  <Text style={[styles.chipText, styles.chipAdultsText, labelAlign]}>
                    {adultsLabel}
                  </Text>
                </View>
                {hasChildren && (
                  <View style={[styles.chip, styles.chipChildren]}>
                    <Text
                      style={[styles.chipText, styles.chipChildrenText, labelAlign]}
                    >
                      {childrenChipLabel}
                    </Text>
                  </View>
                )}
                <View style={[styles.chip, styles.chipBudget]}>
                  <Text style={[styles.chipText, styles.chipBudgetText, centerLtrAlign]}>
                    {budgetRangeText}
                  </Text>
                </View>
                <View style={[styles.chip, styles.chipRating]}>
                  <Text style={[styles.chipText, styles.chipRatingText, labelAlign]}>
                    {`${request.hotel_rating ?? '-'} ${t(
                      'ClientTravelRequestDetailsScreen',
                      'stars'
                    )} ★`}
                  </Text>
                </View>
              </View>
            </View>

            {/* Details header */}
            <View style={[styles.detailsHeader, isRTL && styles.rowReverse]}>
              <TouchableOpacity
                style={styles.detailsHeaderTitleWrap}
                onPress={() => setRequestSectionExpanded((prev) => !prev)}
                accessibilityRole="button"
                activeOpacity={0.7}
              >
                <Text style={[styles.detailsHeaderTitle, labelAlign]}>
                  {t('ClientTravelRequestDetailsScreen', 'requestDetails')}
                </Text>
              </TouchableOpacity>
              <View style={[styles.detailsHeaderActions, isRTL && styles.rowReverse]}>
                <TouchableOpacity
                  style={styles.headerIconButton}
                  onPress={shareRequest}
                  accessibilityRole="button"
                  accessibilityLabel={t(
                    'ClientTravelRequestDetailsScreen',
                    'shareRequest'
                  )}
                  activeOpacity={0.7}
                >
                  <Icon
                    name="share-social-outline"
                    type="ionicon"
                    size={theme.responsiveComponents.icon.large}
                    color={theme.colors.primary}
                  />
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.chevronButton}
                  onPress={() => setRequestSectionExpanded((prev) => !prev)}
                  accessibilityRole="button"
                  activeOpacity={0.7}
                >
                  <Icon
                    name={requestSectionExpanded ? 'chevron-up' : 'chevron-down'}
                    type="ionicon"
                    size={theme.responsiveComponents.icon.large}
                    color={theme.colors.textLight}
                  />
                </TouchableOpacity>
              </View>
            </View>

            {/* Details body */}
            {requestSectionExpanded && (
              <View style={styles.detailsBody}>
                {/* Destination */}
                <View style={styles.detailRow}>
                  <Text style={[styles.detailLabel, labelAlign]}>
                    {t('ClientTravelRequestDetailsScreen', 'destination')}
                  </Text>
                  <Text
                    style={[
                      styles.detailValue,
                      labelAlign,
                      styles.wrappableText,
                      wrappable,
                    ]}
                  >
                    {destinationTitle}
                  </Text>
                </View>

                {/* Nationality */}
                <View style={styles.detailRow}>
                  <Text style={[styles.detailLabel, labelAlign]}>
                    {t('ClientTravelRequestDetailsScreen', 'nationality')}
                  </Text>
                  <Text
                    style={[
                      styles.detailValue,
                      labelAlign,
                      styles.wrappableText,
                      wrappable,
                    ]}
                  >
                    {nationality || notSpecified}
                  </Text>
                </View>

                {/* Children ages only (counts are already in the chips above) */}
                {hasChildren && (
                  <View style={styles.detailRow}>
                    <Text style={[styles.detailLabel, labelAlign]}>
                      {t('ClientTravelRequestDetailsScreen', 'childrenAges')}
                    </Text>
                    <Text
                      style={[
                        styles.detailValue,
                        ltrValueAlign,
                        styles.wrappableText,
                        wrappable,
                      ]}
                    >
                      {kids.join(', ')}
                    </Text>
                  </View>
                )}

                {/* Hotel information */}
                <View style={styles.detailRow}>
                  <Text style={[styles.detailLabel, labelAlign]}>
                    {t('ClientTravelRequestDetailsScreen', 'hotelInformation')}
                  </Text>
                  <View style={[styles.hotelMetaRow, isRTL && styles.rowReverse]}>
                    <Text style={[styles.detailValueStrong, labelAlign]}>
                      {`${request.hotel_rating ?? '-'} ${t(
                        'ClientTravelRequestDetailsScreen',
                        'stars'
                      )} `}
                      <Text style={styles.starText}>★</Text>
                    </Text>
                    <Text style={styles.metaDot}>•</Text>
                    <Text style={[styles.detailValueStrong, labelAlign]}>
                      {roomsLabel}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.detailSubText,
                      labelAlign,
                      styles.wrappableText,
                      wrappable,
                    ]}
                  >
                    <Text style={styles.detailSubLabel}>
                      {t('ClientTravelRequestDetailsScreen', 'meals')}:{' '}
                    </Text>
                    <Text style={styles.detailSubValue}>{mealsText}</Text>
                  </Text>
                </View>

                {/* Budget */}
                <View
                  style={[
                    styles.detailRow,
                    styles.budgetRow,
                    !hasNotes && styles.detailRowLast,
                    isRTL && styles.rowReverse,
                  ]}
                >
                  <Text style={[styles.detailLabel, styles.budgetLabel, labelAlign]}>
                    {t('ClientTravelRequestDetailsScreen', 'budget')}
                  </Text>
                  <View style={[styles.budgetValues, isRTL && styles.rowReverse]}>
                    <Text style={[styles.budgetMeta, labelAlign]}>
                      {t('ClientTravelRequestDetailsScreen', 'minShort')}:
                    </Text>
                    <Text style={[styles.budgetAmount, styles.ltrText]}>
                      ${request.min_budget ?? '-'}
                    </Text>
                    <Text style={styles.metaDot}>•</Text>
                    <Text style={[styles.budgetMeta, labelAlign]}>
                      {t('ClientTravelRequestDetailsScreen', 'maxShort')}:
                    </Text>
                    <Text style={[styles.budgetAmount, styles.ltrText]}>
                      ${request.max_budget ?? '-'}
                    </Text>
                  </View>
                </View>

                {/* Notes */}
                {hasNotes && (
                  <View style={[styles.detailRow, styles.detailRowLast]}>
                    <Text style={[styles.detailLabel, labelAlign]}>
                      {t('ClientTravelRequestDetailsScreen', 'notes')}
                    </Text>
                    <Text
                      style={[
                        styles.detailValue,
                        styles.notesText,
                        labelAlign,
                        styles.wrappableText,
                        wrappable,
                      ]}
                    >
                      {request.notes}
                    </Text>
                  </View>
                )}
              </View>
            )}
          </View>
        </View>

        {/* Offers section */}
        <View style={[styles.section, { maxWidth: offersMaxWidth }]}>
          <View style={styles.card}>
            <View style={[styles.offersHeader, isRTL && styles.rowReverse]}>
              <View style={[styles.offersHeaderLeft, isRTL && styles.rowReverse]}>
                <Text style={[styles.offersTitle, labelAlign]}>
                  {t('ClientTravelRequestDetailsScreen', 'offers')}
                </Text>
                <View style={styles.countBadge}>
                  <Text style={[styles.countBadgeText, centerLtrAlign]}>
                    {offers.length}
                  </Text>
                </View>
              </View>

              <View style={[styles.offersHeaderRight, isRTL && styles.rowReverse]}>
                <TouchableOpacity
                  style={[
                    styles.refreshButton,
                    refreshingOffers && styles.disabledButton,
                  ]}
                  onPress={refreshOffers}
                  disabled={refreshingOffers}
                  accessibilityRole="button"
                  activeOpacity={0.75}
                >
                  <Icon
                    name="refresh-outline"
                    type="ionicon"
                    size={theme.responsiveComponents.icon.medium}
                    color={theme.colors.primary}
                  />
                  <Text style={styles.refreshButtonText} numberOfLines={1}>
                    {refreshingOffers
                      ? t('ClientTravelRequestDetailsScreen', 'loading')
                      : t('ClientTravelRequestDetailsScreen', 'refreshOffersBtn')}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.chevronButton}
                  onPress={() => setOffersSectionExpanded((prev) => !prev)}
                  accessibilityRole="button"
                  activeOpacity={0.7}
                >
                  <Icon
                    name={offersSectionExpanded ? 'chevron-up' : 'chevron-down'}
                    type="ionicon"
                    size={theme.responsiveComponents.icon.large}
                    color={theme.colors.textLight}
                  />
                </TouchableOpacity>
              </View>
            </View>

            {offersSectionExpanded && (
              <View style={styles.offersBody}>
                {offers.length > 0 && (
                  <View style={[styles.sortRow, isRTL && styles.rowReverse]}>
                    <Text style={[styles.sortLabel, labelAlign]}>
                      {t('ClientTravelRequestDetailsScreen', 'sortBy')}
                    </Text>
                    <View style={styles.sortDropdownWrap}>
                      <Dropdown
                        data={sortFieldOptions}
                        labelField="label"
                        valueField="value"
                        value={sortField}
                        onChange={(item) => setSortField(item.value)}
                        style={styles.sortDropdown}
                        placeholderStyle={styles.sortDropdownPlaceholder}
                        selectedTextStyle={[
                          styles.sortDropdownText,
                          isRTL && styles.rtlText,
                        ]}
                        containerStyle={styles.dropdownContainer}
                        itemTextStyle={isRTL ? styles.rtlText : undefined}
                        autoScroll={false}
                        flatListProps={dropdownListProps}
                      />
                    </View>
                    <View style={styles.sortDropdownWrap}>
                      <Dropdown
                        data={sortDirectionOptions}
                        labelField="label"
                        valueField="value"
                        value={sortDirection}
                        onChange={(item) => setSortDirection(item.value)}
                        style={styles.sortDropdown}
                        placeholderStyle={styles.sortDropdownPlaceholder}
                        selectedTextStyle={[
                          styles.sortDropdownText,
                          isRTL && styles.rtlText,
                        ]}
                        containerStyle={styles.dropdownContainer}
                        itemTextStyle={isRTL ? styles.rtlText : undefined}
                        autoScroll={false}
                        flatListProps={dropdownListProps}
                      />
                    </View>
                  </View>
                )}

                {offers.length > 0 ? (
                  <View style={[styles.offersGrid, isRTL && styles.rowReverse]}>
                    {getSortedOffers().map((offer, index) => {
                      const isNotViewed = offer.status === 'not viewed';
                      const statusLabel = `${offerUpToDateState(offer)} • ${
                        isNotViewed
                          ? t('ClientTravelRequestDetailsScreen', 'notViewed')
                          : t('ClientTravelRequestDetailsScreen', 'viewed')
                      }`;
                      const priceRange = formatRange(
                        offer.min_cost,
                        offer.max_cost,
                        (value) => `$${value}`
                      );
                      const ratingRange = formatRange(
                        offer.min_rating,
                        offer.max_rating,
                        (value) =>
                          `${value} ${t(
                            'ClientTravelRequestDetailsScreen',
                            'stars'
                          )}`
                      );

                      return (
                        <View
                          key={offer.id ?? index}
                          style={[styles.offerCard, { width: gridItemWidth }]}
                        >
                          <View
                            style={[
                              styles.offerHeader,
                              isRTL && styles.rowReverse,
                            ]}
                          >
                            <Text style={[styles.offerTitle, labelAlign]}>
                              {t('ClientTravelRequestDetailsScreen', 'offer')} #
                              {index + 1}
                            </Text>
                            <View
                              style={[
                                styles.statusBadge,
                                isNotViewed
                                  ? styles.statusBadgeWarning
                                  : styles.statusBadgeSuccess,
                              ]}
                            >
                              <Text
                                style={[
                                  styles.statusBadgeText,
                                  isNotViewed
                                    ? styles.statusBadgeWarningText
                                    : styles.statusBadgeSuccessText,
                                  labelAlign,
                                ]}
                              >
                                {statusLabel}
                              </Text>
                            </View>
                          </View>

                          <View
                            style={[
                              styles.offerMetrics,
                              isRTL && styles.rowReverse,
                            ]}
                          >
                            <View style={styles.metricTile}>
                              <Text style={[styles.metricLabel, labelAlign]}>
                                {t(
                                  'ClientTravelRequestDetailsScreen',
                                  'priceRange'
                                )}
                              </Text>
                              <Text
                                style={[styles.metricValuePrice, ltrValueAlign]}
                              >
                                {priceRange}
                              </Text>
                            </View>
                            <View style={styles.metricTile}>
                              <Text style={[styles.metricLabel, labelAlign]}>
                                {t(
                                  'ClientTravelRequestDetailsScreen',
                                  'hotelsRating'
                                )}
                              </Text>
                              <View
                                style={[
                                  styles.ratingValueRow,
                                  isRTL && styles.rowReverse,
                                ]}
                              >
                                <Text style={[styles.metricValue, labelAlign]}>
                                  {ratingRange}
                                </Text>
                                <Text style={styles.starText}>★</Text>
                              </View>
                            </View>
                          </View>

                          <View
                            style={[
                              styles.offerFooter,
                              isRTL && styles.rowReverse,
                            ]}
                          >
                            <Text style={[styles.hotelsCountText, labelAlign]}>
                              {t(
                                'ClientTravelRequestDetailsScreen',
                                'hotelsLabel'
                              )}
                              :{' '}
                              <Text style={styles.hotelsCountValue}>
                                {offer.num_of_hotels ?? 0}
                              </Text>
                            </Text>
                            <TouchableOpacity
                              style={[
                                styles.viewDetailsButton,
                                visitedOffers[offer.id] &&
                                  styles.viewDetailsButtonVisited,
                              ]}
                              onPress={() => viewOfferDetails(offer.id)}
                              accessibilityRole="button"
                              activeOpacity={0.8}
                            >
                              <Text style={styles.viewDetailsButtonText}>
                                {t(
                                  'ClientTravelRequestDetailsScreen',
                                  'viewDetails'
                                )}
                              </Text>
                            </TouchableOpacity>
                          </View>
                        </View>
                      );
                    })}
                  </View>
                ) : (
                  <Text style={[styles.emptyOffersText, labelAlign]}>
                    {t(
                      'ClientTravelRequestDetailsScreen',
                      'noOffersYetForThisRequest'
                    )}
                  </Text>
                )}
              </View>
            )}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  flex: {
    flex: 1,
  },
  rowReverse: {
    flexDirection: 'row-reverse',
  },
  rtlText: {
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  ltrText: {
    writingDirection: 'ltr',
  },
  scrollContent: {
    flexGrow: 1,
  },
  section: {
    width: '100%',
    maxWidth: MAX_CONTENT_WIDTH,
    alignSelf: 'center',
    paddingHorizontal: theme.spacing.md,
    marginBottom: theme.spacing.md,
  },

  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.xl + 2,
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
    overflow: 'hidden',
    ...theme.shadows.sm,
  },

  // Request card
  requestHero: {
    padding: theme.spacing.md,
    gap: theme.spacing.md,
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: theme.spacing.sm + 2,
  },
  heroMain: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing.sm + 2,
  },
  heroIconWrap: {
    width: 44,
    height: 44,
    borderRadius: theme.borderRadius.xl,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.primaryLight,
    flexShrink: 0,
    marginTop: 2,
  },
  heroTextBox: {
    flex: 1,
    minWidth: 0,
  },
  heroTitle: {
    fontSize: theme.responsiveTypography.fontSize.md,
    fontWeight: '800',
    color: theme.colors.text,
    lineHeight: 21,
  },
  wrappableText: {
    flexShrink: 1,
    minWidth: 0,
    flexWrap: 'wrap',
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
  heroDates: {
    flexShrink: 1,
    fontSize: theme.responsiveTypography.fontSize.xs,
    fontWeight: '500',
    color: theme.colors.textSecondary,
  },
  heroActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
  },
  heroActionButton: {
    width: 40,
    height: 40,
    borderRadius: theme.borderRadius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editButton: {
    backgroundColor: theme.colors.primaryLight,
  },
  deleteButton: {
    backgroundColor: theme.colors.errorLight,
  },

  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.sm,
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
  },
  chipText: {
    fontSize: theme.responsiveTypography.fontSize.xs,
    fontWeight: '700',
  },
  chipAdults: {
    backgroundColor: '#EFF6FF',
    borderColor: '#DBEAFE',
  },
  chipAdultsText: {
    color: '#1D4ED8',
  },
  chipChildren: {
    backgroundColor: '#EEF2FF',
    borderColor: '#E0E7FF',
  },
  chipChildrenText: {
    color: '#4338CA',
  },
  chipBudget: {
    backgroundColor: '#ECFDF5',
    borderColor: '#D1FAE5',
  },
  chipBudgetText: {
    color: '#047857',
  },
  chipRating: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
  },
  chipRatingText: {
    color: '#B45309',
  },

  detailsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm + 2,
    backgroundColor: theme.colors.surfaceAlt,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: theme.colors.borderLight,
  },
  detailsHeaderTitleWrap: {
    flex: 1,
    minWidth: 0,
  },
  detailsHeaderTitle: {
    fontSize: theme.responsiveTypography.fontSize.sm,
    fontWeight: '700',
    color: theme.colors.text,
  },
  detailsHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
  },
  headerIconButton: {
    width: 44,
    height: 44,
    borderRadius: theme.borderRadius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chevronButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.borderRadius.lg,
  },

  detailsBody: {
    paddingHorizontal: theme.spacing.md,
  },
  detailRow: {
    paddingVertical: theme.spacing.md - 2,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderLight,
  },
  detailRowLast: {
    borderBottomWidth: 0,
  },
  detailLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: theme.colors.primaryDark,
    marginBottom: 4,
  },
  detailValue: {
    fontSize: theme.responsiveTypography.fontSize.md,
    fontWeight: '600',
    color: theme.colors.text,
    lineHeight: 22,
  },
  detailValueStrong: {
    fontSize: theme.responsiveTypography.fontSize.md,
    fontWeight: '700',
    color: theme.colors.text,
  },
  starText: {
    color: theme.colors.highlight,
  },
  hotelMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  detailSubText: {
    marginTop: theme.spacing.sm,
    fontSize: theme.responsiveTypography.fontSize.sm,
    color: theme.colors.textSecondary,
    lineHeight: 20,
  },
  detailSubLabel: {
    fontWeight: '700',
    color: theme.colors.primaryDark,
  },
  detailSubValue: {
    fontWeight: '700',
    color: theme.colors.text,
  },
  budgetRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: theme.spacing.sm,
  },
  budgetLabel: {
    marginBottom: 0,
  },
  budgetValues: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  budgetMeta: {
    fontSize: theme.responsiveTypography.fontSize.sm,
    fontWeight: '600',
    color: theme.colors.textSecondary,
  },
  budgetAmount: {
    fontSize: theme.responsiveTypography.fontSize.sm,
    fontWeight: '700',
    color: theme.colors.successDark,
  },
  metaDot: {
    fontSize: theme.responsiveTypography.fontSize.xs,
    color: theme.colors.border,
  },
  notesText: {
    fontWeight: '500',
    lineHeight: 21,
  },

  // Offers section
  offersHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.md - 2,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderLight,
  },
  offersHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    flexShrink: 1,
    minWidth: 0,
  },
  offersTitle: {
    fontSize: theme.responsiveTypography.fontSize.md,
    fontWeight: '800',
    color: theme.colors.text,
  },
  countBadge: {
    minWidth: 22,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.text,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: theme.colors.textWhite,
  },
  offersHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
  },
  refreshButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: theme.spacing.md - 2,
    paddingVertical: 8,
    borderRadius: theme.borderRadius.lg,
    backgroundColor: theme.colors.primaryLight,
  },
  refreshButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.colors.primary,
  },
  disabledButton: {
    opacity: 0.6,
  },
  offersBody: {
    padding: theme.spacing.md,
    gap: theme.spacing.md - 4,
  },
  sortRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    padding: 8,
    borderRadius: theme.borderRadius.lg,
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
    backgroundColor: theme.colors.surfaceAlt,
  },
  sortLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: theme.colors.textSecondary,
    flexShrink: 0,
  },
  sortDropdownWrap: {
    flex: 1,
    minWidth: 0,
  },
  sortDropdown: {
    height: 32,
    paddingHorizontal: 8,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
  sortDropdownPlaceholder: {
    fontSize: 11,
    color: theme.colors.textLight,
  },
  sortDropdownText: {
    fontSize: 11,
    fontWeight: '700',
    color: theme.colors.text,
  },
  dropdownContainer: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    ...theme.shadows.md,
  },

  offersGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'stretch',
    gap: theme.spacing.sm + 2,
  },
  offerCard: {
    borderRadius: theme.borderRadius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    overflow: 'hidden',
    backgroundColor: theme.colors.surface,
    justifyContent: 'space-between',
  },
  offerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md - 2,
    paddingVertical: theme.spacing.sm,
    backgroundColor: theme.colors.surfaceAlt,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderLight,
  },
  offerTitle: {
    fontSize: theme.responsiveTypography.fontSize.sm,
    fontWeight: '800',
    color: theme.colors.text,
    flexShrink: 0,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
    flexShrink: 1,
  },
  statusBadgeWarning: {
    backgroundColor: theme.colors.warningLight,
  },
  statusBadgeSuccess: {
    backgroundColor: theme.colors.successLight,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  statusBadgeWarningText: {
    color: '#B45309',
  },
  statusBadgeSuccessText: {
    color: theme.colors.secondaryDark,
  },

  offerMetrics: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    padding: theme.spacing.md - 4,
  },
  metricTile: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: 10,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.borderRadius.lg,
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
    backgroundColor: theme.colors.surfaceAlt,
  },
  metricLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.colors.primaryDark,
    marginBottom: 3,
  },
  metricValuePrice: {
    fontSize: theme.responsiveTypography.fontSize.sm,
    fontWeight: '800',
    color: theme.colors.primary,
    marginTop: 2,
  },
  metricValue: {
    fontSize: theme.responsiveTypography.fontSize.xs,
    fontWeight: '700',
    color: theme.colors.text,
    lineHeight: 19,
  },
  ratingValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 4,
    marginTop: 2,
  },
  offerFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md - 2,
    paddingBottom: theme.spacing.md - 4,
  },
  hotelsCountText: {
    fontSize: 13,
    fontWeight: '700',
    color: theme.colors.primaryDark,
    flexShrink: 1,
  },
  hotelsCountValue: {
    fontWeight: '800',
    color: theme.colors.text,
  },
  viewDetailsButton: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: 10,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 40,
    ...theme.shadows.sm,
  },
  viewDetailsButtonVisited: {
    backgroundColor: theme.colors.textSecondary,
  },
  viewDetailsButtonText: {
    fontSize: theme.responsiveTypography.fontSize.sm,
    fontWeight: '700',
    color: theme.colors.textWhite,
    textAlign: 'center',
  },
  emptyOffersText: {
    fontSize: theme.responsiveTypography.fontSize.sm,
    fontStyle: 'italic',
    color: theme.colors.textSecondary,
    textAlign: 'center',
    paddingVertical: theme.spacing.lg,
  },
});
