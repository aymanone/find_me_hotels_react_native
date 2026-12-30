import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  TouchableOpacity,
  Linking,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text, Icon } from '../components/rne';
import supabase from '../config/supabase';
import { MESSAGING_APPS } from '../config/CONSTANTS';
import { checkUserRole } from '../utils/auth';
import { showAlert } from '../components/ShowAlert';
import { theme, breakpoints } from '../styles/theme';
import { useTranslation } from '../config/localization';
import { ScreenContainer, LoadingState, EmptyState } from '../components/ui';
import OfferNotes from '../components/OfferNotes';

const MAX_CONTENT_WIDTH = 520;
const SUMMARY_MAX_WIDTH = 720;
const AGENT_MAX_WIDTH = 960;
const WIDE_SCREEN_BREAKPOINT = 1400;
const TOAST_DURATION = 1800;

const isArabicText = (language, title) =>
  language === 'ar' || /[\u0600-\u06FF]/.test(title || '');
const updateLastViewed = async (offerId) => {
  const { error } = await supabase.rpc('mark_last_viewed', { p_offer_id: offerId });
  if (error) console.error(error.message);
};

/**
 * Redesigned client offer details screen (test copy).
 * Summary card + two tabs (Hotels / Agent & Company) + sticky action bar.
 */
