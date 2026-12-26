import { TextInput, View, StyleSheet, ScrollView, Platform, KeyboardAvoidingView, TouchableOpacity ,Image,Linking} from 'react-native';
import React, { useState, useEffect, useRef } from 'react';
import supabase from '../config/supabase';
import { Button, Text, Icon } from '../components/rne';
import { Dropdown } from 'react-native-element-dropdown';
import DateTimePicker from '@react-native-community/datetimepicker';
import format from 'date-fns/format';
import { checkUserRole, getCurrentUser, signOut } from '../utils/auth';
import { removeFirstOccurrence } from '../utils/arrayUtils';
import { showAlert } from "../components/ShowAlert";
import { unsubscribeChannels } from '../utils/channelUtils.js';
import { useTranslation } from '../config/localization';
import { theme, commonStyles, responsive } from '../styles/theme';
import ClientAuthModal from '../components/ClientAuthModal';
import storage from '../utils/storage';
import LanguageSelector from '../components/LanguageSelector';
import DropdownSearchInput from '../components/DropdownSearchInput';
// Web-only: Inject CSS for button hover
if (Platform.OS === 'web' && typeof document !== 'undefined') {
  const style = document.createElement('style');
  style.innerHTML = `
    .cta-button button {
      transition: all 0.2s ease;
    }
    
    .cta-button:hover button {
      background-color: #E85D28 !important;
      box-shadow: 0 6px 12px rgba(0,0,0,0.15) !important;
      transform: translateY(-1px);
    }
    
    .cta-button:active button {
      transform: translateY(0px);
    }
  `;
  document.head.appendChild(style);
}
const SOCIAL_LINKS = [
  { name: 'facebook', label: 'Facebook', url: 'https://www.facebook.com/profile.php?id=61594052800048' },
  { name: 'instagram', label: 'Instagram', url: 'https://www.instagram.com/alghorfaa/' },
    { name: 'tiktok', label: 'TikTok', url: 'https://www.tiktok.com/@alghorfaa',type: 'ionicon',  },
];
const openSocialLink = (url) => {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    // New tab so users don't lose a half-filled form
    window.open(url, '_blank', 'noopener,noreferrer');
  } else {
    Linking.openURL(url).catch(() => {});
  }
};
// Minimum whole-trip cost a client can submit (in dollars).
const MIN_TRIP_BUDGET = 50;
const renderDropdownSearch = (placeholder, height = 40) => (onChangeText) => (
  <DropdownSearchInput onChangeText={onChangeText} placeholder={placeholder} height={height} />
);
export default function TravelRequestForm({ navigation, route }) {
  const { t, language } = useTranslation();

  useEffect(() => {
   // checkUserRole("client", navigation, "Signin");
  }, [navigation]);

  const channelsRef = useRef([]);
  const [isEditing, setIsEditing] = useState(!!route?.params?.requestId);
  const [requestId, setRequestId] = useState(route?.params?.requestId);
  const [allCountries, setAllCountries] = useState([]);
  const [areas, setAreas] = useState([]);
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(isEditing);
  const [showStartDatePicker, setShowStartDatePicker] = useState(false);
  const [showEndDatePicker, setShowEndDatePicker] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const countryDropdownRef = useRef(null);
  const areaDropdownRef = useRef(null);
  const nationalityDropdownRef = useRef(null);
  const preferredAgentsDropdownRef = useRef(null);

  const [formData, setFormData] = useState({
    startDate: new Date(),
    endDate: new Date(new Date().setDate(new Date().getDate() + 1)),
    requestCountry: null,
    requestArea: null,
    numOfAdults: '1',
    requestChildren: [],
    hotelRating: 4,
    numOfRooms: '1',
    meals: [],
    minBudget: String(MIN_TRIP_BUDGET),
    maxBudget: String(MIN_TRIP_BUDGET),
    travelersNationality: null,
    preferredAgentsCountries: [],
    notes: ''
  });
  const [showAgePicker, setShowAgePicker] = useState(false);
  const allChildrenAges = Array.from({ length: 18 }, (_, i) => ({
    label: t('TravelRequestForm', 'yearsLabel', { age: i }),
    value: i
  }));

  const resetForm = () => {
    setIsEditing(false);
    setRequestId(null);
  }
 
  useEffect(() => {
  const checkAuth = async () => {
    
    
    try {
      // Lightweight: just check if session exists (no refresh, no network)
      const { data: { session } } = await supabase.auth.getSession();
      setIsAuthenticated(!!session);
    } catch {
      setIsAuthenticated(false);
    }
  };
  
  checkAuth();
}, []);
useEffect(() => {
  (async () => {
    const raw = await storage.getItem('pendingOffer');
    if (!raw) return;
    const { offerId } = JSON.parse(raw);
    await storage.removeItem('pendingOffer');
    navigation.navigate('ClientOfferDetails', { offerId });
  })();
}, []);
  useEffect(() => {
    const fetchRequestData = async () => {
      if (!isEditing) return;

      try {
        setInitialLoading(true);
        const user = await getCurrentUser();
        if (!user) {
          showAlert(t('TravelRequestForm', 'error'), t('TravelRequestForm', 'userNotFound'));
          await signOut(navigation);
          return;
        }

        const { data: request, error } = await supabase
          .from('travel_requests')
          .select('*')
          .eq('id', requestId)
          .eq('creator_id', user.id)
          .single();

        if (error) {
          if (error.code === 'PGRST116') {
            showAlert(t('TravelRequestForm', 'error'), t('TravelRequestForm', 'requestNotFound'));
            navigation.goBack();
          } else {
            showAlert(
              t('TravelRequestForm', 'error'),
              t('TravelRequestForm', 'failedLoadRequestData'),
              [
                {
                  text: t('TravelRequestForm', 'tryAgain'), onPress: () => {
                    setTimeout(() => fetchRequestData(), 100);
                  }
                },
                { text: t('TravelRequestForm', 'cancel'), style: 'cancel' }
              ]
            );
          }

          return;
        }

        const { data: offers, error: offersError } = await supabase
          .from('offers')
          .select('id')
          .eq('request_id', requestId);

        if (offersError) {
          showAlert(t('TravelRequestForm', 'error'), t('TravelRequestForm', 'failedToCheckRequestStatus'));
          navigation.goBack();
          return;
        }

        setFormData({
          startDate: new Date(request.start_date),
          endDate: new Date(request.end_date),
          requestCountry: request.request_country,
          requestArea: request.request_area,
          numOfAdults: request.adults.toString(),
          requestChildren: request.children || [],
          hotelRating: request.hotel_rating,
          numOfRooms: request.rooms.toString(),
          meals: request.meals || [],
          minBudget: request.min_budget.toString(),
          maxBudget: request.max_budget.toString(),
          travelersNationality: request.travelers_nationality,
          preferredAgentsCountries: request.preferred_agents_countries || [],
          notes: request.notes || ''
        });

      } catch (error) {
        showAlert(t('TravelRequestForm', 'error'), error.message);
        navigation.goBack();
      } finally {
        setInitialLoading(false);
      }
    };

    fetchRequestData();
  }, [isEditing, requestId, navigation]);

  useEffect(() => {
    const fetchCountries = async () => {
      try {
        const { data, error } = await supabase
          .from('minimum_countries_info')
          .select('*')
          .order('country_name');

        if (error) throw error;
        setAllCountries(data);
      } catch (error) {
        showAlert(t('TravelRequestForm', 'error'), error.message);
      }
    };

    fetchCountries();

    return () => {
      unsubscribeChannels(channelsRef.current);
    };
  }, []);

  useEffect(() => {
    const fetchAreas = async () => {
      if (!formData.requestCountry) {
        setAreas([]);
        return;
      }

      try {
        const { data, error } = await supabase
          .from('areas')
          .select('*')
          .eq('country_id', formData.requestCountry)
          .eq('can_visit', true)
          .order('area_name');

        if (error) throw error;
        setAreas(data);
      } catch (error) {
        showAlert(t('TravelRequestForm', 'error'), error.message);
      }
    };

    fetchAreas();
  }, [formData.requestCountry]);

  // Always points to the latest handleSubmit, so the alert button submits the current form
  const handleSubmitRef = useRef(null);
  const draftPromptShownRef = useRef(false);
  const submittingRef = useRef(false);

  const offerDraftSubmit = async () => {
    if (draftPromptShownRef.current) return;
    draftPromptShownRef.current = true;

    showAlert(
      t('TravelRequestForm', 'draftRestored'),
      t('TravelRequestForm', 'submitDraftQuestion'),
      [
        { text: t('TravelRequestForm', 'submitRequest'), onPress: () => handleSubmitRef.current() },
        { text: t('TravelRequestForm', 'notNow'), style: 'cancel' }
      ]
    );
  };

  // Restore pending request from storage
  useEffect(() => {
    const loadPendingRequest = async () => {
      const savedData = await storage.getItem('pendingTravelRequest');
      if (savedData) {
        try {
          const parsedData = JSON.parse(savedData);
           const restoredData = {
            ...parsedData,
            startDate: new Date(parsedData.startDate),
            endDate: new Date(parsedData.endDate)
          };
          setFormData(restoredData);
          const { data: { session } } = await supabase.auth.getSession();
          if (session) {
            await offerDraftSubmit();
          } else {
            // Keep the draft saved until the user signs in
            showAlert(t('TravelRequestForm', 'draftRestored'));
          }
        } catch (error) {
          console.error('Error parsing saved request:', error);
          // Clear corrupted data
          await storage.removeItem('pendingTravelRequest');
        }
      }
    };

    loadPendingRequest();
  }, []); // Empty dependency array - only run once on mount
 

  const onStartDateChange = (event, selectedDate) => {
    setShowStartDatePicker(false);
    if (selectedDate) {
      // Ensure start date is not in the past (handled by minimumDate prop in DateTimePicker but good to enforce logic)
      const today = new Date();
      today.setHours(0,0,0,0);
      if (selectedDate < today) {
          selectedDate = today;
      }

      // Logic: End date must be at least 1 day after start date
      const nextDay = new Date(selectedDate);
      nextDay.setDate(nextDay.getDate() + 1);

      let newEndDate = formData.endDate;
      if (format(formData.endDate, 'yyyy-MM-dd') <= format(selectedDate, 'yyyy-MM-dd')) {
        newEndDate = nextDay;
      }

      setFormData({
        ...formData,
        startDate: selectedDate,
        endDate: newEndDate
      });
    }
  };

  const onEndDateChange = (event, selectedDate) => {
    setShowEndDatePicker(false);
    if (selectedDate) {
      setFormData({
        ...formData,
        endDate: selectedDate
      });
    }
  };

  const addChild = (age) => {
    setFormData({
      ...formData,
      requestChildren: [...formData.requestChildren, age]
    });
  };

  const removeChild = (age) => {
    setFormData({
      ...formData,
      requestChildren: removeFirstOccurrence(formData.requestChildren, age)
    });
  }

  const toggleMeal = (meal) => {
    const meals = [...formData.meals];
    const index = meals.indexOf(meal);

    if (index === -1) {
      meals.push(meal);
    } else {
      meals.splice(index, 1);
    }

    setFormData({
      ...formData,
      meals
    });
  };

  const addPreferredAgentCountry = (countryId) => {
    if (formData.preferredAgentsCountries.length < 2 && !formData.preferredAgentsCountries.includes(countryId)) {
      setFormData({
        ...formData,
        preferredAgentsCountries: [...formData.preferredAgentsCountries, countryId]
      });
    }
  };

  const removePreferredAgentCountry = (countryId) => {
    setFormData({
      ...formData,
      preferredAgentsCountries: formData.preferredAgentsCountries.filter(id => id !== countryId)
    });
  };

  const handleSubmit = async () => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    let sent = false;

    try {
      // Check authentication FIRST
      const user = await getCurrentUser();

      if (!user) {
        await storage.setItem('pendingTravelRequest', JSON.stringify({
          ...formData,
          startDate: formData.startDate.toISOString(),
          endDate: formData.endDate.toISOString()
        }));
        showAlert(
          t('TravelRequestForm', 'authenticationRequired'),
          t('TravelRequestForm', 'pleaseSignInOrSignUpToSubmitRequest'),
          [
            {
              text: t('TravelRequestForm', 'signInOrSignUp'),
              onPress: () => setShowAuthModal(true)
            },
            {
              text: t('TravelRequestForm', 'cancel'),
              style: 'cancel'
            }
          ]
        );
        return;
      }
      const today = new Date().setHours(0, 0, 0, 0);
      if (formData.startDate < new Date(today)) {
        showAlert(t('TravelRequestForm', 'datesNotValid'));
        return;
      }
      if (format(formData.startDate, 'yyyy-MM-dd') >= format(formData.endDate, 'yyyy-MM-dd')) {
        showAlert(t('TravelRequestForm', 'datesNotValid'));
        return;
      }
      if (!formData.requestCountry) {
        showAlert(t('TravelRequestForm', 'pleaseSelectDestinationCountry'));
        return;
      }
      if (!formData.requestArea) {
        showAlert(t('TravelRequestForm', 'pleaseSelectDestinationArea'));
        return;
      }
      if (!formData.numOfAdults || parseInt(formData.numOfAdults) < 1) {
        showAlert(t('TravelRequestForm', 'pleaseEnterAtLeastOneAdult'));
        return;
      }
      if (!formData.hotelRating && formData.hotelRating !== 0) {
        showAlert(t('TravelRequestForm', 'pleaseSelectHotelRating'));
        return;
      }
      if (!formData.numOfRooms || parseInt(formData.numOfRooms) < 1) {
        showAlert(t('TravelRequestForm', 'pleaseEnterAtLeastOneRoom'));
        return;
      }
      if (!formData.maxBudget || parseInt(formData.maxBudget) < MIN_TRIP_BUDGET) {
        showAlert(t('TravelRequestForm', 'pleaseEnterTripBudget', { min: MIN_TRIP_BUDGET }));
        return;
      }
      if (!formData.travelersNationality) {
        showAlert(t('TravelRequestForm', 'pleaseSelectTravelersNationality'));
        return;
      }
      if (formData.preferredAgentsCountries.length === 0) {
        showAlert(t('TravelRequestForm', 'pleaseChooseAtLeastOneCountryWhereYouCanPayAgents'));
        return;
      }

      setLoading(true);

      const { data: refreshedCountries, error: countriesError } = await supabase
        .from('minimum_countries_info')
        .select('*')
        .order('country_name');

      setAllCountries(refreshedCountries);
      if (countriesError) {
        showAlert(t('TravelRequestForm', 'failedValidateCountries'));
        return;
      }

      const destinationCountry = refreshedCountries.find(c => c.id === formData.requestCountry);
      if (!destinationCountry || !destinationCountry.can_visit) {
        setFormData(prev => ({
          ...prev,
          requestCountry: null,
          requestArea: null
        }));

        if (countryDropdownRef.current) {
          countryDropdownRef.current.reset();
        }
        if (areaDropdownRef.current) {
          areaDropdownRef.current.reset();
        }

        showAlert(t('TravelRequestForm', 'selectedDestinationCountryNoLongerAvailable'));
        return;
      }

      const nationalityCountry = refreshedCountries.find(c => c.id === formData.travelersNationality);
      if (!nationalityCountry || !nationalityCountry.citizens_can_travel) {
        setFormData(prev => ({
          ...prev,
          travelersNationality: null
        }));

        if (nationalityDropdownRef.current) {
          nationalityDropdownRef.current.reset();
        }

        showAlert(t('TravelRequestForm', 'selectedNationalityNoLongerAllowedToTravel'));
        return;
      }

      if (formData.preferredAgentsCountries.length > 0) {
        const invalidAgentCountries = formData.preferredAgentsCountries.filter(
          countryId => !refreshedCountries.some(c => c.id === countryId)
        );

        if (invalidAgentCountries.length > 0) {
          setFormData(prev => ({
            ...prev,
            preferredAgentsCountries: []
          }));

          if (preferredAgentsDropdownRef.current) {
            preferredAgentsDropdownRef.current.reset();
          }

          showAlert(t('TravelRequestForm', 'somePreferredAgentCountriesNoLongerAvailable'));
          return;
        }
      }

      const { data: refreshedAreas, error: areasError } = await supabase
        .from('areas')
        .select('*')
        .eq('country_id', formData.requestCountry)
        .eq('can_visit', true)
        .order('area_name');

      setAreas(refreshedAreas);
      if (areasError) {
        showAlert(t('TravelRequestForm', 'failedValidateAreas'));
        return;
      }

      const selectedArea = refreshedAreas.find(a => a.id === formData.requestArea);
      if (!selectedArea) {
        setFormData(prev => ({
          ...prev,
          requestArea: null
        }));

        if (areaDropdownRef.current) {
          areaDropdownRef.current.reset();
        }

        showAlert(t('TravelRequestForm', 'selectedAreaNoLongerAvailable'));
        return;
      }

      const requestData = {
        adults: parseInt(formData.numOfAdults),
        children: formData.requestChildren,
        min_budget: parseInt(formData.maxBudget),
        max_budget: parseInt(formData.maxBudget),
        notes: formData.notes,
        start_date: format(formData.startDate, 'yyyy-MM-dd'),
        end_date: format(formData.endDate, 'yyyy-MM-dd'),
        rooms: parseInt(formData.numOfRooms),
        hotel_rating: formData.hotelRating,
        request_country: formData.requestCountry,
        request_area: formData.requestArea,
        travelers_nationality: formData.travelersNationality,
        meals: formData.meals,
        preferred_agents_countries: formData.preferredAgentsCountries,
        updated_at: new Date().toISOString(),
      };
        
      let error;

      if (isEditing) {
        const updateResult = await supabase
          .from('travel_requests')
          .update(requestData)
          .eq('id', requestId)
          .eq('creator_id', user.id);
        error = updateResult.error;

      } else {
        const insertResult = await supabase
          .from('travel_requests')
          .insert([{
            ...requestData,
            creator_id: user.id
          }]);
        error = insertResult.error;

      }

      if (error) {
        throw error;
      }
      sent = true;
      await storage.removeItem('pendingTravelRequest').catch((err) => {
        console.warn('Failed to clear pending travel request draft:', err);
      });
      showAlert(
        t('TravelRequestForm', 'success'),
        isEditing ? t('TravelRequestForm', 'travelRequestUpdatedSuccessfully') : t('TravelRequestForm', 'travelRequestSubmittedSuccessfully')
      );

      setTimeout(() => {
        navigation.reset({
          index: 0,
          routes: [{ name: 'Requests' }],
        });
      }, 3000);

    } catch (error) {
      showAlert(t('TravelRequestForm', 'error'), t('TravelRequestForm', 'anErrorHappenedPleaseTryAgain'));
     
  
    } finally {
      if (!sent) {
        submittingRef.current = false;
        setLoading(false);
      }
    }
  };

 
  handleSubmitRef.current = handleSubmit;

  if (initialLoading) {
    return (
      <View style={[styles.container, commonStyles.loadingContainer]}>
        <Text>{t('TravelRequestForm', 'loadingRequestData')}</Text>
      </View>
    );
  }

  // Grow the notes box with its text so it never scrolls inside the page
  const noteLines = formData.notes.split('\n')
    .reduce((total, line) => total + Math.max(1, Math.ceil(line.length / 30)), 0);
  const notesHeight = Math.max(90, noteLines * 22 + 24);
  const nights = Math.max(1, Math.round((formData.endDate - formData.startDate) / 86400000));
  const tr = key => t('TravelRequestForm', key);

  const chip = (key, label, selected, onPress, wide, icon) => (
    <TouchableOpacity key={key} onPress={onPress}
      style={[styles.chip, wide && styles.chipWide, selected && styles.chipSelected]}>
      {icon && (
        <Icon type="font-awesome-5" name={icon} size={responsive(14)}
          color={selected ? theme.colors.primaryDark : theme.colors.text} containerStyle={styles.chipIcon} />
      )}
      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{label}</Text>
    </TouchableOpacity>
  );

  const counter = (field, label) => {
    const value = parseInt(formData[field]) || 1;
    const set = next => setFormData({ ...formData, [field]: String(Math.min(1000, Math.max(1, next))) });
    return (
      <View style={styles.counterRow}>
        <Text style={styles.label}>{label}</Text>
        <View style={styles.counter}>
          <TouchableOpacity style={styles.counterButton} onPress={() => set(value - 1)}>
            <Text style={styles.counterSign}>−</Text>
          </TouchableOpacity>
          <Text style={styles.counterValue}>{value}</Text>
          <TouchableOpacity style={styles.counterButton} onPress={() => set(value + 1)}>
            <Text style={styles.counterSign}>+</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  const dateField = (field, label, show, setShow, onChange, minimumDate) => (
    <View style={styles.flexItem}>
      <Text style={styles.smallLabel}>{label}</Text>
      {Platform.OS === 'web' ? (
        <input
          type="date"
          value={format(formData[field], 'yyyy-MM-dd')}
          min={format(minimumDate, 'yyyy-MM-dd')}
          onChange={(e) => { if (e.target.value) onChange(null, new Date(e.target.value)); }}
          style={styles.webDateInput}
        />
      ) : (
        <>
          <TouchableOpacity onPress={() => setShow(true)} style={styles.dateTouchable}>
            <Text style={styles.valueText}>{format(formData[field], 'MMM dd, yyyy')}</Text>
          </TouchableOpacity>
          {show && (
            <DateTimePicker value={formData[field]} mode="date" display="default"
              onChange={onChange} minimumDate={minimumDate} />
          )}
        </>
      )}
    </View>
  );

  const budgetField = (field, label) => (
    <View>
      <Text style={styles.smallLabel}>{label}</Text>
      <TextInput
        keyboardType="numeric"
        value={formData[field]}
        onChangeText={(text) => {
          const value = text.replace(/[^0-9]/g, '');
          if (value === '' || parseInt(value) <= 1000000) setFormData({ ...formData, [field]: value });
        }}
        style={styles.textInput}
      />
    </View>
  );

  const dropdownProps = {
    labelField: 'label',
    valueField: 'value',
    placeholderStyle: styles.placeholderStyle,
    selectedTextStyle: styles.selectedTextStyle,
    // Prevent the list from snapping back to the selected item while scrolling
    autoScroll: false,
  };
  const rowIcon = name => (
    <Icon type="font-awesome-5" name={name} size={responsive(16)} color={theme.colors.primaryDark}
      containerStyle={styles.rowIcon} />
  );

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={Platform.OS === "ios" ? 64 : 40}
    >
      <ScrollView style={styles.container}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: 60 }}
      >
        {!isAuthenticated && (
          <View>
            <View style={styles.topBar}>
              <TouchableOpacity style={styles.signInButton} onPress={() => navigation.navigate('Signin')}>
                <Text style={styles.signInButtonText}>{t('SigninScreen', 'login')}</Text>
              </TouchableOpacity>
              <LanguageSelector />
            </View>
            <View style={styles.hero}>
              <View style={styles.logoBox}>
                <Image source={require('../../assets/logo.png')} style={styles.logo} resizeMode="contain" />
              </View>
              <Text style={styles.brandName}>{t('SigninScreen', 'title')}</Text>
              <Text style={styles.heroTitle}>{t('SigninScreen', 'mainHeadline')}</Text>
              <Text style={styles.heroSubtitle}>{tr('compareAndChoose')}</Text>
            </View>
          </View>
        )}

        <View style={[styles.formCard, !isAuthenticated && styles.formCardOverlap]}>
          <Text style={styles.formTitle}>{isEditing ? tr('editTravelRequest') : tr('newTravelRequest')}</Text>

          <View style={styles.group}>
            <Text style={[styles.groupTitle, styles.groupTitleInset]}>{tr('yourTrip')}</Text>
            <View style={styles.tripRow}>
              {rowIcon('map-marker-alt')}
              <View style={styles.flexItem}>
                <Text style={styles.smallLabel}>{tr('destination')}</Text>
                <View style={styles.pair}>
                  <Dropdown
                    {...dropdownProps}
                    ref={countryDropdownRef}
                    data={allCountries.filter(c => c.can_visit).map(c => ({ label: c.country_name, value: c.id }))}
                    value={formData.requestCountry}
                    onChange={item => setFormData({ ...formData, requestCountry: item.value, requestArea: null })}
                    placeholder={tr('selectCountry')}
                    style={[styles.dropdown, styles.flexItem]}
                    search
                    searchPlaceholder={tr('searchCountry')}
                    renderInputSearch={renderDropdownSearch(tr('searchCountry'))}
                  />
                  <Dropdown
                    {...dropdownProps}
                    ref={areaDropdownRef}
                    data={areas.map(a => ({ label: a.area_name, value: a.id }))}
                    value={formData.requestArea}
                    onChange={item => setFormData({ ...formData, requestArea: item.value })}
                    placeholder={tr('selectArea')}
                    style={[styles.dropdown, styles.flexItem]}
                    search
                    searchPlaceholder={tr('searchArea')}
                    renderInputSearch={renderDropdownSearch(tr('searchArea'))}
                    disable={!formData.requestCountry}
                  />
                </View>
              </View>
            </View>

            <View style={[styles.tripRow, styles.tripRowBorder]}>
              {rowIcon('calendar-alt')}
              <View style={styles.flexItem}>
                <View style={styles.pair}>
                  {dateField('startDate', tr('startDate'), showStartDatePicker, setShowStartDatePicker,
                    onStartDateChange, new Date())}
                  {dateField('endDate', tr('endDate'), showEndDatePicker, setShowEndDatePicker,
                    onEndDateChange, new Date(formData.startDate.getTime() + 86400000))}
                </View>
                <Text style={styles.nightsBadge}>{`${nights} ${tr('nights')}`}</Text>
              </View>
            </View>

            <View style={[styles.tripRow, styles.tripRowBorder]}>
              {rowIcon('user-friends')}
              <View style={styles.flexItem}>
                <Text style={styles.smallLabel}>{tr('guestsAndStay')}</Text>
                <View style={styles.guestsPanel}>
                  {counter('numOfAdults', tr('numberOfAdults'))}
              
                  <View style={styles.counterRow}>
                    <Text style={styles.label}>{tr('children')}</Text>
                    <View style={styles.counter}>
                      <Text style={styles.counterValue}>{formData.requestChildren.length}</Text>
                      <TouchableOpacity style={styles.counterButton} onPress={() => setShowAgePicker(prev => !prev)}>
                        <Text style={styles.counterSign}>+</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                  {showAgePicker && (
                    <Dropdown
                      {...dropdownProps}
                      data={allChildrenAges}
                      onChange={item => {
                        addChild(item.value);
                        setShowAgePicker(false);
                      }}
                      placeholder={tr('selectAge')}
                      style={styles.dropdown}
                    />
                  )}
                <View style={styles.tags}>
                  {formData.requestChildren.map((age, index) => (
                    <TouchableOpacity key={`${age}-${index}`} style={styles.tag} onPress={() => removeChild(age)}>
                      <Text style={styles.tagText}>{`${t('TravelRequestForm', 'yearsLabel', { age })}  ×`}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
                </View>
              </View>
            </View>
          </View>

          <View style={[styles.group, styles.groupPadded]}>
            <Text style={styles.groupTitle}>{tr('stayAndBudget')}</Text>
            <Text style={styles.label}>{tr('hotelRating')}</Text>
            <Dropdown
              {...dropdownProps}
              data={[7, 6, 5, 4, 3, 2, 1, 0].map(value => ({ label: t('TravelRequestForm', 'starsLabel', { value }), value }))}
              value={formData.hotelRating}
              onChange={item => setFormData({ ...formData, hotelRating: item.value })}
              style={styles.dropdown}
            />
             {counter('numOfRooms', tr('numberOfRooms'))}
            <Text style={styles.label}>{tr('meals')}</Text>
            <View style={styles.chips}>
              {['breakfast', 'lunch', 'dinner'].map(meal =>
                chip(meal, tr(meal), formData.meals.includes(meal), () => toggleMeal(meal), true,
                  { breakfast: 'coffee', lunch: 'hamburger', dinner: 'utensils' }[meal]))}
            </View>

            {budgetField('maxBudget', tr('tripBudget'))}

          </View>

          <View style={[styles.group, styles.groupPadded]}>
            <Text style={styles.groupTitle}>{tr('aboutYou')}</Text>
            <Text style={styles.label}>{tr('travelersNationality')}</Text>
            <Dropdown
              {...dropdownProps}
              ref={nationalityDropdownRef}
              data={allCountries.filter(c => c.citizens_can_travel).map(c => ({ label: c.country_name, value: c.id }))}
              value={formData.travelersNationality}
              onChange={item => setFormData({ ...formData, travelersNationality: item.value })}
              placeholder={tr('selectNationality')}
              style={styles.dropdown}
              search
              searchPlaceholder={tr('searchNationality')}
              renderInputSearch={renderDropdownSearch(tr('searchNationality'))}
            />

            <Text style={styles.label}>{tr('countriesWhereYouCanPayAgents')}</Text>
            <Dropdown
              {...dropdownProps}
              ref={preferredAgentsDropdownRef}
              data={allCountries.map(c => ({ label: c.country_name, value: c.id }))}
              onChange={item => addPreferredAgentCountry(item.value)}
              placeholder={tr('selectCountry')}
              style={[styles.dropdown, formData.preferredAgentsCountries.length >= 2 && styles.disabledDropdown]}
              search
              searchPlaceholder={tr('searchCountry')}
              renderInputSearch={renderDropdownSearch(tr('searchCountry'))}
              disable={formData.preferredAgentsCountries.length >= 2}
            />
            <View style={styles.tags}>
              {formData.preferredAgentsCountries.map(id => (
                <TouchableOpacity key={id} style={styles.tag} onPress={() => removePreferredAgentCountry(id)}>
                  <Text style={styles.tagText}>{`${allCountries.find(c => c.id === id)?.country_name || ''}  ×`}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.label}>{tr('additionalNotes')}</Text>
            <TextInput
              multiline
              scrollEnabled={false}
              value={formData.notes}
              onChangeText={(text) => setFormData({ ...formData, notes: text })}
              placeholder={tr('notesExamples')}
              placeholderTextColor={theme.colors.textLight}
              style={[styles.textInput, styles.notesInput, { height: notesHeight }]}
            />

          </View>

          <View style={styles.privacyNote}>
            <Text style={styles.privacyNoteText}>{tr('privacyReassurance')}</Text>
          </View>

          <Button
            title={isEditing ? tr('updateRequest') : tr('submitRequest')}
            onPress={handleSubmit}
            loading={loading}
            disabled={loading}
            containerStyle={Platform.OS === 'web' ? { className: 'cta-button' } : {}}
            buttonStyle={styles.submitButton}
            titleStyle={styles.submitButtonText}
          />

          <View style={styles.benefits}>
            {['hiddenIdentity', 'cheaperPrices', 'trustedAgencies'].map(key => (
              <Text key={key} style={styles.benefitText}>{`✓ ${t('SigninScreen', key)}`}</Text>
            ))}
          </View>
        </View>

        <View style={styles.socialRow}>
          {SOCIAL_LINKS.map(s => (
            <TouchableOpacity key={s.name} onPress={() => openSocialLink(s.url)}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }} accessibilityLabel={s.label}>
              <Icon type="font-awesome-5" name={s.name} brand size={responsive(18)} color={theme.colors.textLight} />
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>

      <ClientAuthModal
        visible={showAuthModal}
        onClose={() => setShowAuthModal(false)}
        navigation={navigation}
        onAuthSuccess={() => {
          setShowAuthModal(false);
          setIsAuthenticated(true);
          // The pending draft is prompted once by the mounted form after the
          // navigator switches to the signed-in app; prompting here too would
          // stack a duplicate alert from the screen being unmounted.
        }}
      />
    </KeyboardAvoidingView>
  );
}

const webOnly = extra => (Platform.OS === 'web' ? extra : {});

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  flexItem: { flex: 1, minWidth: 0 },
  pair: { flexDirection: 'row', gap: theme.spacing.sm },
  topBar: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: theme.spacing.lg, paddingVertical: theme.spacing.md,
    backgroundColor: theme.colors.backgroundWhite, zIndex: 2,
  },
  logo: { width: responsive(130, 150, 160, 180, 180), height: responsive(40, 46, 48, 54, 54) },
  logoBox: {
    backgroundColor: theme.colors.backgroundWhite, borderRadius: theme.borderRadius.lg,
    paddingHorizontal: theme.spacing.lg, paddingVertical: theme.spacing.sm, marginBottom: theme.spacing.md,
  },
  signInButton: {
    paddingVertical: theme.spacing.sm, paddingHorizontal: theme.spacing.lg,
    borderRadius: theme.borderRadius.lg, borderWidth: 1, borderColor: theme.colors.primaryDark,
  },
  signInButtonText: { fontSize: responsive(13, 14, 14, 14, 14), fontWeight: '700', color: theme.colors.primaryDark },
  hero: {
    backgroundColor: theme.colors.primary, alignItems: 'center',
    paddingTop: theme.spacing.lg, paddingBottom: 56, paddingHorizontal: theme.spacing.xl,
  },
  heroTitle: {
    fontSize: responsive(20, 22, 24, 28, 30), fontWeight: '800', textAlign: 'center',
    color: theme.colors.textWhite, marginBottom: theme.spacing.sm,
  },
  brandName: {
  fontSize: responsive(20, 22, 24, 26, 28), fontWeight: '700', color: theme.colors.textWhite,
  textAlign: 'center', marginBottom: theme.spacing.sm,
},
  heroSubtitle: { fontSize: responsive(14, 15, 16, 17, 18), fontWeight: '600', color: theme.colors.textWhite, textAlign: 'center' },
  formCard: {
    width: '94%', maxWidth: 560, alignSelf: 'center', marginTop: theme.spacing.md,
    padding: theme.spacing.lg, borderRadius: 24, backgroundColor: theme.colors.backgroundWhite,
    ...theme.shadows.lg,
  },
  formCardOverlap: { marginTop: -36 },
  formTitle: { fontSize: responsive(18, 20, 20, 22, 22), fontWeight: '800', color: theme.colors.text, marginBottom: theme.spacing.md },
  group: { borderWidth: 1, borderColor: theme.colors.primary, borderRadius: theme.borderRadius.xl, marginBottom: theme.spacing.lg },
  groupTitleInset: { paddingHorizontal: theme.spacing.md, paddingBottom: 0 },
  groupPadded: { paddingHorizontal: theme.spacing.md },
  groupTitle: {
    fontSize: responsive(15, 16, 16, 17, 17), fontWeight: '800', color: theme.colors.primaryDark,
    paddingTop: theme.spacing.md, paddingBottom: theme.spacing.md,
  },
  tripRow: { flexDirection: 'row', alignItems: 'flex-start', padding: theme.spacing.md, paddingTop: 36  },
  tripRowBorder: { borderTopWidth: 1, borderTopColor: theme.colors.borderLight },
  rowIcon: { position: 'absolute', top: theme.spacing.md, left: theme.spacing.md  },
  smallLabel: { fontSize: responsive(11, 12, 12, 13, 13), fontWeight: '700', color: theme.colors.textSecondary, marginBottom: theme.spacing.xs },
  label: { fontSize: responsive(13, 14, 14, 14, 14), fontWeight: '700', color: theme.colors.text, marginBottom: theme.spacing.sm },
  valueText: { fontSize: responsive(13, 14, 14, 15, 15), color: theme.colors.text },
  dropdown: {
    height: responsive(44, 48, 48, 48, 48), borderWidth: 1, borderColor: theme.colors.border,
    borderRadius: theme.borderRadius.lg, paddingHorizontal: theme.spacing.md,
    marginBottom: theme.spacing.md, backgroundColor: theme.colors.backgroundWhite,
  },
  disabledDropdown: { backgroundColor: theme.colors.disabled, opacity: 0.7 },
  placeholderStyle: { fontSize: responsive(13, 14, 14, 15, 15), color: theme.colors.textSecondary },
  selectedTextStyle: { fontSize: responsive(13, 14, 14, 15, 15), color: theme.colors.text },
  dateTouchable: { paddingVertical: theme.spacing.sm },
  webDateInput: {
    width: '100%', height: 40, boxSizing: 'border-box', borderStyle: 'solid', borderWidth: 1,
    borderColor: theme.colors.border, borderRadius: theme.borderRadius.md, paddingLeft: 6, paddingRight: 6,
    fontSize: responsive(13), color: theme.colors.text, backgroundColor: theme.colors.backgroundWhite,
  },
  nightsBadge: {
    alignSelf: 'flex-start', marginTop: theme.spacing.sm, paddingVertical: theme.spacing.xs,
    paddingHorizontal: theme.spacing.md, borderRadius: theme.borderRadius.round,
    backgroundColor: theme.colors.accentLight, color: theme.colors.primaryDark, fontSize: 12, fontWeight: '700',
  },
  guestsPanel: { marginTop: theme.spacing.md },
  counterRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: theme.spacing.sm },
  counter: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md },
  counterButton: {
    width: 36, height: 36, borderRadius: theme.borderRadius.round, borderWidth: 1,
    borderColor: theme.colors.primary, alignItems: 'center', justifyContent: 'center',
  },
  counterSign: { fontSize: 20, color: theme.colors.primaryDark },
  counterValue: { minWidth: 28, textAlign: 'center', fontSize: 16, fontWeight: '700', color: theme.colors.text },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm, marginBottom: theme.spacing.lg },
  chip: {
    paddingVertical: theme.spacing.sm, paddingHorizontal: theme.spacing.md, borderRadius: theme.borderRadius.lg,
    borderWidth: 1, borderColor: theme.colors.border,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
  },
  chipIcon: { marginRight: theme.spacing.xs },
  chipWide: { flexGrow: 1, flexBasis: '28%' },
  chipSelected: { borderColor: theme.colors.primaryDark, borderWidth: 2, backgroundColor: theme.colors.primaryLight },
  chipText: { fontSize: responsive(12, 13, 13, 14, 14), fontWeight: '600', color: theme.colors.text },
  chipTextSelected: { color: theme.colors.primaryDark },
  textInput: {
    minHeight: responsive(44, 48, 48, 48, 48), width: '100%', borderWidth: 1, borderColor: theme.colors.border,
    borderRadius: theme.borderRadius.lg, paddingHorizontal: theme.spacing.md, marginBottom: theme.spacing.lg,
    fontSize: responsive(13, 14, 14, 15, 15), color: theme.colors.text, ...webOnly({ outlineWidth: 0 }),
  },
  notesInput: {
    lineHeight: 22, paddingTop: theme.spacing.sm, textAlignVertical: 'top',
    ...webOnly({ overflow: 'hidden', resize: 'none' }),
  },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm, marginBottom: theme.spacing.md },
  tag: {
    paddingVertical: theme.spacing.xs, paddingHorizontal: theme.spacing.md,
    borderRadius: theme.borderRadius.lg, backgroundColor: theme.colors.accentLight,
  },
  tagText: { fontSize: 13, fontWeight: '600', color: theme.colors.primaryDark },
  privacyNote: {
    padding: theme.spacing.md, marginBottom: theme.spacing.md, borderRadius: theme.borderRadius.lg,
    backgroundColor: theme.colors.primaryLight,
  },
  privacyNoteText: { fontSize: responsive(12, 13, 13, 13, 13), color: theme.colors.text, textAlign: 'center' },
  submitButton: { height: responsive(48, 52, 52, 52, 52), borderRadius: theme.borderRadius.lg, backgroundColor: theme.colors.accent },
  submitButtonText: { fontSize: responsive(16), fontWeight: 'bold' },
  benefits: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: theme.spacing.md, marginTop: theme.spacing.md },
  benefitText: { fontSize: 12, fontWeight: '600', color: theme.colors.textSecondary },
  socialRow: { flexDirection: 'row', justifyContent: 'center', gap: theme.spacing.xxl, paddingVertical: theme.spacing.xxl },
});
