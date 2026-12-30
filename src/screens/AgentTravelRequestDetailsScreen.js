import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  Share,
  useWindowDimensions,
} from 'react-native';
import { Text, Button, Icon, Input } from '../components/rne';
import { Dropdown } from 'react-native-element-dropdown';
import supabase from '../config/supabase';
import { MAXIMUM_OFFERS, MAXIMUM_HOTELS } from '../config/CONSTANTS';

import { checkUserRole, getCurrentUser, signOut } from '../utils/auth';
import { inDateReq } from '../utils/dateUtils';
import { showAlert } from '../components/ShowAlert';
import { theme, commonStyles, breakpoints } from '../styles/theme';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from '../config/localization';
import { ScreenContainer, LoadingState } from '../components/ui';
import OfferNotes from '../components/OfferNotes';

const TRANSLATION_KEY = 'AgentTravelRequestDetailsScreen';
const updateLastViewed = async (offerId) => {
  const { error } = await supabase.rpc('mark_last_viewed', { p_offer_id: offerId });
  if (error) console.error(error.message);
};
/**
 * Redesigned agent travel request details screen.
 *
 * Layout follows the mobile mock:
 *  1. Travel request summary (destination + dates + quick chips, expandable details)
 *  2. Added hotels list
 *  3. Add / edit hotel form (collapsed by default)
 *  4. Offer summary (computed cost / rating / hotel count) + submit
 *
 * This file is intentionally NOT wired into the navigators yet.
 */