const ClientOfferDetailsScreen = ({ route, navigation }) => {
  const { t, language } = useTranslation();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const { offerId } = route.params;

  const isWideLayout = windowWidth >= breakpoints.lg;
  const hotelColumns =
    windowWidth < breakpoints.lg
      ? 1
      : windowWidth < WIDE_SCREEN_BREAKPOINT
      ? 2
      : 3;
  const summaryMaxWidth = isWideLayout ? SUMMARY_MAX_WIDTH : MAX_CONTENT_WIDTH;
  const hotelsMaxWidth =
    hotelColumns === 3
      ? 1120
      : hotelColumns === 2
      ? AGENT_MAX_WIDTH
      : MAX_CONTENT_WIDTH;
  const hotelItemWidth =
    hotelColumns === 1 ? '100%' : hotelColumns === 2 ? '48.5%' : '31.5%';
  const showAgentColumns = windowWidth >= breakpoints.lg;

  const [loading, setLoading] = useState(true);
  const [offer, setOffer] = useState(null);
  const [activeTab, setActiveTab] = useState('hotels');
  const [toastVisible, setToastVisible] = useState(false);
  const toastTimerRef = useRef(null);

  const isRTL = useMemo(
    () => isArabicText(language, t('ClientOfferDetailsScreen', 'title')),
    [language, t]
  );

  useEffect(() => {
    let cancelled = false;

    const fetchOfferDetails = async () => {
      try {
        // Only clients with a valid role can view an offer
        const isValidClient = await checkUserRole('client');
        if (!isValidClient) {
          showAlert(
            t('ClientOfferDetailsScreen', 'accessDenied'),
            t('ClientOfferDetailsScreen', 'accessDeniedMessage')
          );
          navigation.goBack();
          return;
        }

        const { data: fetchedOffer, error } = await supabase
          .from('offers')
          .select(`
            num_of_hotels, hotels, offer_notes, client_last_viewed, status, min_rating, max_rating, min_cost, max_cost,
            request_id, updated_at, created_at, start_date, end_date,
            agents!offers_agent_id_fkey (
              first_name, second_name, id, phone_number, messaging_app,
              countries!agents_agent_country_fkey(country_name),
              companies!agents_company_id_fkey (company_name, url, license_num, address,
                company_country:countries!companies_company_country_id_fkey(country_name)
              )
            )
          `)
          .eq('id', offerId)
          .single();

        if (error) {
          console.error('Error fetching offer:', error);
          showAlert(
            t('ClientOfferDetailsScreen', 'error'),
            t('ClientOfferDetailsScreen', 'loadError'),
            [
              {
                text: t('ClientOfferDetailsScreen', 'tryAgain'),
                onPress: () => setTimeout(() => fetchOfferDetails(), 100),
              },
              { text: t('ClientOfferDetailsScreen', 'cancel'), style: 'cancel' },
            ]
          );
          return;
        }

        if (cancelled) return;
        setOffer(fetchedOffer);
        updateLastViewed(offerId); 

        if (fetchedOffer?.status === 'not viewed') {
          supabase
            .rpc('mark_offer_as_viewed', { p_offer_id: offerId, p_status: 'viewed' })
            .then(({ error: markError }) => {
              if (markError) console.error(markError);
            });
        }
      } catch (error) {
        console.error('Error in fetchOfferDetails:', error);
        if (!cancelled) {
          showAlert(
            t('ClientOfferDetailsScreen', 'error'),
            t('ClientOfferDetailsScreen', 'unexpectedError')
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchOfferDetails();
    return () => {
      cancelled = true;
    };
  }, [offerId, navigation]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const showToast = () => {
    setToastVisible(true);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastVisible(false), TOAST_DURATION);
  };

  const markContacted = () => {
    if (!offer) return;
    if (offer.status === 'not viewed' || offer.status === 'viewed') {
      supabase
        .rpc('mark_offer_as_viewed', { p_offer_id: offerId, p_status: 'contacted' })
        .then(({ error }) => {
          if (error) console.error(error);
        });
      setOffer((prev) => (prev ? { ...prev, status: 'contacted' } : prev));
    }
  };

  const copyPhone = async (phoneNumber) => {
    const phone = phoneNumber ? String(phoneNumber).trim() : '';
    if (!phone) {
      showAlert(
        t('ClientOfferDetailsScreen', 'error'),
        t('ClientOfferDetailsScreen', 'noPhoneNumber')
      );
      return;
    }

    markContacted();

    if (
      Platform.OS === 'web' &&
      typeof navigator !== 'undefined' &&
      navigator.clipboard &&
      navigator.clipboard.writeText
    ) {
      try {
        await navigator.clipboard.writeText(phone);
        showToast();
        return;
      } catch (error) {
        // Fall through to the dialer fallback below
      }
    }

    // Android / iOS (and web without clipboard support): fall back to the dialer
    try {
      await Linking.openURL(`tel:${phone.replace(/[^\d+]/g, '')}`);
    } catch (error) {
      console.error('Error opening dialer:', error);
      showAlert(
        t('ClientOfferDetailsScreen', 'error'),
        t('ClientOfferDetailsScreen', 'couldNotOpen')
      );
    }
  };

  const openMessagingApp = async (phoneNumber, app) => {
    const phone = phoneNumber ? String(phoneNumber).trim() : '';
    if (!phone) {
      showAlert(
        t('ClientOfferDetailsScreen', 'error'),
        t('ClientOfferDetailsScreen', 'noPhoneNumber')
      );
      return;
    }

    markContacted();

    const digits = phone.replace(/[^\d+]/g, '');
    const plainDigits = digits.replace(/^\+/, '');
    const appKey = (app || '').toString().trim().toLowerCase();

    let url;
    switch (appKey) {
      case 'whatsapp':
        url = `https://wa.me/${plainDigits}`;
        break;
      case 'telegram':
        url = `https://t.me/+${plainDigits}`;
        break;
      case 'signal':
        url = `signal://chat?phone=${encodeURIComponent(digits)}`;
        break;
      case 'wechat':
        url = `weixin://dl/chat?${digits}`;
        break;
      case 'imo':
        url = `imo://chat?phone=${digits}`;
        break;
      default:
        url = `tel:${digits}`;
    }

    try {
      if (url.startsWith('http') || url.startsWith('tel:')) {
        await Linking.openURL(url);
        return;
      }

      // Custom app scheme: try it first, then fall back to the dialer
      const supported = await Linking.canOpenURL(url);
      await Linking.openURL(supported ? url : `tel:${digits}`);
    } catch (error) {
      console.error(`Error opening ${app || 'phone'}:`, error);
      showAlert(
        t('ClientOfferDetailsScreen', 'error'),
        `${t('ClientOfferDetailsScreen', 'couldNotOpen')} ${app || t('ClientOfferDetailsScreen', 'phoneShort')}`
      );
    }
  };

  const openUrl = async (url) => {
    if (!url) return;
    const fullUrl = /^https?:\/\//i.test(url) ? url : `http://${url}`;
    try {
      const supported = await Linking.canOpenURL(fullUrl);
      if (supported) {
        await Linking.openURL(fullUrl);
      } else {
        showAlert(
          t('ClientOfferDetailsScreen', 'error'),
          `${t('ClientOfferDetailsScreen', 'couldNotOpen')} URL: ${fullUrl}`
        );
      }
    } catch (error) {
      console.error('Error opening URL:', error);
      showAlert(
        t('ClientOfferDetailsScreen', 'error'),
        `${t('ClientOfferDetailsScreen', 'couldNotOpen')} URL: ${fullUrl}`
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

  if (!offer) {
    return (
      <ScreenContainer>
        <EmptyState
          icon="document-text-outline"
          title={t('ClientOfferDetailsScreen', 'offerNotFound')}
        />
      </ScreenContainer>
    );
  }

  const agent = offer.agents || null;
  const company = agent?.companies || null;
  const agentCountry = agent?.countries?.country_name || null;
  const companyCountry = company?.company_country?.country_name || null;
  const hotels = Array.isArray(offer.hotels) ? offer.hotels : [];
  const hotelCount = hotels.length || Number(offer.num_of_hotels) || 0;
  const phoneNumber = agent?.phone_number ? String(agent.phone_number).trim() : '';
  const messagingApp = agent?.messaging_app ? String(agent.messaging_app).trim() : '';
  const hasPhone = !!phoneNumber;
  const appHasLink =
    !!messagingApp &&
    MESSAGING_APPS.some(
      (app) => app.toUpperCase() === messagingApp.toUpperCase()
    );
  const contactLabel = appHasLink
    ? `${t('ClientOfferDetailsScreen', 'tapToContactVia')} ${messagingApp}`
    : t('ClientOfferDetailsScreen', 'callPhone');
  const footerContactLabel = appHasLink
    ? `${t('ClientOfferDetailsScreen', 'contactVia')} ${messagingApp}`
    : t('ClientOfferDetailsScreen', 'callPhone');

  // Text alignment helpers (the app mirrors RTL manually per screen)
  const labelAlign = isRTL
    ? { textAlign: 'right', writingDirection: 'rtl' }
    : { textAlign: 'left' };
  const ltrValueAlign = {
    writingDirection: 'ltr',
    textAlign: isRTL ? 'right' : 'left',
  };
  const centerLtrAlign = { textAlign: 'center', writingDirection: 'ltr' };
  const valueAlign = isRTL ? { textAlign: 'left' } : { textAlign: 'right' };

  const formatDate = (date) =>
    date
      ? new Date(date).toLocaleDateString('en-US', {
          month: '2-digit',
          day: 'numeric',
          year: 'numeric',
        })
      : t('ClientOfferDetailsScreen', 'notProvided');

  const formatRange = (min, max, formatValue) => {
    const hasMin = min !== null && min !== undefined && min !== '';
    const hasMax = max !== null && max !== undefined && max !== '';
    if (hasMin && hasMax) {
      const minText = formatValue(min);
      const maxText = formatValue(max);
      return minText === maxText ? minText : `${minText} - ${maxText}`;
    }
    if (hasMin) return formatValue(min);
    if (hasMax) return formatValue(max);
    return t('ClientOfferDetailsScreen', 'notProvided');
  };

  const formatMeals = (meals) => {
    if (Array.isArray(meals)) {
      return meals.length
        ? meals.map((meal) => t('AgentTravelRequestDetailsScreen', meal)).join(', ')
        : t('ClientOfferDetailsScreen', 'none');
    }
    if (typeof meals === 'string') {
      const parts = meals
        .split(',')
        .map((meal) => meal.trim())
        .filter(Boolean);
      return parts.length
        ? parts.map((meal) => t('AgentTravelRequestDetailsScreen', meal)).join(', ')
        : t('ClientOfferDetailsScreen', 'none');
    }
    return t('ClientOfferDetailsScreen', 'none');
  };

  const costRange = formatRange(
    offer.min_cost,
    offer.max_cost,
    (value) => `$${value}`
  );
  const ratingRange = formatRange(
    offer.min_rating,
    offer.max_rating,
    (value) => `${value} ${t('ClientOfferDetailsScreen', 'stars')}`
  );
  const hasUpdatedAt = !!offer.updated_at && offer.updated_at !== offer.created_at;

  const notSpecified = t('ClientOfferDetailsScreen', 'notSpecified');
  const hasWebsite = !!(company?.url && String(company.url).trim());
  const agentInfoRows = agent
    ? [
        {
          key: 'company',
          label: t('ClientOfferDetailsScreen', 'companyLabel'),
          value: company?.company_name || notSpecified,
        },
        {
          key: 'companyHeadquarter',
          label: t('ClientOfferDetailsScreen', 'companyHeadquarterLabel'),
          value: companyCountry || notSpecified,
        },
        {
          key: 'companyLicense',
          label: t('ClientOfferDetailsScreen', 'companyLicenseLabel'),
          value: company?.license_num || notSpecified,
        },
        {
          key: 'companyAddress',
          label: t('ClientOfferDetailsScreen', 'companyAddressLabel'),
          value: company?.address || notSpecified,
        },
        ...(hasWebsite
          ? [
              {
                key: 'companyWebsite',
                label: t('ClientOfferDetailsScreen', 'companyWebsiteLabel'),
                value: company.url,
                isLink: true,
                onPress: () => openUrl(company.url),
              },
            ]
          : []),
      ]
    : [];

  const footerReservedSpace = hasPhone ? 92 : 0;
  const contentBottomPadding = footerReservedSpace + Math.max(insets.bottom, 12) + 16;
  const toastBottom = footerReservedSpace + Math.max(insets.bottom, 12);

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 40}
    >
      <ScrollView
        style={styles.flex}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: contentBottomPadding }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        stickyHeaderIndices={[2]}
      >
        {/* Page title + link to all offers of this request */}
        <View style={[styles.section, { maxWidth: summaryMaxWidth }]}>
          <View style={[styles.titleRow, isRTL && styles.rowReverse]}>
            <Text style={[styles.pageTitle, labelAlign]}>
              {t('ClientOfferDetailsScreen', 'title')}
            </Text>
            {!!offer.request_id && (
              <TouchableOpacity
                style={[styles.viewAllLink, isRTL && styles.rowReverse]}
                onPress={() =>
                  navigation.navigate('ClientTravelRequestDetails', { id: offer.request_id })
                }
                accessibilityRole="button"
                activeOpacity={0.7}
              >
                <Icon
                  name="list-outline"
                  type="ionicon"
                  size={theme.responsiveComponents.icon.small}
                  color={theme.colors.primaryDark}
                />
                <Text style={[styles.viewAllText, labelAlign]}>
                  {t('ClientOfferDetailsScreen', 'viewAllOffers')}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Offer summary */}
        <View style={[styles.section, { maxWidth: summaryMaxWidth }]}>
          <View style={styles.card}>
            <View style={[styles.dateGrid, isRTL && styles.rowReverse]}>
              <View style={styles.dateCell}>
                <Text style={[styles.fieldLabel, labelAlign]}>
                  {t('ClientOfferDetailsScreen', 'startDate')}
                </Text>
                <Text style={[styles.fieldValue, ltrValueAlign]}>
                  {formatDate(offer.start_date)}
                </Text>
              </View>
              <View
                style={[
                  styles.dateCell,
                  isRTL ? styles.dateDividerRtl : styles.dateDividerLtr,
                ]}
              >
                <Text style={[styles.fieldLabel, labelAlign]}>
                  {t('ClientOfferDetailsScreen', 'endDate')}
                </Text>
                <Text style={[styles.fieldValue, ltrValueAlign]}>
                  {formatDate(offer.end_date)}
                </Text>
              </View>
            </View>

            {hasUpdatedAt && (
              <View style={[styles.updatedRow, isRTL && styles.rowReverse]}>
                <Icon
                  name="time-outline"
                  type="ionicon"
                  size={theme.responsiveComponents.icon.small}
                  color={theme.colors.textSecondary}
                />
                <Text style={[styles.updatedText, labelAlign]}>
                  {`${t('ClientOfferDetailsScreen', 'updatedOn')}: ${formatDate(offer.updated_at)}`}
                </Text>
              </View>
            )}

            <View style={[styles.summaryGrid, isRTL && styles.rowReverse]}>
              <View
                style={[
                  styles.summaryCell,
                  isRTL ? styles.summaryPrimaryRtl : styles.summaryPrimaryLtr,
                ]}
              >
                <Text style={[styles.fieldLabel, labelAlign]}>
                  {t('ClientOfferDetailsScreen', 'costShort')}
                </Text>
                <Text style={[styles.summaryValue, ltrValueAlign]}>{costRange}</Text>
              </View>
              <View
                style={[
                  styles.summaryCell,
                  isRTL ? styles.summarySecondaryRtl : styles.summarySecondaryLtr,
                ]}
              >
                <Text style={[styles.fieldLabel, labelAlign]}>
                  {t('ClientOfferDetailsScreen', 'ratingShort')}
                </Text>
                <View style={[styles.ratingLine, isRTL && styles.rowReverse]}>
                  <Text style={[styles.summaryValue, styles.ratingSummaryValue, labelAlign]}>
                    {ratingRange}
                  </Text>
                  <Icon
                    name="star"
                    type="ionicon"
                    size={theme.responsiveComponents.icon.small}
                    color={theme.colors.warning}
                  />
                </View>
              </View>
            </View>

            <OfferNotes
              role="client"
              variant="compact"
              offerId={offerId}
              notes={offer.offer_notes}
              lastViewedAt={offer.client_last_viewed}
              onNotesUpdated={(updatedNotes) =>
                setOffer((prev) =>
                  prev ? { ...prev, offer_notes: updatedNotes } : prev
                )
              }
              style={styles.summaryNotesTrigger}
            />
          </View>
        </View>

        {/* Segmented tabs */}
        <View style={styles.tabsStickyWrap}>
          <View style={[styles.section, { maxWidth: summaryMaxWidth }]}>
            <View style={[styles.tabsTrack, isRTL && styles.rowReverse]}>
              <TouchableOpacity
                style={[styles.tab, activeTab === 'hotels' && styles.tabActive]}
                onPress={() => setActiveTab('hotels')}
                accessibilityRole="tab"
                accessibilityState={{ selected: activeTab === 'hotels' }}
                activeOpacity={0.8}
              >
                <View style={[styles.tabContent, isRTL && styles.rowReverse]}>
                  <Text
                    style={[
                      styles.tabText,
                      activeTab === 'hotels' && styles.tabTextActive,
                      labelAlign,
                    ]}
                  >
                    {t('ClientOfferDetailsScreen', 'hotels')}
                  </Text>
                  {hotelCount > 0 && (
                    <View style={styles.tabBadge}>
                      <Text style={[styles.tabBadgeText, centerLtrAlign]}>{hotelCount}</Text>
                    </View>
                  )}
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.tab, activeTab === 'agent' && styles.tabActive]}
                onPress={() => setActiveTab('agent')}
                accessibilityRole="tab"
                accessibilityState={{ selected: activeTab === 'agent' }}
                activeOpacity={0.8}
              >
                <View style={[styles.tabContent, isRTL && styles.rowReverse]}>
                  <Text
                    style={[
                      styles.tabText,
                      activeTab === 'agent' && styles.tabTextActive,
                      labelAlign,
                    ]}
                    numberOfLines={1}
                  >
                    {t('ClientOfferDetailsScreen', 'agentAndCompany')}
                  </Text>
                </View>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Tab content */}
        <View
          style={[
            styles.section,
            {
              maxWidth:
                activeTab === 'hotels'
                  ? hotels.length > 0
                    ? hotelsMaxWidth
                    : summaryMaxWidth
                  : agent
                  ? AGENT_MAX_WIDTH
                  : summaryMaxWidth,
            },
          ]}
        >
          {activeTab === 'hotels' ? (
            hotels.length === 0 ? (
              <View style={styles.card}>
                <Text style={[styles.emptyText, labelAlign]}>
                  {t('ClientOfferDetailsScreen', 'noHotels')}
                </Text>
              </View>
            ) : (
              <View style={[styles.hotelGrid, isRTL && styles.rowReverse]}>
                {hotels.map((hotel, index) => {
                const place = hotel.room_type
                  ? String(hotel.room_type)
                  : hotel.room_size !== null &&
                    hotel.room_size !== undefined &&
                    hotel.room_size !== ''
                  ? `${hotel.room_size} ${t('ClientOfferDetailsScreen', 'squareMeters')}`
                  : null;
                const hasRooms =
                  hotel.rooms !== null && hotel.rooms !== undefined && hotel.rooms !== '';
                const roomsValue = hasRooms
                  ? `${hotel.rooms} ${
                      Number(hotel.rooms) === 1
                        ? t('ClientOfferDetailsScreen', 'room')
                        : t('ClientOfferDetailsScreen', 'roomPlural')
                    }`
                  : null;
                const hasRating =
                  hotel.rating !== null &&
                  hotel.rating !== undefined &&
                  hotel.rating !== '';
                const hasCost =
                  hotel.cost !== null && hotel.cost !== undefined && hotel.cost !== '';
                const mealsText = formatMeals(hotel.meals);

                return (
                  <View
                    key={index}
                    style={[styles.hotelCard, { width: hotelItemWidth }]}
                  >
                    <View style={[styles.hotelHeader, isRTL && styles.rowReverse]}>
                      <View style={styles.hotelNameBlock}>
                        <Text style={[styles.fieldLabel, labelAlign]}>
                          {t('ClientOfferDetailsScreen', 'nameShort')}
                        </Text>
                        <Text style={[styles.hotelName, labelAlign]}>
                          {hotel.name || t('ClientOfferDetailsScreen', 'notSpecified')}
                        </Text>
                      </View>
                      {hasCost && (
                        <View style={styles.costPill}>
                          <Text style={[styles.costPillLabel, centerLtrAlign]}>
                            {t('ClientOfferDetailsScreen', 'costShort')}
                          </Text>
                          <Text style={[styles.costPillValue, centerLtrAlign]}>
                            {`$${hotel.cost}`}
                          </Text>
                        </View>
                      )}
                    </View>

                    {!!hotel.address && (
                      <View style={[styles.addressTile, isRTL && styles.rowReverse]}>
                        <Icon
                          name="location-outline"
                          type="ionicon"
                          size={theme.responsiveComponents.icon.medium}
                          color={theme.colors.textSecondary}
                          containerStyle={styles.addressIcon}
                        />
                        <View style={styles.flexOneMin}>
                          <Text style={[styles.fieldLabel, labelAlign]}>
                            {t('ClientOfferDetailsScreen', 'addressShort')}
                          </Text>
                          <Text style={[styles.tileText, labelAlign]}>
                            {hotel.address}
                          </Text>
                        </View>
                      </View>
                    )}

                    {(roomsValue || hasRating) && (
                      <View style={[styles.twoCol, isRTL && styles.rowReverse]}>
                        {!!roomsValue && (
                          <View style={[styles.tile, styles.halfTile]}>
                            <Text style={[styles.fieldLabel, labelAlign]}>
                              {t('ClientOfferDetailsScreen', 'roomsShort')}
                            </Text>
                            <Text style={[styles.tileValue, labelAlign]}>{roomsValue}</Text>
                          </View>
                        )}
                        {hasRating && (
                          <View style={[styles.tile, styles.halfTile]}>
                            <Text style={[styles.fieldLabel, labelAlign]}>
                              {t('ClientOfferDetailsScreen', 'ratingShort')}
                            </Text>
                            <View style={[styles.ratingLine, isRTL && styles.rowReverse]}>
                              <Text style={[styles.tileValue, labelAlign]}>
                                {`${hotel.rating} ${t('ClientOfferDetailsScreen', 'stars')}`}
                              </Text>
                              <Icon
                                name="star"
                                type="ionicon"
                                size={theme.responsiveComponents.icon.small}
                                color={theme.colors.warning}
                              />
                            </View>
                          </View>
                        )}
                      </View>
                    )}

                    {!!place && (
                      <View style={styles.tile}>
                        <Text style={[styles.fieldLabel, labelAlign]}>
                          {t('ClientOfferDetailsScreen', 'roomTypeShort')}
                        </Text>
                        <Text style={[styles.tileText, labelAlign]}>{place}</Text>
                      </View>
                    )}

                    {!!mealsText && (
                      <View style={styles.tile}>
                        <Text style={[styles.fieldLabel, labelAlign]}>
                          {t('ClientOfferDetailsScreen', 'mealsShort')}
                        </Text>
                        <Text style={[styles.tileText, labelAlign]}>{mealsText}</Text>
                      </View>
                    )}

                    {!!hotel.notes && (
                      <View style={styles.tile}>
                        <Text style={[styles.fieldLabel, labelAlign]}>
                          {t('ClientOfferDetailsScreen', 'notesShort')}
                        </Text>
                        <Text style={[styles.tileText, labelAlign]}>{hotel.notes}</Text>
                      </View>
                    )}
                  </View>
                );
              })}
              </View>
            )
          ) : (
            <View style={styles.card}>
              {!agent ? (
                <Text style={[styles.emptyText, labelAlign]}>
                  {t('ClientOfferDetailsScreen', 'noAgentInfo')}
                </Text>
              ) : (
                <>
                  <View
                    style={[
                      showAgentColumns && styles.agentColumns,
                      showAgentColumns && isRTL && styles.rowReverse,
                    ]}
                  >
                    <View
                      style={[
                        showAgentColumns && styles.agentColumn,
                      ]}
                    >
                      <View
                        style={[
                          styles.agentHero,
                          showAgentColumns && styles.agentHeroWide,
                        ]}
                      >
                        <View style={[styles.agentTopRow, isRTL && styles.rowReverse]}>
                      <View style={styles.flexOneMin}>
                        <Text style={[styles.agentHeroLabel, labelAlign]}>
                          {t('ClientOfferDetailsScreen', 'agentName')}
                        </Text>
                        <Text style={[styles.agentName, labelAlign]}>
                          {`${agent.first_name || ''} ${agent.second_name || ''}`.trim() ||
                            t('ClientOfferDetailsScreen', 'notSpecified')}
                        </Text>
                        <View
                          style={styles.agentLocationBlock}
                          accessibilityLabel={`${t('ClientOfferDetailsScreen', 'agentLocationLabel')} ${agentCountry || notSpecified}`}
                        >
                          <Text style={[styles.agentHeroLabel, labelAlign]}>
                            {t('ClientOfferDetailsScreen', 'agentLocationLabel')}
                          </Text>
                          <View
                            style={[
                              styles.agentLocationRow,
                              isRTL && styles.rowReverse,
                            ]}
                          >
                            <Icon
                              name="location-outline"
                              type="ionicon"
                              size={theme.responsiveComponents.icon.medium}
                              color={theme.colors.primaryDark}
                            />
                            <Text style={[styles.agentLocationText, labelAlign]}>
                              {agentCountry || notSpecified}
                            </Text>
                          </View>
                        </View>
                      </View>
                      {!!messagingApp && (
                        <View style={styles.appPill}>
                          <Text style={styles.appPillText}>{messagingApp}</Text>
                        </View>
                      )}
                    </View>

                    {hasPhone && (
                      <View style={[styles.phoneRow, isRTL && styles.rowReverse]}>
                        <View style={styles.flexOneMin}>
                          <Text style={[styles.agentHeroLabel, labelAlign]}>
                            {t('ClientOfferDetailsScreen', 'phoneShort')}
                          </Text>
                          <Text
                            selectable
                            style={[styles.phoneValue, ltrValueAlign]}
                          >
                            {phoneNumber}
                          </Text>
                        </View>
                        <TouchableOpacity
                          style={styles.iconButton}
                          onPress={() => copyPhone(phoneNumber)}
                          accessibilityRole="button"
                          accessibilityLabel={t('ClientOfferDetailsScreen', 'copyPhoneA11y')}
                          activeOpacity={0.7}
                        >
                          <Icon
                            name="copy-outline"
                            type="ionicon"
                            size={theme.responsiveComponents.icon.medium}
                            color={theme.colors.primary}
                          />
                        </TouchableOpacity>
                      </View>
                    )}

                    {!hasPhone && (
                      <View style={styles.noPhoneRow}>
                        <Text style={[styles.noPhoneText, labelAlign]}>
                          {t('ClientOfferDetailsScreen', 'noPhoneNumber')}
                        </Text>
                      </View>
                    )}

                        {hasPhone && (
                          <TouchableOpacity
                            style={styles.cta}
                            onPress={() => openMessagingApp(phoneNumber, messagingApp)}
                            accessibilityRole="button"
                            activeOpacity={0.85}
                          >
                            <Text style={styles.ctaText}>{contactLabel}</Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    </View>

                    <View
                      style={[
                        showAgentColumns && styles.agentColumn,
                        showAgentColumns &&
                          (isRTL
                            ? styles.agentDividerRtl
                            : styles.agentDividerLtr),
                      ]}
                    >
                      {agentInfoRows.map((row, index) => (
                        <View
                          key={row.key}
                          style={[
                            styles.infoRow,
                            index === 0 && styles.infoRowFirst,
                            isRTL && styles.rowReverse,
                          ]}
                        >
                          <Text style={[styles.infoLabel, labelAlign]}>{row.label}</Text>
                          {row.isLink && row.onPress ? (
                            <TouchableOpacity
                              style={styles.flexOneMin}
                              onPress={row.onPress}
                              accessibilityRole="link"
                              activeOpacity={0.7}
                            >
                              <Text
                                style={[
                                  styles.infoValue,
                                  row.isLink && styles.linkValue,
                                  row.isLink && styles.ltrValue,
                                  valueAlign,
                                ]}
                              >
                                {row.value}
                              </Text>
                            </TouchableOpacity>
                          ) : (
                            <Text style={[styles.infoValue, valueAlign]}>{row.value}</Text>
                          )}
                        </View>
                      ))}
                    </View>
                  </View>
                </>
              )}
            </View>
          )}
        </View>
      </ScrollView>

      {/* Sticky bottom action bar */}
      {hasPhone && (
        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
          <View
            style={[
              styles.footerInner,
              { maxWidth: summaryMaxWidth },
              isRTL && styles.rowReverse,
            ]}
          >
            <TouchableOpacity
              style={styles.footerCopyButton}
              onPress={() => copyPhone(phoneNumber)}
              accessibilityRole="button"
              accessibilityLabel={t('ClientOfferDetailsScreen', 'copyPhoneA11y')}
              activeOpacity={0.7}
            >
              <Icon
                name="copy-outline"
                type="ionicon"
                size={theme.responsiveComponents.icon.medium}
                color={theme.colors.primary}
              />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.footerCta}
              onPress={() => openMessagingApp(phoneNumber, messagingApp)}
              accessibilityRole="button"
              activeOpacity={0.85}
            >
              <Text style={styles.footerCtaText} numberOfLines={1}>
                {footerContactLabel}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Copy confirmation toast */}
      {toastVisible && (
        <View
          pointerEvents="none"
          style={[styles.toast, { bottom: toastBottom }]}
          accessibilityLiveRegion="polite"
        >
          <View style={styles.toastInner}>
            <Text style={styles.toastText}>
              {t('ClientOfferDetailsScreen', 'phoneCopied')}
            </Text>
          </View>
        </View>
      )}
    </KeyboardAvoidingView>
  );
};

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
  flexOneMin: {
    flex: 1,
    minWidth: 0,
  },

  scrollContent: {
    flexGrow: 1,
  },
  section: {
    width: '100%',
    maxWidth: MAX_CONTENT_WIDTH,
    alignSelf: 'center',
    paddingHorizontal: theme.spacing.md,
  },

  // Title row
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.sm,
    paddingTop: theme.spacing.lg,
    paddingBottom: theme.spacing.md,
  },
  pageTitle: {
    flexShrink: 1,
    fontSize: theme.responsiveTypography.fontSize.xl,
    fontWeight: '800',
    color: theme.colors.text,
  },
  viewAllLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: theme.spacing.sm + 2,
    paddingVertical: 6,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.primaryLight,
  },
  viewAllText: {
    fontSize: theme.responsiveTypography.fontSize.xs,
    fontWeight: '700',
    color: theme.colors.primaryDark,
  },

  // Cards
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.xl,
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
    padding: theme.spacing.lg,
    ...theme.shadows.sm,
    marginBottom: theme.spacing.md,
  },
  emptyText: {
    fontSize: theme.responsiveTypography.fontSize.sm,
    color: theme.colors.textSecondary,
    textAlign: 'center',
    paddingVertical: theme.spacing.md,
  },

  // Field text
  fieldLabel: {
    fontSize: 11,
    fontWeight: '500',
    color: theme.colors.textSecondary,
    marginBottom: 2,
  },
  fieldValue: {
    fontSize: theme.responsiveTypography.fontSize.sm,
    fontWeight: '700',
    color: theme.colors.text,
  },

  // Offer summary
  dateGrid: {
    flexDirection: 'row',
    backgroundColor: theme.colors.surfaceAlt,
    borderRadius: theme.borderRadius.lg,
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
    paddingVertical: theme.spacing.md,
    paddingHorizontal: theme.spacing.md,
    marginBottom: theme.spacing.sm,
  },
  dateCell: {
    flex: 1,
  },
  dateDividerLtr: {
    borderLeftWidth: 1,
    borderLeftColor: theme.colors.borderLight,
    paddingLeft: theme.spacing.md,
  },
  dateDividerRtl: {
    borderRightWidth: 1,
    borderRightColor: theme.colors.borderLight,
    paddingRight: theme.spacing.md,
  },
  updatedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: theme.spacing.sm,
  },
  updatedText: {
    flex: 1,
    fontSize: theme.responsiveTypography.fontSize.xs,
    color: theme.colors.textSecondary,
  },
  summaryGrid: {
    flexDirection: 'row',
  },
  summaryCell: {
    flex: 1,
  },
  summaryPrimaryLtr: {
    borderRightWidth: 1,
    borderRightColor: theme.colors.borderLight,
    paddingRight: theme.spacing.md,
  },
  summaryPrimaryRtl: {
    borderLeftWidth: 1,
    borderLeftColor: theme.colors.borderLight,
    paddingLeft: theme.spacing.md,
  },
  summarySecondaryLtr: {
    paddingLeft: theme.spacing.md,
  },
  summarySecondaryRtl: {
    paddingRight: theme.spacing.md,
  },
  summaryValue: {
    fontSize: theme.responsiveTypography.fontSize.xl,
    fontWeight: '800',
    color: theme.colors.primary,
  },
  ratingSummaryValue: {
    color: theme.colors.warning,
  },
  ratingLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  summaryNotesTrigger: {
    marginTop: theme.spacing.md,
  },

  // Segmented tabs
  tabsStickyWrap: {
    backgroundColor: theme.colors.background,
    paddingTop: theme.spacing.xs,
    paddingBottom: theme.spacing.md,
    zIndex: 10,
  },
  tabsTrack: {
    flexDirection: 'row',
    backgroundColor: theme.colors.borderLight,
    borderRadius: theme.borderRadius.lg + 4,
    padding: 4,
    gap: 4,
  },
  tab: {
    flex: 1,
    borderRadius: theme.borderRadius.lg,
    paddingVertical: 10,
    paddingHorizontal: theme.spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabActive: {
    backgroundColor: theme.colors.surface,
    ...theme.shadows.sm,
  },
  tabContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  tabText: {
    fontSize: theme.responsiveTypography.fontSize.sm,
    fontWeight: '700',
    color: theme.colors.textSecondary,
  },
  tabTextActive: {
    color: theme.colors.primary,
  },
  tabBadge: {
    minWidth: 20,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6,
    backgroundColor: theme.colors.primaryLight,
  },
  tabBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: theme.colors.primaryDark,
  },

  // Hotel cards
  hotelGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'stretch',
    gap: theme.spacing.md,
  },
  hotelCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.xl,
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
    padding: theme.spacing.lg,
    ...theme.shadows.sm,
    gap: theme.spacing.sm + 4,
  },
  hotelHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: theme.spacing.md,
    paddingBottom: theme.spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderLight,
  },
  hotelNameBlock: {
    flex: 1,
    minWidth: 0,
  },
  hotelName: {
    fontSize: theme.responsiveTypography.fontSize.md,
    fontWeight: '700',
    color: theme.colors.text,
    lineHeight: 22,
  },
  costPill: {
    backgroundColor: theme.colors.primaryLight,
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
    borderRadius: theme.borderRadius.lg,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs + 2,
    alignItems: 'center',
    flexShrink: 0,
  },
  costPillLabel: {
    fontSize: 10,
    color: theme.colors.textSecondary,
    marginBottom: 2,
  },
  costPillValue: {
    fontSize: theme.responsiveTypography.fontSize.md,
    fontWeight: '800',
    color: theme.colors.primary,
  },
  addressTile: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing.sm + 2,
    backgroundColor: theme.colors.surfaceAlt,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.md,
  },
  addressIcon: {
    marginTop: 2,
  },
  tile: {
    backgroundColor: theme.colors.surfaceAlt,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.md,
  },
  twoCol: {
    flexDirection: 'row',
    gap: theme.spacing.sm + 2,
  },
  halfTile: {
    flex: 1,
    minWidth: 0,
  },
  tileText: {
    fontSize: theme.responsiveTypography.fontSize.sm,
    fontWeight: '600',
    color: theme.colors.text,
    lineHeight: 21,
  },
  tileValue: {
    fontSize: theme.responsiveTypography.fontSize.sm,
    fontWeight: '700',
    color: theme.colors.text,
  },

  // Agent & company tab
  agentColumns: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  agentColumn: {
    flex: 1,
    minWidth: 0,
  },
  agentHeroWide: {
    marginBottom: 0,
  },
  agentDividerLtr: {
    borderLeftWidth: 1,
    borderLeftColor: theme.colors.borderLight,
    paddingLeft: theme.spacing.md,
  },
  agentDividerRtl: {
    borderRightWidth: 1,
    borderRightColor: theme.colors.borderLight,
    paddingRight: theme.spacing.md,
  },
  agentHero: {
    backgroundColor: theme.colors.primaryLight,
    borderRadius: theme.borderRadius.lg,
    borderWidth: 1,
    borderColor: theme.colors.primary,
    padding: theme.spacing.lg,
    marginBottom: theme.spacing.xs,
  },
  agentTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: theme.spacing.sm,
  },
  agentHeroLabel: {
    fontSize: theme.responsiveTypography.fontSize.xs,
    fontWeight: '600',
    color: theme.colors.primaryDark,
    marginBottom: 2,
  },
  agentName: {
    fontSize: theme.responsiveTypography.fontSize.lg,
    fontWeight: '800',
    color: theme.colors.text,
    lineHeight: 23,
  },
  agentLocationBlock: {
    marginTop: theme.spacing.sm + 2,
  },
  agentLocationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  agentLocationText: {
    flexShrink: 1,
    fontSize: theme.responsiveTypography.fontSize.sm,
    fontWeight: '700',
    color: theme.colors.primaryDark,
    lineHeight: 20,
  },
  appPill: {
    paddingHorizontal: theme.spacing.sm + 2,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: theme.colors.surface,
    flexShrink: 0,
  },
  appPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: theme.colors.primaryDark,
  },
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.md,
    paddingTop: theme.spacing.md,
    marginTop: theme.spacing.md,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
  },
  phoneValue: {
    fontSize: theme.responsiveTypography.fontSize.sm,
    fontWeight: '700',
    color: theme.colors.text,
  },
  noPhoneRow: {
    paddingTop: theme.spacing.md,
    marginTop: theme.spacing.md,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
  },
  noPhoneText: {
    fontSize: theme.responsiveTypography.fontSize.sm,
    fontWeight: '600',
    color: theme.colors.textSecondary,
  },
  iconButton: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.borderRadius.lg,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
    flexShrink: 0,
  },
  cta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.primary,
    borderRadius: theme.borderRadius.lg,
    paddingVertical: theme.spacing.md,
    paddingHorizontal: theme.spacing.lg,
    marginTop: theme.spacing.md,
    ...theme.shadows.sm,
  },
  ctaText: {
    color: theme.colors.textWhite,
    fontSize: theme.responsiveTypography.fontSize.sm,
    fontWeight: '700',
    textAlign: 'center',
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: theme.spacing.md,
    paddingVertical: theme.spacing.md,
    borderTopWidth: 1,
    borderTopColor: theme.colors.borderLight,
  },
  infoRowFirst: {
    borderTopWidth: 0,
    paddingTop: theme.spacing.xs,
  },
  infoLabel: {
    fontSize: theme.responsiveTypography.fontSize.sm,
    color: theme.colors.textSecondary,
    flexShrink: 0,
  },
  infoValue: {
    flex: 1,
    fontSize: theme.responsiveTypography.fontSize.sm,
    fontWeight: '600',
    color: theme.colors.text,
    lineHeight: 21,
  },
  linkValue: {
    color: theme.colors.primary,
    textDecorationLine: 'underline',
  },
  ltrValue: {
    writingDirection: 'ltr',
  },

  // Sticky footer
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: theme.colors.surface,
    borderTopWidth: 1,
    borderTopColor: theme.colors.borderLight,
    ...theme.shadows.md,
    zIndex: 20,
  },
  footerInner: {
    width: '100%',
    maxWidth: MAX_CONTENT_WIDTH,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm + 2,
    paddingHorizontal: theme.spacing.md,
    paddingTop: theme.spacing.md,
  },
  footerCopyButton: {
    width: 46,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.borderRadius.lg,
    backgroundColor: theme.colors.backgroundGray,
    flexShrink: 0,
  },
  footerCta: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 46,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.borderRadius.lg,
    backgroundColor: theme.colors.primary,
    ...theme.shadows.sm,
  },
  footerCtaText: {
    color: theme.colors.textWhite,
    fontSize: theme.responsiveTypography.fontSize.sm,
    fontWeight: '700',
    textAlign: 'center',
  },

  // Toast
  toast: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 30,
  },
  toastInner: {
    backgroundColor: theme.colors.text,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.sm,
    borderRadius: 999,
    ...theme.shadows.md,
  },
  toastText: {
    color: theme.colors.textWhite,
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
  },
});

export default ClientOfferDetailsScreen;