const AgentTravelRequestDetailsScreen = ({ route, navigation }) => {
  const { t, language } = useTranslation();
  const insets = useSafeAreaInsets();
  const { requestId, offerId } = route.params;
  const { width: windowWidth } = useWindowDimensions();

  const isRTL = language === 'ar';
  const isCompact = windowWidth < breakpoints.sm;
  const summaryStacked = windowWidth < breakpoints.lg;
  const isLargeScreen = windowWidth >= breakpoints.lg;
  const hotelColumns = isLargeScreen ? 2 : 1;
  const hotelCardWidth = hotelColumns === 2 ? '48.5%' : '100%';

  const [loading, setLoading] = useState(true);
  const [request, setRequest] = useState(null);
  const [requestSectionCollapsed, setRequestSectionCollapsed] = useState(true);
  const [offerHotels, setOfferHotels] = useState([]);
  const [isPermittedToWork, setIsPermittedToWork] = useState(true);
  const [isEditMode, setIsEditMode] = useState(false);
  const [existingOffer, setExistingOffer] = useState(null);
  const [draftOfferNotes, setDraftOfferNotes] = useState([]);

  // Form fields for new / edited hotel
  const [hotelName, setHotelName] = useState('');
  const [hotelAddress, setHotelAddress] = useState('');
  const [hotelRooms, setHotelRooms] = useState('');
  const [hotelRoomType, setHotelRoomType] = useState('');
  const [hotelRating, setHotelRating] = useState(null);
  const [hotelCost, setHotelCost] = useState('');
  const [hotelNotes, setHotelNotes] = useState('');
  const [selectedMeals, setSelectedMeals] = useState({
    breakfast: false,
    lunch: false,
    dinner: false,
  });

  const [addHotelSectionCollapsed, setAddHotelSectionCollapsed] = useState(true);
  const [hotelsSectionCollapsed, setHotelsSectionCollapsed] = useState(true);
  const [editingHotelIndex, setEditingHotelIndex] = useState(-1);
  const [submitting, setSubmitting] = useState(false);

  const scrollRef = useRef(null);
  const formY = useRef(0);

  // Rating dropdown data
  const ratingData = Array.from({ length: 8 }, (_, i) => ({
    label: t(TRANSLATION_KEY, 'starsLabel', { count: i }),
    value: i,
  }));

  // Labels in the translations keep a trailing colon; detail labels don't need it.
  const plainLabel = (key) =>
    t(TRANSLATION_KEY, key).replace(/[:：]\s*$/, '');

  const textAlignStyle = isRTL ? styles.textRight : styles.textLeft;

  const checkAgentStatus = async () => {
    try {
      const isUserAgent = await checkUserRole('agent');

      if (!isUserAgent) {
        showAlert(
          t(TRANSLATION_KEY, 'accessDenied'),
          t(TRANSLATION_KEY, 'accessDeniedMessage')
        );
        navigation.goBack();
        return false;
      }

      const currentUser = await getCurrentUser();
      if (currentUser?.app_metadata?.permitted_to_work === false) {
        setIsPermittedToWork(false);
      }

      return true;
    } catch (error) {
      console.error('Error checking agent status:', error);
      showAlert(
        t(TRANSLATION_KEY, 'error'),
        t(TRANSLATION_KEY, 'failedToVerifyPermissions')
      );
      navigation.goBack();
      return false;
    }
  };

  useEffect(() => {
    const fetchData = async () => {
      try {
        setOfferHotels([]);
        setExistingOffer(null);
        setDraftOfferNotes([]);

        const isValidAgent = await checkAgentStatus();
        if (!isValidAgent) return;

        const currentUser = await getCurrentUser();
        if (!currentUser) {
          showAlert(
            t(TRANSLATION_KEY, 'error'),
            t(TRANSLATION_KEY, 'userNotFound')
          );
          await signOut(navigation);
          return;
        }

        if (offerId) {
          setIsEditMode(true);

          const { data: offerData, error: offerError } = await supabase
            .from('offers')
            .select('*')
            .eq('id', offerId)
            .single();

          if (offerError) throw offerError;

          setExistingOffer(offerData);
          setOfferHotels(offerData.hotels || []);
          updateLastViewed(offerData.id); 
        } else {
          const { data: offerData, error: offerError } = await supabase
            .from('offers')
            .select('*')
            .eq('agent_id', currentUser.id)
            .eq('request_id', requestId)
            .single();

          if (!offerError && offerData?.id) {
            setIsEditMode(true);
            setExistingOffer(offerData);
            setOfferHotels(offerData.hotels || []);
            updateLastViewed(offerData.id); 
          }
        }

        const { data, error } = await supabase
          .from('travel_requests_agent')
          .select('*')
          .eq('id', requestId)
          .single();

        if (error) throw error;

        setRequest(data);
      } catch (error) {
        console.error('Error fetching data:', error);
        showAlert(
          t(TRANSLATION_KEY, 'error'),
          t(TRANSLATION_KEY, 'failedToLoadProfileData'),
          [
            {
              text: t(TRANSLATION_KEY, 'tryAgain'),
              onPress: () => {
                setTimeout(() => fetchData(), 100);
              },
            },
            { text: t(TRANSLATION_KEY, 'cancel'), style: 'cancel' },
          ]
        );
        return;
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [requestId, offerId, navigation]);

  const toggleRequestSection = () =>
    setRequestSectionCollapsed((prev) => !prev);
  const toggleHotelsSection = () => setHotelsSectionCollapsed((prev) => !prev);

  const formatDate = (timestamptz) => {
    if (!timestamptz) return t(TRANSLATION_KEY, 'notAvailable');
    return new Date(timestamptz).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const shareRequest = async () => {
    if (!request) return;

    try {
      const requestUrl = `https://alghorfa.net/travel-request/${requestId}`;
      const simpleText = `${t(TRANSLATION_KEY, 'travelRequestLabel')} ${
        request.country_name
      }, ${request.area_name}
${t(TRANSLATION_KEY, 'travelers')} ${request.adults} ${t(
        TRANSLATION_KEY,
        'adults'
      )}${request.children?.length > 0
          ? `, ${request.children.length} ${t(TRANSLATION_KEY, 'children')}`
          : ''}
${t(TRANSLATION_KEY, 'budgetLabel')} $${request.min_budget} - $${
        request.max_budget
      }

${requestUrl}`;

      if (Platform.OS === 'ios' || Platform.OS === 'android') {
        await Share.share({
          message: simpleText,
          title: t(TRANSLATION_KEY, 'travelRequestTitle'),
          url: requestUrl,
        });
      } else if (Platform.OS === 'web' && navigator.share) {
        await navigator.share({
          title: t(TRANSLATION_KEY, 'travelRequestTitle'),
          text: simpleText,
          url: requestUrl,
        });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(simpleText);
        showAlert(
          t(TRANSLATION_KEY, 'success'),
          t(TRANSLATION_KEY, 'requestCopiedToClipboard')
        );
      }
    } catch (error) {
      if (error.name !== 'AbortError') {
        console.error('Error sharing:', error);
        showAlert(
          t(TRANSLATION_KEY, 'error'),
          t(TRANSLATION_KEY, 'failedToShareRequest')
        );
      }
    }
  };

  const startEditingHotel = (index) => {
    const hotel = offerHotels[index];
    setHotelName(hotel.name);
    setHotelAddress(hotel.address);
    setHotelRooms(hotel.rooms.toString());
    setHotelRoomType(hotel.room_type || '');
    setHotelRating(hotel.rating);
    setHotelCost(Math.round(hotel.cost).toString());
    setHotelNotes(hotel.notes || '');

    setSelectedMeals({
      breakfast: (hotel.meals || []).includes('breakfast'),
      lunch: (hotel.meals || []).includes('lunch'),
      dinner: (hotel.meals || []).includes('dinner'),
    });

    setEditingHotelIndex(index);
    setAddHotelSectionCollapsed(false);
    scrollRef.current?.scrollTo({ y: formY.current, animated: true });
  };

  const resetHotelForm = () => {
    setHotelName('');
    setHotelAddress('');
    setHotelRooms('');
    setHotelRoomType('');
    setHotelRating(null);
    setHotelCost('');
    setHotelNotes('');
    setSelectedMeals({
      breakfast: false,
      lunch: false,
      dinner: false,
    });
  };

  const cancelEditingHotel = () => {
    resetHotelForm();
    setEditingHotelIndex(-1);
    setAddHotelSectionCollapsed(true);
  };

  const validateHotelForm = () => {
    if (
      !hotelName.trim() ||
      !hotelAddress.trim() ||
      !hotelRoomType.trim() ||
      hotelRating === null
    ) {
      return t(TRANSLATION_KEY, 'fillAllRequiredFields');
    }

    if (!/^\d+$/.test(hotelRooms.trim()) || parseInt(hotelRooms, 10) < 1) {
      return t(TRANSLATION_KEY, 'invalidRooms');
    }

    if (!/^\d+$/.test(hotelCost.trim()) || parseInt(hotelCost, 10) < 1) {
      return t(TRANSLATION_KEY, 'invalidCost');
    }

    return null;
  };

  const buildHotelFromForm = () => {
    const meals = [];
    if (selectedMeals.breakfast) meals.push('breakfast');
    if (selectedMeals.lunch) meals.push('lunch');
    if (selectedMeals.dinner) meals.push('dinner');

    return {
      name: hotelName.trim(),
      address: hotelAddress.trim(),
      rooms: parseInt(hotelRooms, 10),
      room_type: hotelRoomType.trim(),
      rating: hotelRating,
      meals,
      notes: hotelNotes,
      cost: parseInt(hotelCost, 10),
    };
  };

  const updateHotel = () => {
    const validationError = validateHotelForm();
    if (validationError) {
      showAlert(t(TRANSLATION_KEY, 'missingInformation'), validationError);
      return;
    }

    const updatedHotels = [...offerHotels];
    updatedHotels[editingHotelIndex] = buildHotelFromForm();
    setOfferHotels(updatedHotels);
    setHotelsSectionCollapsed(false);
    cancelEditingHotel();
  };

  const addHotel = () => {
    if (offerHotels.length >= MAXIMUM_HOTELS) {
      showAlert(
        t(TRANSLATION_KEY, 'limitReached'),
        t(TRANSLATION_KEY, 'limitReachedMessage', {
          maxHotels: MAXIMUM_HOTELS,
        })
      );
      return;
    }

    const validationError = validateHotelForm();
    if (validationError) {
      showAlert(t(TRANSLATION_KEY, 'missingInformation'), validationError);
      return;
    }

    setOfferHotels([...offerHotels, buildHotelFromForm()]);
    setHotelsSectionCollapsed(false);
    resetHotelForm();
    setAddHotelSectionCollapsed(true);
  };

  const deleteHotel = (hotelIndex) => {
    const updatedHotels = offerHotels.filter((_, index) => index !== hotelIndex);
    setOfferHotels(updatedHotels);

    if (editingHotelIndex === hotelIndex) {
      cancelEditingHotel();
    } else if (editingHotelIndex > hotelIndex) {
      setEditingHotelIndex(editingHotelIndex - 1);
    }
  };

  const makeOffer = async () => {
    if (offerHotels.length === 0) {
      showAlert(
        t(TRANSLATION_KEY, 'noHotels'),
        t(TRANSLATION_KEY, 'addAtLeastOneHotel')
      );
      return;
    }

    try {
      setSubmitting(true);

      const costs = offerHotels.map((hotel) => hotel.cost);
      const minCost = Math.min(...costs);
      const maxCost = Math.max(...costs);

     const ratings = offerHotels.map((hotel) => hotel.rating);
     const minRating = Math.min(...ratings);
     const maxRating = Math.max(...ratings);
      
      const currentUser = await getCurrentUser();
      if (!currentUser) {
        showAlert(
          t(TRANSLATION_KEY, 'error'),
          t(TRANSLATION_KEY, 'userNotFound')
        );
        await signOut(navigation);
        return;
      }

      if (currentUser?.app_metadata?.permitted_to_work === false) {
        showAlert(
          t(TRANSLATION_KEY, 'accessDenied'),
          t(TRANSLATION_KEY, 'accessDeniedOffer')
        );
        return;
      }

      if (!inDateReq(request)) {
        showAlert(
          t(TRANSLATION_KEY, 'requestOutdated'),
          t(TRANSLATION_KEY, 'requestNoLongerValid')
        );
        return;
      }

      if (isEditMode && existingOffer) {
        const { error } = await supabase
          .from('offers')
          .update({
            min_cost: minCost,
            max_cost: maxCost,
            min_rating: minRating,
            max_rating: maxRating,
            num_of_hotels: offerHotels.length,
            hotels: offerHotels,
            new_update: true,
            updated_at: new Date().toISOString(),
            start_date: request.start_date
              ? new Date(request.start_date).toISOString()
              : null,
            end_date: request.end_date
              ? new Date(request.end_date).toISOString()
              : null,
          })
          .eq('id', existingOffer.id);

        if (error) throw error;

        showAlert(
          t(TRANSLATION_KEY, 'success'),
          t(TRANSLATION_KEY, 'offerUpdatedSuccessfully'),
          [{ text: t(TRANSLATION_KEY, 'ok'), onPress: () => navigation.goBack() }]
        );
      } else {
        const offerPayload = {
          min_cost: minCost,
          max_cost: maxCost,
          min_rating: minRating,
          max_rating: maxRating,
          num_of_hotels: offerHotels.length,
          hotels: offerHotels,
          agent_id: currentUser.id,
          request_id: requestId,
          request_creator: request.creator_id,
          start_date: request.start_date
            ? new Date(request.start_date).toISOString()
            : null,
          end_date: request.end_date
            ? new Date(request.end_date).toISOString()
            : null,
        };

        if (draftOfferNotes.length > 0) {
          offerPayload.offer_notes = draftOfferNotes.map((note) => ({
            from: 'agent',
            body: note.body,
            at: note.at || new Date().toISOString(),
          }));
        }

        const { error } = await supabase.from('offers').insert(offerPayload);

        if (error) throw error;

        showAlert(
          t(TRANSLATION_KEY, 'success'),
          t(TRANSLATION_KEY, 'offerSubmittedSuccessfully'),
          [{ text: t(TRANSLATION_KEY, 'ok'), onPress: () => navigation.goBack() }]
        );
      }
    } catch (error) {
      console.error('Error making offer:', error);
      showAlert(
        t(TRANSLATION_KEY, 'error'),
        t(TRANSLATION_KEY, 'failedToSubmitOffer')
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <ScreenContainer>
        <LoadingState />
      </ScreenContainer>
    );
  }

  // Calculated summary values
  const costs = offerHotels.map((hotel) => hotel.cost);
  const minCost = costs.length > 0 ? Math.min(...costs) : 0;
  const maxCost = costs.length > 0 ? Math.max(...costs) : 0;

  const ratings = offerHotels.map((hotel) => hotel.rating);
  const minRating = ratings.length > 0 ? Math.min(...ratings) : 0;
  const maxRating = ratings.length > 0 ? Math.max(...ratings) : 0;
  const ratingText =
  minRating === maxRating ? `${maxRating}` : `${minRating} – ${maxRating}`;

  const userCanMakeOffer =
    isPermittedToWork &&
    (isEditMode || request?.offers_number < MAXIMUM_OFFERS) &&
    request &&
    inDateReq(request);

  const showOfferNotes = !!existingOffer || !!userCanMakeOffer;
  const offerNotesProps = {
    role: 'agent',
    offerId: existingOffer?.id ?? null,
    notes: existingOffer ? existingOffer.offer_notes : draftOfferNotes,
    lastViewedAt: existingOffer?.agent_last_viewed ?? null,
    draftMode: !existingOffer,
    onDraftNotesChange: setDraftOfferNotes,
    onNotesUpdated: (updatedNotes) =>
      setExistingOffer((prev) =>
        prev ? { ...prev, offer_notes: updatedNotes } : prev
      ),
  };

  const destinationTitle = request
    ? [request.country_name, request.area_name].filter(Boolean).join(', ')
    : '';
  const dateRange = request
    ? `${formatDate(request.start_date)} – ${formatDate(request.end_date)}`
    : '';
  const childrenAges = request?.children || [];
  const requestMeals = request?.meals || [];

  const inputProps = {
    containerStyle: styles.fieldContainer,
    inputContainerStyle: styles.fieldBox,
    inputStyle: [commonStyles.inputStyle, textAlignStyle, styles.inputShrink],
    labelStyle: [styles.fieldLabel, textAlignStyle],
    renderErrorMessage: false,
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 40}
    >
      <ScrollView
        ref={scrollRef}
        style={styles.container}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: Math.max(insets.top, theme.spacing.md),
            paddingBottom: theme.spacing.huge + insets.bottom,
          },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* ------------------------------------------------------------------ */}
        {/* 1. TRAVEL REQUEST                                                  */}
        {/* ------------------------------------------------------------------ */}
        {request && (
          <View style={styles.section}>
            <View style={styles.card}>
              <View style={styles.requestHero}>
                <View style={[styles.heroRow, isRTL && styles.rowReverse]}>
                  <View style={styles.heroTextBox}>
                    <Text
                      style={[
                        styles.heroTitle,
                        textAlignStyle,
                        styles.wrappable,
                      ]}
                    >
                      {destinationTitle}
                    </Text>
                  </View>

                  <View
                    style={[styles.heroActions, isRTL && styles.rowReverse]}
                  >
                    <TouchableOpacity
                      style={styles.heroActionButton}
                      onPress={shareRequest}
                      accessibilityRole="button"
                      accessibilityLabel={t(TRANSLATION_KEY, 'shareRequest')}
                      activeOpacity={0.7}
                    >
                      <Icon
                        name="share-social-outline"
                        type="ionicon"
                        size={theme.responsiveComponents.icon.medium}
                        color={theme.colors.primary}
                      />
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        styles.detailsButton,
                        !requestSectionCollapsed && styles.detailsButtonOpen,
                        isRTL && styles.rowReverse,
                      ]}
                      onPress={toggleRequestSection}
                      accessibilityRole="button"
                      accessibilityLabel={t(TRANSLATION_KEY, 'details')}
                      activeOpacity={0.7}
                    >
                      <Text
                        style={[
                          styles.detailsButtonText,
                          !requestSectionCollapsed &&
                            styles.detailsButtonTextOpen,
                        ]}
                      >
                        {t(TRANSLATION_KEY, 'details')}
                      </Text>
                      <Icon
                        name={
                          requestSectionCollapsed
                            ? 'chevron-down'
                            : 'chevron-up'
                        }
                        type="ionicon"
                        size={theme.responsiveComponents.icon.small}
                        color={
                          requestSectionCollapsed
                            ? theme.colors.primaryDark
                            : theme.colors.textWhite
                        }
                      />
                    </TouchableOpacity>
                  </View>
                </View>

                <View style={[styles.dateRow, isRTL && styles.rowReverse]}>
                  <Icon
                    name="calendar-outline"
                    type="ionicon"
                    size={theme.responsiveComponents.icon.small}
                    color={theme.colors.primary}
                  />
                  <Text style={[styles.heroDates, styles.ltrText]}>
                    {dateRange}
                  </Text>
                </View>

                {/* Quick chips */}
                <View style={[styles.chipsRow, isRTL && styles.rowReverse]}>
                  <View style={[styles.chip, styles.chipAdults]}>
                    <Text style={[styles.chipText, styles.chipAdultsText]}>
                      {t(TRANSLATION_KEY, 'adultsCount', {
                        count: request.adults,
                      })}
                    </Text>
                  </View>

                  {childrenAges.length > 0 && (
                    <View style={[styles.chip, styles.chipChildren]}>
                      <Text style={[styles.chipText, styles.chipChildrenText]}>
                        {t(TRANSLATION_KEY, 'childrenCount', {
                          count: childrenAges.length,
                        })}
                      </Text>
                    </View>
                  )}

                  <View style={[styles.chip, styles.chipBudget]}>
                    <Text style={[styles.chipText, styles.chipBudgetText]}>
                      {`$${request.min_budget} – $${request.max_budget}`}
                    </Text>
                  </View>

                  <View style={[styles.chip, styles.chipRating]}>
                    <Text style={[styles.chipText, styles.chipRatingText]}>
                      {`${request.hotel_rating ?? '-'} ${t(
                        TRANSLATION_KEY,
                        'stars'
                      )} ★`}
                    </Text>
                  </View>
                </View>
              </View>

              {/* Collapsible details */}
              {!requestSectionCollapsed && (
                <View style={styles.detailsBody}>
                  {/* Nationality */}
                  <View style={styles.detailBlock}>
                    <Text style={[styles.detailLabel, textAlignStyle]}>
                      {plainLabel('nationality')}
                    </Text>
                    <Text
                      style={[
                        styles.detailValue,
                        textAlignStyle,
                        styles.wrappable,
                      ]}
                    >
                      {request.travelers_nationality_name ||
                        t(TRANSLATION_KEY, 'notAvailable')}
                    </Text>
                  </View>

                  {/* Children ages */}
                  <View style={styles.detailBlock}>
                    <Text style={[styles.detailLabel, textAlignStyle]}>
                      {t(TRANSLATION_KEY, 'childrenAges')}
                    </Text>
                    {childrenAges.length > 0 ? (
                      <Text
                        style={[
                          styles.detailValue,
                          styles.ltrText,
                          styles.wrappable,
                        ]}
                      >
                        {childrenAges.join(', ')}
                      </Text>
                    ) : (
                      <Text style={[styles.mutedText, textAlignStyle]}>
                        {t(TRANSLATION_KEY, 'noChildren')}
                      </Text>
                    )}
                  </View>

                  {/* Requested hotel details: rooms + meals (rating is a chip) */}
                  <View style={styles.detailBlock}>
                    <Text style={[styles.detailLabel, textAlignStyle]}>
                      {t(TRANSLATION_KEY, 'hotelDetailsRequested')}
                    </Text>
                    <Text
                      style={[styles.detailValue, textAlignStyle, styles.wrappable]}
                    >
                      {`${request.rooms ?? '-'} ${t(
                        TRANSLATION_KEY,
                        'roomsUnit'
                      )}`}
                    </Text>

                    <View style={styles.mealsBlock}>
                      <Text style={[styles.detailSubLabel, textAlignStyle]}>
                        {`${plainLabel('meals')}:`}
                      </Text>
                      {requestMeals.length > 0 ? (
                        <View
                          style={[styles.mealsWrap, isRTL && styles.rowReverse]}
                        >
                          {requestMeals.map((meal) => (
                            <View key={meal} style={styles.mealTag}>
                              <Text style={styles.mealTagText}>
                                {t(TRANSLATION_KEY, meal)}
                              </Text>
                            </View>
                          ))}
                        </View>
                      ) : (
                        <Text style={[styles.mutedText, textAlignStyle]}>
                          {t(TRANSLATION_KEY, 'none')}
                        </Text>
                      )}
                    </View>
                  </View>

                  {/* Notes */}
                  <View style={[styles.detailBlock, styles.detailBlockLast]}>
                    <Text style={[styles.detailLabel, textAlignStyle]}>
                      {plainLabel('notes')}
                    </Text>
                    <Text
                      style={[
                        styles.notesText,
                        textAlignStyle,
                        styles.wrappable,
                      ]}
                    >
                      {request.notes ||
                        t(TRANSLATION_KEY, 'noNotesProvided')}
                    </Text>
                  </View>
                </View>
              )}
            </View>
          </View>
        )}

        {/* Warnings */}
        {!isEditMode &&
          request &&
          inDateReq(request) &&
          request?.offers_number >= MAXIMUM_OFFERS && (
            <View style={styles.section}>
              <View style={styles.warningCard}>
                <Text style={styles.warningText}>
                  {t(TRANSLATION_KEY, 'maximumOffersReached', {
                    maxOffers: MAXIMUM_OFFERS,
                  })}
                </Text>
              </View>
            </View>
          )}

        {!isPermittedToWork && (
          <View style={styles.section}>
            <View style={styles.warningCard}>
              <Text style={styles.warningText}>
                {t(TRANSLATION_KEY, 'notPermittedToWork')}
              </Text>
            </View>
          </View>
        )}

        {request && !inDateReq(request) && (
          <View style={styles.section}>
            <View style={styles.warningCard}>
              <Text style={styles.warningText}>
                {t(TRANSLATION_KEY, 'requestDatesPassed')}
              </Text>
            </View>
          </View>
        )}

        {/* ------------------------------------------------------------------ */}
        {/* OFFER NOTES                                                        */}
        {/* ------------------------------------------------------------------ */}
        {showOfferNotes && (
          <View style={styles.section}>
            <OfferNotes {...offerNotesProps} variant="card" />
          </View>
        )}

        {/* ------------------------------------------------------------------ */}
        {/* 2. ADDED HOTELS                                                    */}
        {/* ------------------------------------------------------------------ */}
        <View style={styles.section}>
          <View style={styles.card}>
            <TouchableOpacity
              style={[styles.sectionHeaderRow, isRTL && styles.rowReverse]}
              onPress={toggleHotelsSection}
              activeOpacity={0.7}
            >
              <View
                style={[
                  styles.sectionHeaderLeft,
                  isRTL && styles.rowReverse,
                ]}
              >
                <Text
                  style={[
                    styles.sectionTitle,
                    textAlignStyle,
                    styles.wrappable,
                  ]}
                >
                  {isEditMode
                    ? t(TRANSLATION_KEY, 'currentHotelsInOffer')
                    : t(TRANSLATION_KEY, 'addedHotels')}
                </Text>
                <View style={styles.countBadge}>
                  <Text style={styles.countBadgeText}>
                    {`${offerHotels.length}/${MAXIMUM_HOTELS}`}
                  </Text>
                </View>
              </View>

              <Icon
                name={hotelsSectionCollapsed ? 'chevron-down' : 'chevron-up'}
                type="ionicon"
                size={theme.responsiveComponents.icon.medium}
                color={theme.colors.textLight}
              />
            </TouchableOpacity>

            {!hotelsSectionCollapsed && (
              <View style={styles.sectionBody}>
                {offerHotels.length === 0 ? (
                  <View style={styles.emptyHotels}>
                    <Icon
                      name="business-outline"
                      type="ionicon"
                      size={theme.responsiveComponents.icon.large}
                      color={theme.colors.textLight}
                    />
                    <Text style={styles.emptyHotelsText}>
                      {t(TRANSLATION_KEY, 'noHotelsAdded')}
                    </Text>
                  </View>
                ) : (
                  <View style={styles.hotelsGrid}>
                    {offerHotels.map((hotel, index) => (
                      <View
                        key={index}
                        style={[
                          styles.hotelCard,
                          { width: hotelCardWidth },
                          index === editingHotelIndex && styles.hotelCardEditing,
                        ]}
                      >
                        <View
                          style={[
                            styles.hotelHeader,
                            isRTL && styles.rowReverse,
                          ]}
                        >
                          <View style={styles.hotelHeaderMain}>
                            <Text
                              style={[styles.hotelLabel, textAlignStyle]}
                            >
                              {plainLabel('hotelName')}
                            </Text>
                            <Text
                              style={[
                                styles.hotelName,
                                textAlignStyle,
                                styles.wrappable,
                              ]}
                            >
                              {hotel.name}
                            </Text>
                            <Text
                              style={[styles.hotelMeta, textAlignStyle]}
                            >
                              {`${hotel.rating} ${t(
                                TRANSLATION_KEY,
                                'stars'
                              )} ★ • ${hotel.rooms} ${
                                hotel.rooms === 1
                                  ? t(TRANSLATION_KEY, 'room')
                                  : t(TRANSLATION_KEY, 'roomsUnit')
                              }`}
                            </Text>
                          </View>

                          <View
                            style={[
                              styles.hotelActions,
                              isRTL && styles.rowReverse,
                            ]}
                          >
                            <View style={styles.priceBadge}>
                              <Text style={styles.priceText}>
                                {`$${hotel.cost}`}
                              </Text>
                            </View>

                            {userCanMakeOffer && (
                              <>
                                <TouchableOpacity
                                  style={[
                                    styles.iconButton,
                                    styles.iconButtonPrimary,
                                  ]}
                                  onPress={() => startEditingHotel(index)}
                                  accessibilityRole="button"
                                  accessibilityLabel={t(
                                    TRANSLATION_KEY,
                                    'editHotel'
                                  )}
                                  activeOpacity={0.7}
                                >
                                  <Icon
                                    name="create-outline"
                                    type="ionicon"
                                    size={
                                      theme.responsiveComponents.icon.medium
                                    }
                                    color={theme.colors.primary}
                                  />
                                </TouchableOpacity>
                                <TouchableOpacity
                                  style={[
                                    styles.iconButton,
                                    styles.iconButtonDanger,
                                  ]}
                                  onPress={() => deleteHotel(index)}
                                  accessibilityRole="button"
                                  accessibilityLabel={t(
                                    TRANSLATION_KEY,
                                    'delete'
                                  )}
                                  activeOpacity={0.7}
                                >
                                  <Icon
                                    name="trash-outline"
                                    type="ionicon"
                                    size={
                                      theme.responsiveComponents.icon.medium
                                    }
                                    color={theme.colors.error}
                                  />
                                </TouchableOpacity>
                              </>
                            )}
                          </View>
                        </View>

                        <View style={styles.hotelBody}>
                          <View style={styles.hotelField}>
                            <Text
                              style={[styles.hotelFieldLabel, textAlignStyle]}
                            >
                              {plainLabel('hotelAddress')}
                            </Text>
                            <Text
                              style={[
                                styles.hotelFieldValue,
                                textAlignStyle,
                                styles.wrappable,
                              ]}
                            >
                              {hotel.address}
                            </Text>
                          </View>

                          <View style={styles.hotelField}>
                            <Text
                              style={[styles.hotelFieldLabel, textAlignStyle]}
                            >
                              {plainLabel('roomType')}
                            </Text>
                            <Text
                              style={[
                                styles.hotelFieldValue,
                                textAlignStyle,
                                styles.wrappable,
                              ]}
                            >
                              {hotel.room_type ||
                                (hotel.room_size
                                  ? `${hotel.room_size} ${t(
                                      TRANSLATION_KEY,
                                      'metersSquared'
                                    )}`
                                  : t(TRANSLATION_KEY, 'notAvailable'))}
                            </Text>
                          </View>

                          <View style={styles.hotelField}>
                            <Text
                              style={[styles.hotelFieldLabel, textAlignStyle]}
                            >
                              {plainLabel('mealsLabel')}
                            </Text>
                            <Text
                              style={[
                                styles.hotelFieldValue,
                                textAlignStyle,
                                styles.wrappable,
                              ]}
                            >
                              {hotel.meals?.length > 0
                                ? hotel.meals
                                    .map((meal) =>
                                      t(TRANSLATION_KEY, meal)
                                    )
                                    .join('، ')
                                : t(TRANSLATION_KEY, 'none')}
                            </Text>
                          </View>

                          {!!hotel.notes && (
                            <View style={styles.hotelField}>
                              <Text
                                style={[
                                  styles.hotelFieldLabel,
                                  textAlignStyle,
                                ]}
                              >
                                {plainLabel('notesLabel')}
                              </Text>
                              <Text
                                style={[
                                  styles.hotelFieldValue,
                                  styles.hotelNotes,
                                  textAlignStyle,
                                  styles.wrappable,
                                ]}
                              >
                                {hotel.notes}
                              </Text>
                            </View>
                          )}
                        </View>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            )}
          </View>
        </View>

        {/* ------------------------------------------------------------------ */}
        {/* 3. ADD / EDIT HOTEL FORM                                           */}
        {/* ------------------------------------------------------------------ */}
        {userCanMakeOffer && (
          <View
            style={styles.section}
            onLayout={(e) => {
              formY.current = e.nativeEvent.layout.y;
            }}
          >
            <View
              style={[
                styles.card,
                editingHotelIndex >= 0 && styles.cardEditing,
              ]}
            >
              <TouchableOpacity
                style={[styles.sectionHeaderRow, isRTL && styles.rowReverse]}
                onPress={() =>
                  setAddHotelSectionCollapsed((prev) => !prev)
                }
                activeOpacity={0.7}
              >
                <View
                  style={[
                    styles.formHeaderLeft,
                    isRTL && styles.rowReverse,
                  ]}
                >
                  <View style={styles.formIconWrap}>
                    <Icon
                      name="add"
                      type="ionicon"
                      size={theme.responsiveComponents.icon.medium}
                      color={theme.colors.primary}
                    />
                  </View>

                  <View style={styles.formHeaderText}>
                    <Text
                      style={[
                        styles.formTitle,
                        textAlignStyle,
                        styles.wrappable,
                      ]}
                    >
                      {editingHotelIndex >= 0
                        ? `${t(TRANSLATION_KEY, 'editHotel')}: ${
                            offerHotels[editingHotelIndex]?.name || ''
                          }`
                        : t(TRANSLATION_KEY, 'addHotelToOffer')}
                    </Text>
                    <Text style={[styles.formSubtitle, textAlignStyle]}>
                      {editingHotelIndex >= 0
                        ? `${editingHotelIndex + 1}/${offerHotels.length}`
                        : t(TRANSLATION_KEY, 'remainingHotels', {
                            remaining: Math.max(
                              MAXIMUM_HOTELS - offerHotels.length,
                              0
                            ),
                            max: MAXIMUM_HOTELS,
                          })}
                    </Text>
                  </View>
                </View>

                <Icon
                  name={
                    addHotelSectionCollapsed ? 'chevron-down' : 'chevron-up'
                  }
                  type="ionicon"
                  size={theme.responsiveComponents.icon.medium}
                  color={theme.colors.textLight}
                />
              </TouchableOpacity>

              {!addHotelSectionCollapsed && (
                <View style={styles.formBody}>
                  <Input
                    {...inputProps}
                    label={`${t(TRANSLATION_KEY, 'hotelName')} *`}
                    value={hotelName}
                    onChangeText={(text) =>
                      setHotelName(text.replace(/\n/g, ' '))
                    }
                    multiline
                    numberOfLines={2}
                    maxLength={150}
                    inputStyle={[
                      commonStyles.inputStyle,
                      styles.multilineInput,
                      textAlignStyle,
                    ]}
                  />

                  <Input
                    {...inputProps}
                    label={`${t(TRANSLATION_KEY, 'hotelAddress')} *`}
                    value={hotelAddress}
                    onChangeText={(text) =>
                      setHotelAddress(text.replace(/\n/g, ' '))
                    }
                    multiline
                    numberOfLines={3}
                    maxLength={200}
                    inputStyle={[
                      commonStyles.inputStyle,
                      styles.multilineInput,
                      textAlignStyle,
                    ]}
                  />

                  <Input
                    {...inputProps}
                    label={`${t(TRANSLATION_KEY, 'roomType')} *`}
                    value={hotelRoomType}
                    onChangeText={setHotelRoomType}
                    multiline
                    numberOfLines={2}
                    maxLength={150}
                    inputStyle={[
                      commonStyles.inputStyle,
                      styles.multilineInput,
                      textAlignStyle,
                    ]}
                  />

                  <View
                    style={[
                      styles.formRow,
                      isCompact && styles.formRowStack,
                      isRTL && !isCompact && styles.rowReverse,
                    ]}
                  >
                    <View style={styles.halfWidth}>
                      <Input
                        {...inputProps}
                        label={`${t(TRANSLATION_KEY, 'numberOfRooms')} *`}
                        value={hotelRooms}
                        onChangeText={setHotelRooms}
                        keyboardType="numeric"
                      />
                    </View>
                    <View style={styles.halfWidth}>
                      <Input
                        {...inputProps}
                        label={`${t(TRANSLATION_KEY, 'totalCostInDollars')} *`}
                        value={hotelCost}
                        onChangeText={setHotelCost}
                        keyboardType="numeric"
                      />
                    </View>
                  </View>

                  <Text
                    style={[
                      styles.fieldLabel,
                      textAlignStyle,
                      styles.fieldLabelSpacing,
                    ]}
                  >
                    {`${t(TRANSLATION_KEY, 'hotelRating')} *`}
                  </Text>
                  <Dropdown
                    style={styles.dropdown}
                    placeholderStyle={commonStyles.placeholderStyle}
                    selectedTextStyle={commonStyles.selectedTextStyle}
                    data={ratingData}
                    labelField="label"
                    valueField="value"
                    value={hotelRating}
                    onChange={(item) => setHotelRating(item.value)}
                    placeholder={t(TRANSLATION_KEY, 'selectRating')}
                  />

                  <Input
                    {...inputProps}
                    label={t(TRANSLATION_KEY, 'notesLabel')}
                    value={hotelNotes}
                    onChangeText={setHotelNotes}
                    multiline
                    numberOfLines={4}
                    inputContainerStyle={styles.notesBox}
                    inputStyle={[
                      commonStyles.inputStyle,
                      styles.notesInput,
                      textAlignStyle,
                    ]}
                  />

                  <Text
                    style={[
                      styles.fieldLabel,
                      textAlignStyle,
                      styles.fieldLabelSpacing,
                    ]}
                  >
                    {t(TRANSLATION_KEY, 'mealsLabel')}
                  </Text>
                  <View
                    style={[styles.mealsContainer, isRTL && styles.rowReverse]}
                  >
                    {['breakfast', 'lunch', 'dinner'].map((meal) => {
                      const on = selectedMeals[meal];
                      return (
                        <TouchableOpacity
                          key={meal}
                          onPress={() =>
                            setSelectedMeals((prev) => ({
                              ...prev,
                              [meal]: !prev[meal],
                            }))
                          }
                          accessibilityRole="checkbox"
                          accessibilityState={{ checked: on }}
                          style={[
                            styles.mealChip,
                            on && styles.mealChipOn,
                            isRTL && styles.rowReverse,
                          ]}
                          activeOpacity={0.7}
                        >
                          <Icon
                            name={
                              on ? 'checkmark-circle' : 'ellipse-outline'
                            }
                            type="ionicon"
                            size={
                              theme.responsiveComponents.icon.small + 2
                            }
                            color={
                              on
                                ? theme.colors.primary
                                : theme.colors.textLight
                            }
                          />
                          <Text
                            style={[
                              styles.mealChipText,
                              on && styles.mealChipTextOn,
                            ]}
                          >
                            {t(TRANSLATION_KEY, meal)}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  <View
                    style={[
                      styles.buttonRow,
                      isCompact && styles.buttonRowStack,
                      isRTL && !isCompact && styles.rowReverse,
                    ]}
                  >
                    {editingHotelIndex >= 0 ? (
                      <>
                        <Button
                          title={t(TRANSLATION_KEY, 'updateHotel')}
                          onPress={updateHotel}
                          buttonStyle={styles.addButton}
                          containerStyle={styles.buttonContainer}
                        />
                        <Button
                          title={t(TRANSLATION_KEY, 'cancel')}
                          type="outline"
                          onPress={cancelEditingHotel}
                          buttonStyle={styles.cancelButton}
                          titleStyle={styles.cancelTitle}
                          containerStyle={styles.buttonContainer}
                        />
                      </>
                    ) : (
                      <Button
                        title={t(TRANSLATION_KEY, 'addHotel')}
                        onPress={addHotel}
                        icon={{
                          name: 'add-circle-outline',
                          type: 'ionicon',
                          size: theme.responsiveComponents.icon.medium,
                          color: theme.colors.textWhite,
                        }}
                        buttonStyle={styles.addButton}
                        containerStyle={styles.buttonContainer}
                      />
                    )}
                  </View>
                </View>
              )}
            </View>
          </View>
        )}

        {/* ------------------------------------------------------------------ */}
        {/* 4. OFFER SUMMARY                                                   */}
        {/* ------------------------------------------------------------------ */}
        <View style={styles.section}>
          <View style={styles.card}>
            <View
              style={[styles.sectionHeaderRow, isRTL && styles.rowReverse]}
            >
              <View
                style={[
                  styles.sectionHeaderLeft,
                  isRTL && styles.rowReverse,
                ]}
              >
                <Text style={[styles.sectionTitle, textAlignStyle]}>
                  {t(TRANSLATION_KEY, 'offerSummary')}
                </Text>
              </View>
              <Text style={[styles.summaryHint, textAlignStyle]}>
                {t(TRANSLATION_KEY, 'calculatedAutomatically')}
              </Text>
            </View>

            <View
              style={[
                styles.summaryFooter,
                summaryStacked && styles.summaryFooterStacked,
                isRTL && !summaryStacked && styles.rowReverse,
              ]}
            >
              <View
                style={[
                  summaryStacked
      ? styles.summaryFooterTextStacked
      : styles.summaryFooterText
                ]}
              >
                <View
                  style={[
                    styles.summaryTitleRow,
                    isRTL && styles.rowReverse,
                  ]}
                >
                  <Text
                    style={[
                      styles.summaryFooterTitle,
                      textAlignStyle,
                      styles.wrappable,
                    ]}
                  >
                    {offerHotels.length > 0
                      ? `${offerHotels.length}/${MAXIMUM_HOTELS} • $${minCost} – $${maxCost} •  ${ratingText} ${t(
                          TRANSLATION_KEY,
                          'stars'
                        )} ★`
                      : t(TRANSLATION_KEY, 'noHotelsAdded')}
                  </Text>
                  {showOfferNotes && (
                    <>
                      <Text style={styles.summaryMetaDot}>•</Text>
                      <OfferNotes
                        {...offerNotesProps}
                        variant="compact"
                        compactCountOnly
                      />
                    </>
                  )}
                </View>
                {userCanMakeOffer && (
                  <Text
                    style={[styles.summaryFooterSubtitle, textAlignStyle]}
                  >
                    {t(TRANSLATION_KEY, 'readyToSubmit')}
                  </Text>
                )}
              </View>

              {userCanMakeOffer && (
                <Button
                  title={
                    isEditMode
                      ? t(TRANSLATION_KEY, 'updateOffer')
                      : t(TRANSLATION_KEY, 'makeOffer')
                  }
                  onPress={makeOffer}
                  loading={submitting}
                  disabled={submitting}
                  icon={{
                    name: 'checkmark-circle-outline',
                    type: 'ionicon',
                    size: isLargeScreen
                      ? theme.responsiveComponents.icon.large
                      : theme.responsiveComponents.icon.medium,
                    color: theme.colors.textWhite,
                  }}
                  buttonStyle={[
                    styles.makeOfferButton,
                    isLargeScreen && styles.makeOfferButtonLarge,
                  ]}
                  titleStyle={[
                    styles.makeOfferTitle,
                    isLargeScreen && styles.makeOfferTitleLarge,
                  ]}
                  disabledStyle={styles.makeOfferDisabled}
                  containerStyle={[
                    styles.makeOfferContainer,
                    summaryStacked && styles.makeOfferContainerStacked,
                    isLargeScreen && styles.makeOfferContainerLarge,
                  ]}
                />
              )}
            </View>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const fieldBoxBase = {
  ...commonStyles.inputContainerStyle,
  borderBottomColor: theme.colors.border,
  borderRadius: theme.borderRadius.lg,
  backgroundColor: theme.colors.backgroundWhite,
  minHeight: theme.responsiveComponents.input.height,
};

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  scrollContent: {
    flexGrow: 1,
    width: '100%',
    maxWidth: 820,
    alignSelf: 'center',
    paddingTop: theme.spacing.md,
    paddingBottom: theme.spacing.huge,
  },
  section: {
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
    paddingHorizontal: theme.spacing.md,
    marginBottom: theme.spacing.md,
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
  wrappable: {
    flexShrink: 1,
    minWidth: 0,
    flexWrap: 'wrap',
  },

  // ---- Shared card ----
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.xl + 2,
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
    overflow: 'hidden',
    ...theme.shadows.sm,
  },
  cardEditing: {
    borderWidth: 2,
    borderColor: theme.colors.primary,
  },

  // ---- Request hero ----
  requestHero: {
    padding: theme.spacing.md,
    gap: theme.spacing.sm + 2,
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: theme.spacing.sm,
  },
  heroTextBox: {
    flex: 1,
    minWidth: 0,
  },
  heroTitle: {
    fontSize: theme.responsiveTypography.fontSize.md,
    fontWeight: '800',
    color: theme.colors.text,
    lineHeight: 22,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    alignSelf: 'flex-start',
    maxWidth: '100%',
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 5,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.backgroundGray,
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
  },
  heroDates: {
    flexShrink: 1,
    fontSize: theme.responsiveTypography.fontSize.sm,
    fontWeight: theme.typography.fontWeight.semibold,
    color: theme.colors.text,
    lineHeight: 18,
  },
  heroActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    flexShrink: 0,
  },
  heroActionButton: {
    width: 44,
    height: 44,
    borderRadius: theme.borderRadius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.primaryLight,
  },
  detailsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    minHeight: 44,
    paddingHorizontal: theme.spacing.md - 2,
    borderRadius: theme.borderRadius.lg,
    backgroundColor: theme.colors.primaryLight,
    borderWidth: 1,
    borderColor: theme.colors.primary,
  },
  detailsButtonOpen: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  detailsButtonText: {
    fontSize: theme.responsiveTypography.fontSize.sm,
    fontWeight: theme.typography.fontWeight.bold,
    color: theme.colors.primaryDark,
  },
  detailsButtonTextOpen: {
    color: theme.colors.textWhite,
  },

  // ---- Chips ----
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
  },
  chipText: {
    fontSize: theme.responsiveTypography.fontSize.xs,
    fontWeight: theme.typography.fontWeight.bold,
  },
  chipAdults: {
    backgroundColor: theme.colors.primaryLight,
    borderColor: theme.colors.primary,
  },
  chipAdultsText: {
    color: theme.colors.primaryDark,
  },
  chipChildren: {
    backgroundColor: theme.colors.infoLight,
    borderColor: theme.colors.info,
  },
  chipChildrenText: {
    color: theme.colors.info,
  },
  chipBudget: {
    backgroundColor: theme.colors.successLight,
    borderColor: theme.colors.success,
  },
  chipBudgetText: {
    color: theme.colors.successDark,
  },
  chipRating: {
    backgroundColor: theme.colors.warningLight,
    borderColor: theme.colors.warningBorder,
  },
  chipRatingText: {
    color: theme.colors.warningTitle,
  },

  // ---- Request details ----
  detailsBody: {
    paddingHorizontal: theme.spacing.md,
    borderTopWidth: 1,
    borderTopColor: theme.colors.borderLight,
  },
  detailBlock: {
    paddingVertical: theme.spacing.md - 2,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderLight,
  },
  detailBlockLast: {
    borderBottomWidth: 0,
  },
  detailLabel: {
    fontSize: theme.responsiveTypography.fontSize.xs,
    fontWeight: theme.typography.fontWeight.bold,
    color: theme.colors.textSecondary,
    marginBottom: 4,
  },
  detailValue: {
    fontSize: theme.responsiveTypography.fontSize.md,
    fontWeight: theme.typography.fontWeight.semibold,
    color: theme.colors.text,
    lineHeight: 22,
  },
  detailSubLabel: {
    fontSize: theme.responsiveTypography.fontSize.sm,
    fontWeight: theme.typography.fontWeight.bold,
    color: theme.colors.primaryDark,
  },
  mealsBlock: {
    marginTop: theme.spacing.sm,
  },
  mealsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 6,
  },
  mealTag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: theme.borderRadius.sm,
    backgroundColor: theme.colors.backgroundGray,
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
  },
  mealTagText: {
    fontSize: theme.responsiveTypography.fontSize.xs,
    fontWeight: theme.typography.fontWeight.semibold,
    color: theme.colors.textSecondary,
  },
  mutedText: {
    fontSize: theme.responsiveTypography.fontSize.sm,
    color: theme.colors.textLight,
    fontStyle: 'italic',
  },
  notesText: {
    fontSize: theme.responsiveTypography.fontSize.sm,
    fontWeight: theme.typography.fontWeight.regular,
    fontStyle: 'italic',
    color: theme.colors.textLight,
    lineHeight: 20,
  },

  // ---- Section headers ----
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.md - 2,
  },
  sectionHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    flex: 1,
    minWidth: 0,
  },
  sectionTitle: {
    fontSize: theme.responsiveTypography.fontSize.lg,
    fontWeight: theme.typography.fontWeight.bold,
    color: theme.colors.text,
    flexShrink: 1,
  },
  countBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.primaryLight,
    borderWidth: 1,
    borderColor: theme.colors.primary,
    flexShrink: 0,
  },
  countBadgeText: {
    fontSize: theme.responsiveTypography.fontSize.xs,
    fontWeight: theme.typography.fontWeight.bold,
    color: theme.colors.primaryDark,
  },
  sectionBody: {
    padding: theme.spacing.md,
    borderTopWidth: 1,
    borderTopColor: theme.colors.borderLight,
  },

  // ---- Hotels list ----
  hotelsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.sm,
  },
  hotelCard: {
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.md,
    backgroundColor: theme.colors.backgroundWhite,
  },
  hotelCardEditing: {
    borderWidth: 2,
    borderColor: theme.colors.primary,
    backgroundColor: theme.colors.primaryLight,
  },
  hotelHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing.sm,
    paddingBottom: theme.spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderLight,
  },
  hotelHeaderMain: {
    flex: 1,
    minWidth: 0,
  },
  hotelLabel: {
    fontSize: 11,
    fontWeight: theme.typography.fontWeight.semibold,
    color: theme.colors.textLight,
    marginBottom: 2,
  },
  hotelName: {
    fontSize: theme.responsiveTypography.fontSize.md,
    fontWeight: '800',
    color: theme.colors.text,
    lineHeight: 21,
  },
  hotelMeta: {
    marginTop: 4,
    fontSize: theme.responsiveTypography.fontSize.xs,
    fontWeight: theme.typography.fontWeight.semibold,
    color: theme.colors.textSecondary,
  },
  hotelActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexShrink: 0,
  },
  priceBadge: {
    backgroundColor: theme.colors.primaryLight,
    borderWidth: 1,
    borderColor: theme.colors.primary,
    borderRadius: theme.borderRadius.md,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  priceText: {
    fontSize: theme.responsiveTypography.fontSize.sm,
    fontWeight: '800',
    color: theme.colors.primaryDark,
  },
  iconButton: {
    padding: 6,
    borderRadius: theme.borderRadius.md,
  },
  iconButtonPrimary: {
    backgroundColor: theme.colors.primaryLight,
  },
  iconButtonDanger: {
    backgroundColor: theme.colors.errorLight,
  },
  hotelBody: {
    paddingTop: theme.spacing.sm,
    gap: theme.spacing.sm,
  },
  hotelField: {
    gap: 2,
  },
  hotelFieldLabel: {
    fontSize: 11,
    fontWeight: theme.typography.fontWeight.semibold,
    color: theme.colors.textLight,
  },
  hotelFieldValue: {
    fontSize: theme.responsiveTypography.fontSize.sm,
    fontWeight: theme.typography.fontWeight.semibold,
    color: theme.colors.text,
    lineHeight: 20,
  },
  hotelNotes: {
    fontWeight: theme.typography.fontWeight.regular,
    color: theme.colors.textSecondary,
  },
  emptyHotels: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: theme.spacing.xl,
    gap: theme.spacing.sm,
  },
  emptyHotelsText: {
    fontSize: theme.responsiveTypography.fontSize.sm,
    color: theme.colors.textSecondary,
    textAlign: 'center',
  },

  // ---- Add hotel form ----
  formHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    flex: 1,
    minWidth: 0,
  },
  formIconWrap: {
    width: 36,
    height: 36,
    borderRadius: theme.borderRadius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.primaryLight,
    flexShrink: 0,
  },
  formHeaderText: {
    flex: 1,
    minWidth: 0,
  },
  formTitle: {
    fontSize: theme.responsiveTypography.fontSize.sm,
    fontWeight: theme.typography.fontWeight.bold,
    color: theme.colors.text,
    lineHeight: 20,
  },
  formSubtitle: {
    fontSize: 11,
    color: theme.colors.textLight,
    marginTop: 2,
  },
  formBody: {
    padding: theme.spacing.md,
    borderTopWidth: 1,
    borderTopColor: theme.colors.borderLight,
  },
  fieldContainer: {
    paddingHorizontal: 0,
    marginBottom: theme.spacing.md,
     minWidth: 0,
  },
  fieldBox: {
    ...fieldBoxBase,
     minWidth: 0,
  },
  fieldLabel: {
    fontSize: theme.responsiveTypography.fontSize.sm,
    fontWeight: theme.typography.fontWeight.medium,
    color: theme.colors.textSecondary,
    marginBottom: theme.spacing.xs,
  },
  fieldLabelSpacing: {
    marginBottom: theme.spacing.xs,
  },
  multilineInput: {
    minHeight: 56,
    textAlignVertical: 'top',
  },
  formRow: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
  },
  formRowStack: {
    flexDirection: 'column',
    gap: 0,
  },
  halfWidth: {
    flex: 1,
    minWidth: 0,
  },
  dropdown: {
    ...commonStyles.dropdown,
    height: theme.responsiveComponents.input.height,
    borderRadius: theme.borderRadius.lg,
    marginBottom: theme.spacing.md,
  },
  notesBox: {
    ...fieldBoxBase,
    minHeight: 100,
    maxHeight: 160,
    alignItems: 'flex-start',
  },
  notesInput: {
    minHeight: 100,
    textAlignVertical: 'top',
    paddingTop: theme.spacing.sm,
    paddingHorizontal: theme.spacing.sm,
    fontSize: theme.responsiveTypography.fontSize.md,
  },
  mealsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.lg,
  },
  mealChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
    paddingVertical: theme.components.tag.paddingVertical + 2,
    paddingHorizontal: theme.responsiveComponents.tag.paddingHorizontal,
    borderRadius: theme.borderRadius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.backgroundWhite,
  },
  mealChipOn: {
    backgroundColor: theme.colors.primaryLight,
    borderColor: theme.colors.primary,
  },
  mealChipText: {
    fontSize: theme.responsiveTypography.fontSize.sm,
    color: theme.colors.textSecondary,
  },
  mealChipTextOn: {
    color: theme.colors.primaryDark,
    fontWeight: theme.typography.fontWeight.semibold,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    marginTop: theme.spacing.xs,
  },
  buttonRowStack: {
    flexDirection: 'column',
    gap: theme.spacing.sm,
  },
  buttonContainer: {
    flex: 1,
  },
  addButton: {
    backgroundColor: theme.colors.primary,
    borderRadius: theme.borderRadius.md,
    height: theme.responsiveComponents.button.height,
  },
  cancelButton: {
    borderColor: theme.colors.borderDark,
    borderRadius: theme.borderRadius.md,
    height: theme.responsiveComponents.button.height,
  },
  cancelTitle: {
    color: theme.colors.textSecondary,
  },

  // ---- Offer summary ----
  summaryHint: {
    fontSize: 11,
    fontWeight: '600',
    color: theme.colors.textLight,
    flexShrink: 0,
  },
  summaryFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    padding: theme.spacing.md,
    borderTopWidth: 1,
    borderTopColor: theme.colors.borderLight,
  },
  summaryFooterStacked: {
    flexDirection: 'column',
    alignItems: 'stretch',
  },
  summaryFooterText: {
    flex: 1,
    minWidth: 0,
  },
  summaryFooterTextStacked: {
    minWidth: 0,
    width: '100%',
  },
  summaryFooterTitle: {
    fontSize: theme.responsiveTypography.fontSize.sm,
    fontWeight: theme.typography.fontWeight.bold,
    color: theme.colors.text,
  },
  summaryTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  summaryMetaDot: {
    fontSize: theme.responsiveTypography.fontSize.sm,
    color: theme.colors.textSecondary,
  },
  summaryFooterSubtitle: {
    fontSize: 11,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  makeOfferContainer: {
    minWidth: 130,
    flexShrink: 0,
  },
  makeOfferContainerStacked: {
    width: '100%',
    minWidth: 0,
     alignSelf: 'stretch',
  },
  makeOfferContainerLarge: {
    minWidth: 190,
  },
  makeOfferButton: {
    backgroundColor: theme.colors.secondaryDark,
    borderRadius: theme.borderRadius.md,
    height: theme.responsiveComponents.button.height,
  },
  makeOfferButtonLarge: {
    height: 56,
    borderRadius: theme.borderRadius.lg,
    paddingHorizontal: theme.spacing.xl,
  },
  makeOfferTitle: {
    fontWeight: theme.typography.fontWeight.semibold,
  },
  makeOfferTitleLarge: {
    fontSize: theme.responsiveTypography.fontSize.lg,
  },
  makeOfferDisabled: {
    backgroundColor: theme.colors.disabled,
  },

  // ---- Warnings ----
  warningCard: {
    borderRadius: theme.borderRadius.lg,
    backgroundColor: theme.colors.warningLight,
    borderWidth: 1,
    borderColor: theme.colors.warningBorder,
    padding: theme.spacing.md,
    ...theme.shadows.sm,
  },
inputShrink: {
  minWidth: 0,
  width: '100%',
},
  warningText: {
    color: theme.colors.warningTitle,
    textAlign: 'center',
    fontWeight: theme.typography.fontWeight.bold,
    fontSize: theme.responsiveTypography.fontSize.sm,
  },
});

export default AgentTravelRequestDetailsScreen;
