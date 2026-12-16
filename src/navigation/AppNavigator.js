import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { AppState, View, Text, ActivityIndicator, Platform} from 'react-native';
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createDrawerNavigator } from '@react-navigation/drawer';
import { Icon, Button } from 'react-native-elements';
import { CommonActions } from '@react-navigation/native';
import { useAuth } from '../contexts/AuthContext';
import {  useTranslation } from '../config/localization';
import storage from '../utils/storage';
import { StackActions } from '@react-navigation/native';
// Import screens
import SignupScreen from '../screens/SignupScreen';
import SigninScreen from '../screens/SigninScreen';
import ForgotPasswordScreen from '../screens/ForgotPasswordScreen';
import ResetPasswordScreen from '../screens/ResetPasswordScreen';
import ContactUsScreen from '../screens/ContactUsScreen';
import ClientTravelRequestList from '../screens/ClientTravelRequestListScreen';
import ClientTravelRequestDetailsScreen from '../screens/ClientTravelRequestDetailsScreen';
import TravelRequestForm from '../screens/TravelRequestForm';

import AdminCreateCompanyFormScreen from '../screens/AdminCreateCompanyFormScreen';
import CompanyCreateAgentFormScreen from '../screens/CompanyCreateAgentFormScreen';
import AgentSearchTravelRequestsScreen from '../screens/AgentSearchTravelRequestsScreen';
import AgentTravelRequestDetailsScreen from '../screens/AgentTravelRequestDetailsScreen';
import ClientOfferDetailsScreen from '../screens/ClientOfferDetailsScreen';
import CompanyAgentsListScreen from '../screens/CompanyAgentsListScreen';
import CompanyAgentProfileScreen from '../screens/CompanyAgentProfileScreen';
import CompanyCompanyProfileScreen from '../screens/CompanyCompanyProfileScreen';
import AgentAgentProfileScreen from '../screens/AgentAgentProfileScreen';
import AgentAgentOffersScreen from '../screens/AgentAgentOffersScreen';
import AdminCompanyProfileScreen from '../screens/AdminCompanyProfileScreen';
import AdminCompaniesListScreen from '../screens/AdminCompaniesListScreen';
import AgentUpdatedRequestsScreen from '../screens/AgentUpdatedRequestsScreen';
import ClientClientProfileScreen from '../screens/ClientClientProfileScreen';
import AdminAdminProfileScreen from '../screens/AdminAdminProfileScreen';
import ClientUpdatedRequestsScreen from '../screens/ClientUpdatedRequestsScreen';
import LanguageSettingsScreen from '../screens/LanguageSettingsScreen';
import TravelRequestRedirectScreen from '../screens/TravelRequestRedirectScreen';
import OfferRedirectScreen from '../screens/OfferRedirectScreen';
import { signOut } from '../utils/auth';
import { 
  setupClientChannels, 
  setupAgentChannels, 
  setupCompanyChannels, 
  setupAdminChannels 
} from '../utils/channelUtils';
import supabase from '../config/supabase';
import { Linking } from 'react-native';
import { theme, responsive } from '../styles/theme';
import UpdatedRequestsBadge from '../components/UpdatedRequestsBadge';
import ClientNewOffersBadge from '../components/ClientNewOffersBadge';


// Create navigators - Move outside component to prevent recreation
const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();
const Drawer = createDrawerNavigator();

// Single React Navigation theme so headers, tabs and drawer share the app palette.
const navigationTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: theme.colors.primary,
    background: theme.colors.background,
    card: theme.colors.headerBackground,
    text: theme.colors.text,
    border: theme.colors.borderLight,
    notification: theme.colors.notification,
  },
};

// Optimize screen components with React.memo and proper comparison
const MemoizedTravelRequestForm = React.memo(TravelRequestForm);
const MemoizedClientTravelRequestList = React.memo(ClientTravelRequestList);
const MemoizedAgentSearchTravelRequests = React.memo(AgentSearchTravelRequestsScreen);
const MemoizedAgentAgentOffers = React.memo(AgentAgentOffersScreen);
const MemoizedCompanyCreateAgentForm = React.memo(CompanyCreateAgentFormScreen);
const MemoizedCompanyAgentsList = React.memo(CompanyAgentsListScreen);
const MemoizedAdminCreateCompanyForm = React.memo(AdminCreateCompanyFormScreen);
const MemoizedAdminCompaniesList = React.memo(AdminCompaniesListScreen);

// Memoized components for better performance
const MemoizedSignOutScreen = React.memo(function SignOutScreen({ navigation }) {
  useEffect(() => {
    const handleSignOut = async () => {
      try {
        await signOut(navigation, 'Signin');
      } catch (error) {
        console.error('Error signing out:', error.message);
        navigation.navigate('Signin');
      }
    };
    
    handleSignOut();
  }, [navigation]);
  
  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
      <Text>Signing out...</Text>
    </View>
  );
});

const MemoizedPlaceholderScreen = React.memo(function PlaceholderScreen({ title }) {
  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
      <Text>{title || 'Coming Soon'}</Text>
    </View>
  );
});

// Improved tab screen options with memoization
const createTabScreenOptions = () => (route) => ({
  tabBarIcon: ({ focused, color, size }) => {
    const iconMap = {
      'NewRequest': focused ? 'add-circle' : 'add-circle-outline',
      'Requests': focused ? 'list' : 'list-outline',
      'SearchRequests': focused ? 'search' : 'search-outline',
      'MyOffers': focused ? 'pricetag' : 'pricetag-outline',
      'Create Agent': focused ? 'people' : 'people-outline',
      'Agents': focused ? 'list' : 'list-outline',
      'Create Company': focused ? 'people' : 'people-outline',
      'Analytics': focused ? 'analytics' : 'analytics-outline',
      'My Companies': focused ? 'analytics' : 'analytics-outline',
    };
    
    const iconName = iconMap[route.name] || 'help-outline';
    return <Icon name={iconName} type="ionicon" size={size} color={color} />;
  },
  headerShown: false,
  tabBarActiveTintColor: theme.colors.tabBarActive,
  tabBarInactiveTintColor: theme.colors.tabBarInactive,
  tabBarStyle: {
    backgroundColor: theme.colors.tabBarBackground,
    borderTopColor: theme.colors.borderLight,
    paddingTop: responsive(4, 6, 6, 6, 6),
  },
  tabBarLabelStyle: {
    fontSize: theme.typography.fontSize.xs,
    fontWeight: theme.typography.fontWeight.semibold,
  },
  tabBarHideOnKeyboard: true,
});

// Improved tab listeners with proper stack reset
const createTabListeners = () => (navigation) => ({
  tabPress: (e) => {
    const targetRouteName = e.target.split('-')[0];
    
    // Properly reset the tab's stack to prevent memory buildup
    navigation.reset({
      index: 0,
      routes: [{ name: targetRouteName }],
    });
  },
});

// Memoized drawer screen options
const createDrawerScreenOptions = () => (navigation) => ({
  headerShown: true,
  headerShadowVisible: false,
  headerStyle: {
    backgroundColor: theme.colors.headerBackground,
  },
  headerTintColor: theme.colors.headerText,
  headerTitleStyle: {
    color: theme.colors.headerText,
    fontSize: theme.typography.fontSize.lg,
    fontWeight: theme.typography.fontWeight.semibold,
  },
  headerLeft: () => (
    <Button
      icon={{
        name: "menu",
        type: "ionicon",
        size: 24,
        color: theme.colors.headerText
      }}
      type="clear"
      onPress={() => navigation.toggleDrawer()}
      containerStyle={{ marginLeft: 10 }}
    />
  ),
  drawerStyle: {
    backgroundColor: theme.colors.drawerBackground,
    width: '70%',
  },
  drawerActiveTintColor: theme.colors.drawerActiveText,
  drawerInactiveTintColor: theme.colors.textSecondary,
  drawerActiveBackgroundColor: theme.colors.drawerActiveBackground,
  drawerLabelStyle: {
    fontSize: theme.typography.fontSize.sm,
    fontWeight: theme.typography.fontWeight.medium,
  },
  drawerItemStyle: {
    borderRadius: theme.borderRadius.md,
  },
  drawerType: 'front',
  overlayColor: theme.colors.overlay,
  swipeEnabled: true,
});

// CLIENT NAVIGATION
// =================

const ClientStack = React.memo(function ClientStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="ClientTabs" component={ClientTabs} />
      <Stack.Screen name="ClientTravelRequestDetails" component={ClientTravelRequestDetailsScreen} />
      <Stack.Screen name="ClientOfferDetails" component={ClientOfferDetailsScreen} />
     <Stack.Screen name="ClientUpdatedRequests" component={ClientUpdatedRequestsScreen} />
    </Stack.Navigator>
  );
});

const ClientTabs = React.memo(function ClientTabs() {
  const { t,language } = useTranslation();
  const screenOptions = useMemo(() => createTabScreenOptions(), []);
  const screenListeners = useMemo(() => createTabListeners(), []);
  
  return (
    <Tab.Navigator
      screenOptions={({ route }) => screenOptions(route)}
      screenListeners={({ navigation }) => screenListeners(navigation)}
    >
      <Tab.Screen 
        name="NewRequest" 
        component={MemoizedTravelRequestForm}
        options={{ title: t("ClientTabs","NewRequest") }}
      />
      <Tab.Screen 
        name="Requests" 
        component={MemoizedClientTravelRequestList}
        options={{ title: t("ClientTabs","Requests") }}
      />
    </Tab.Navigator>
  );
});

const ClientDrawer = React.memo(function ClientDrawer() {
  const screenOptions = useMemo(() => createDrawerScreenOptions(), []);
  const { t,language } = useTranslation();
  return (
    <Drawer.Navigator
      initialRouteName="Home"
      screenOptions={({ navigation }) => screenOptions(navigation)}
     
    >
      <Drawer.Screen 
        name="Home" 
        component={ClientStack} 
        options={{
          title: t("ClientDrawer","Home"),
          drawerIcon: ({ color }) => (
            <Icon name="home-outline" type="ionicon" size={22} color={color} />
          ),
        }}
       listeners={({ navigation }) => ({
    drawerItemPress: (e) => {
      // Prevent default drawer navigation
      e.preventDefault();
//           navigation.navigate('Home', { 
//    screen: 'ClientTabs'
//  });
      // Reset the entire stack to the initial state
     setTimeout(() => {
    navigation.dispatch(
      CommonActions.reset({
        index: 0,
        routes: [
          {
            name: 'Home',
            state: {
              index: 0, // Reset ClientStack to first screen (ClientTabs)
              routes: [
                { name: 'ClientTabs' } // Let React Navigation handle tab state
              ]
            }
          }
        ]
      })
    );
  }, 100);
      
      // Close the drawer
      navigation.closeDrawer();
    },
  })}
      />
         <Drawer.Screen 
  name="ClientUpdatedRequestsDrawer" // Different name to avoid conflicts
  component={ClientUpdatedRequestsScreen}
  options={{
    title: t("ClientDrawer","UpdatedRequests"),
    drawerIcon: ({ color }) => (
     // <Icon name="refresh-outline" type="ionicon" size={22} color={color} />
      <View style={{ position: 'relative' }}>
              <Icon name="refresh-outline" type="ionicon" size={22} color={color} />
              <ClientNewOffersBadge />
            </View>
    ),
  }}
  listeners={({ navigation }) => ({
    drawerItemPress: (e) => {
      // Prevent default drawer navigation
      e.preventDefault();
      
      // Navigate to the stack version instead
      navigation.navigate('Home', {
        screen: 'ClientUpdatedRequests'
      });
    },
  })}
/>
      <Drawer.Screen 
        name="Profile" 
        component={ClientClientProfileScreen}
        options={{
          title: t("ClientDrawer","Profile"),
          drawerIcon: ({ color }) => (
            <Icon name="person-outline" type="ionicon" size={22} color={color} />
          ),
        }}
      />
        <Drawer.Screen 
        name="Language" 
        component={LanguageSettingsScreen}
        options={{
          title:t("ClientDrawer","Language") ,
          drawerIcon: ({ color }) => (
            <Icon name="language-outline" type="ionicon" size={22} color={color} />
          ),
        }}
      />
      <Drawer.Screen 
  name="ContactUs" 
  component={ContactUsScreen}
  options={{
    title: t("ClientDrawer", "ContactUs"),
    drawerIcon: ({ color }) => (
      <Icon name="mail-outline" type="ionicon" size={22} color={color} />
    ),
  }}
/>
      <Drawer.Screen 
        name="SignOut" 
        component={MemoizedSignOutScreen}
        options={{
          title: t("ClientDrawer","SignOut"),
          drawerIcon: ({ color }) => (
            <Icon name="exit-outline" type="ionicon" size={22} color={theme.colors.error} />
          ),
          drawerLabelStyle: {
            color: theme.colors.error
          }
        }}
      />
    </Drawer.Navigator>
  );
});

// AGENT NAVIGATION (Similar pattern)
const AgentStack = React.memo(function AgentStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="AgentTabs" component={AgentTabs} />
      <Stack.Screen name="AgentUpdatedRequests" component={AgentUpdatedRequestsScreen} />
      <Stack.Screen name="AgentTravelRequestDetails" component={AgentTravelRequestDetailsScreen} />
    </Stack.Navigator>
  );
});

const AgentTabs = React.memo(function AgentTabs() {
  const { t,language } = useTranslation();
  const screenOptions = useMemo(() => createTabScreenOptions(), []);
  const screenListeners = useMemo(() => createTabListeners(), []);
  
  return (
    <Tab.Navigator
      screenOptions={({ route }) => screenOptions(route)}
      screenListeners={({ navigation }) => screenListeners(navigation)}
    >
      <Tab.Screen 
        name="SearchRequests" 
        component={MemoizedAgentSearchTravelRequests}
        options={{ title: t("AgentTabs","SearchRequests") }}
      />
      <Tab.Screen 
        name="MyOffers" 
        component={MemoizedAgentAgentOffers}
        options={{ title: t("AgentTabs","MyOffers") }}
      />
    </Tab.Navigator>
  );
});

const AgentDrawer = React.memo(function AgentDrawer() {
  const screenOptions = useMemo(() => createDrawerScreenOptions(), []);
  const { t,language } = useTranslation();
  return (
    <Drawer.Navigator
      initialRouteName="Home"
      screenOptions={({ navigation }) => screenOptions(navigation)}
   
    >
      <Drawer.Screen 
        name="Home" 
        component={AgentStack} 
        options={{
          title: t("AgentDrawer","Home"),
          drawerIcon: ({ color }) => (
            <Icon name="home-outline" type="ionicon" size={22} color={color} />
          ),
        }}
        listeners={({ navigation }) => ({
    drawerItemPress: (e) => {
      // Prevent default drawer navigation
      e.preventDefault();
 //     navigation.navigate('Home', { 
//    screen: 'AgentTabs'
 // });
  
  // Step 2: Reset ClientStack to only contain ClientTabs
  setTimeout(() => {
    navigation.dispatch(
      CommonActions.reset({
        index: 0,
        routes: [
          {
            name: 'Home',
            state: {
              index: 0, // Reset ClientStack to first screen (ClientTabs)
              routes: [
                { name: 'AgentTabs' } // Let React Navigation handle tab state
              ]
            }
          }
        ]
      })
    );
  }, 100);
      
      
      // Close the drawer
      navigation.closeDrawer();
    },
  })}
      />
      
    <Drawer.Screen 
  name="AgentUpdatedRequestsDrawer" // Different name to avoid conflicts
  component={AgentUpdatedRequestsScreen}
  options={{
    title: t("AgentDrawer","UpdatedRequests"),
    drawerIcon: ({ color }) => (
     // <Icon name="refresh-outline" type="ionicon" size={22} color={color} />
      <View style={{ position: 'relative' }}>
              <Icon name="refresh-outline" type="ionicon" size={22} color={color} />
              <UpdatedRequestsBadge />
            </View>
    ),
  }}
  listeners={({ navigation }) => ({
    drawerItemPress: (e) => {
      // Prevent default drawer navigation
      e.preventDefault();
      
      // Navigate to the stack version instead
      navigation.navigate('Home', {
        screen: 'AgentUpdatedRequests'
      });
    },
  })}
/>
      
      <Drawer.Screen 
        name="Profile" 
        component={AgentAgentProfileScreen}
        options={{
          title:t("AgentDrawer","Profile") ,
          drawerIcon: ({ color }) => (
            <Icon name="person-outline" type="ionicon" size={22} color={color} />
          ),
        }}
      />
       <Drawer.Screen 
        name="Language" 
        component={LanguageSettingsScreen}
        options={{
          title: t("AgentDrawer","Language"),
          drawerIcon: ({ color }) => (
            <Icon name="language-outline" type="ionicon" size={22} color={color} />
          ),
        }}
      />
      <Drawer.Screen 
  name="ContactUs" 
  component={ContactUsScreen}
  options={{
    title: t("AgentDrawer", "ContactUs"),
    drawerIcon: ({ color }) => (
      <Icon name="mail-outline" type="ionicon" size={22} color={color} />
    ),
  }}
/>
 

      <Drawer.Screen 
        name="SignOut" 
        component={MemoizedSignOutScreen}
        options={{
          title: t("AgentDrawer","SignOut"),
          drawerIcon: ({ color }) => (
            <Icon name="exit-outline" type="ionicon" size={22} color={theme.colors.error} />
          ),
          drawerLabelStyle: {
            color: theme.colors.error
          }
        }}
      />
    </Drawer.Navigator>
  );
});

// COMPANY NAVIGATION
const CompanyStack = React.memo(function AgentStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="CompanyTabs" component={CompanyTabs} />
      <Stack.Screen name="CompanyAgentProfile" component={CompanyAgentProfileScreen} />
    
    </Stack.Navigator>
  );
});
const CompanyTabs = React.memo(function CompanyTabs() {
  const { t,language } = useTranslation();
  const screenOptions = useMemo(() => createTabScreenOptions(), []);
  
  return (
    <Tab.Navigator screenOptions={({ route }) => screenOptions(route)}>
      <Tab.Screen 
        name="Create Agent"
        component={MemoizedCompanyCreateAgentForm}
        options={{ title:t("CompanyTabs","CreateAgent") , headerShown: false }}
      />
      <Tab.Screen 
        name="Agents" 
        component={MemoizedCompanyAgentsList}
        options={{ title: t("CompanyTabs","Agents"), headerShown: false }}
      />
    
    </Tab.Navigator>
  );
});

const CompanyDrawer = React.memo(function CompanyDrawer() {
  const screenOptions = useMemo(() => createDrawerScreenOptions(), []);
  const { t,language } = useTranslation();
  return (
    <Drawer.Navigator
      initialRouteName="Home"
      screenOptions={({ navigation }) => screenOptions(navigation)}
     
    >
      <Drawer.Screen 
        name="Home" 
        component={CompanyStack} 
        options={{
          title:t("CompanyDrawer","Home") ,
          drawerIcon: ({ color }) => (
            <Icon name="home-outline" type="ionicon" size={22} color={color} />
          ),
        }}
           listeners={({ navigation }) => ({
    drawerItemPress: (e) => {
      // Prevent default drawer navigation
      e.preventDefault();
 //     navigation.navigate('Home', { 
//    screen: 'AgentTabs'
 // });
  
  // Step 2: Reset ClientStack to only contain ClientTabs
  setTimeout(() => {
    navigation.dispatch(
      CommonActions.reset({
        index: 0,
        routes: [
          {
            name: 'Home',
            state: {
              index: 0, // Reset ClientStack to first screen (ClientTabs)
              routes: [
                { name: 'CompanyTabs' } // Let React Navigation handle tab state
              ]
            }
          }
        ]
      })
    );
  }, 100);
      
      
      // Close the drawer
      navigation.closeDrawer();
    },
  })}
      />
      
   
      
      <Drawer.Screen 
        name="Profile" 
        component={CompanyCompanyProfileScreen}
        options={{
          title: t("CompanyDrawer","Profile"),
          drawerIcon: ({ color }) => (
            <Icon name="person-outline" type="ionicon" size={22} color={color} />
          ),
        }}
      />
       <Drawer.Screen 
        name="Language" 
        component={LanguageSettingsScreen}
        options={{
          title:t("CompanyDrawer","Language") ,
          drawerIcon: ({ color }) => (
            <Icon name="language-outline" type="ionicon" size={22} color={color} />
          ),
        }}
      />
      <Drawer.Screen 
  name="ContactUs" 
  component={ContactUsScreen}
  options={{
    title: t("CompanyDrawer", "ContactUs"),
    drawerIcon: ({ color }) => (
      <Icon name="mail-outline" type="ionicon" size={22} color={color} />
    ),
  }}
/>
      <Drawer.Screen 
        name="SignOut" 
        component={MemoizedSignOutScreen}
        options={{
          title:t("CompanyDrawer","SignOut") ,
          drawerIcon: ({ color }) => (
            <Icon name="exit-outline" type="ionicon" size={22} color={theme.colors.error} />
          ),
          drawerLabelStyle: {
            color: theme.colors.error
          }
        }}
      />
    </Drawer.Navigator>
  );
});

// ADMIN NAVIGATION
const AdminStack = React.memo(function AgentStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="AdminTabs" component={AdminTabs} />
      <Stack.Screen name="AdminCompanyProfile" component={AdminCompanyProfileScreen} />
    
    </Stack.Navigator>
  );
});
const AdminTabs = React.memo(function AdminTabs() {
  const { t,language } = useTranslation();
  const screenOptions = useMemo(() => createTabScreenOptions(), []);
  
  return (
    <Tab.Navigator screenOptions={({ route }) => screenOptions(route)}>
      <Tab.Screen 
        name="Create Company"
        component={MemoizedAdminCreateCompanyForm} 
        options={{ title: t("AdminTabs","CreateCompany"), headerShown: false }}
      />
      <Tab.Screen 
        name="My Companies" 
        component={MemoizedAdminCompaniesList}
        options={{ title:t("AdminTabs","Companies") , headerShown: false }}
      />
    </Tab.Navigator>
  );
});

const AdminDrawer = React.memo(function AdminDrawer() {
  const screenOptions = useMemo(() => createDrawerScreenOptions(), []);
  const { t,language } = useTranslation();
  return (
    <Drawer.Navigator
      initialRouteName="Home"
      screenOptions={({ navigation }) => screenOptions(navigation)}
     
    >
      <Drawer.Screen 
        name="Home" 
        component={AdminStack} 
        options={{
          title: t("AdminDrawer","Home"),
          drawerIcon: ({ color }) => (
            <Icon name="home-outline" type="ionicon" size={22} color={color} />
          ),
        }}
               listeners={({ navigation }) => ({
    drawerItemPress: (e) => {
      // Prevent default drawer navigation
      e.preventDefault();
 //     navigation.navigate('Home', { 
//    screen: 'AgentTabs'
 // });
  
  // Step 2: Reset ClientStack to only contain ClientTabs
  setTimeout(() => {
    navigation.dispatch(
      CommonActions.reset({
        index: 0,
        routes: [
          {
            name: 'Home',
            state: {
              index: 0, // Reset ClientStack to first screen (ClientTabs)
              routes: [
                { name: 'AdminTabs' } // Let React Navigation handle tab state
              ]
            }
          }
        ]
      })
    );
  }, 100);
      
      
      // Close the drawer
      navigation.closeDrawer();
    },
  })}
      />
    
      
      <Drawer.Screen 
        name="Profile" 
        component={AdminAdminProfileScreen}
        options={{
          title:t("AdminDrawer","Profile") ,
          drawerIcon: ({ color }) => (
            <Icon name="person-outline" type="ionicon" size={22} color={color} />
          ),
        }}
      />
       <Drawer.Screen 
        name="Language" 
        component={LanguageSettingsScreen}
        options={{
          title: t("AdminDrawer","Language"),
          drawerIcon: ({ color }) => (
            <Icon name="language-outline" type="ionicon" size={22} color={color} />
          ),
        }}
      />
      <Drawer.Screen 
  name="ContactUs" 
  component={ContactUsScreen}
  options={{
    title: t("AdminDrawer", "ContactUs"),
    drawerIcon: ({ color }) => (
      <Icon name="mail-outline" type="ionicon" size={22} color={color} />
    ),
  }}
/>
      <Drawer.Screen 
        name="SignOut" 
        component={MemoizedSignOutScreen}
        options={{
          title: t("AdminDrawer","SignOut"),
          drawerIcon: ({ color }) => (
            <Icon name="exit-outline" type="ionicon" size={22} color={theme.colors.error} />
          ),
          drawerLabelStyle: {
            color: theme.colors.error
          }
        }}
      />
    </Drawer.Navigator>
  );
});

export default function AppNavigator({navigationRef}) {
  
  const [session, setSession] = useState(null);
  const [userType, setUserType] = useState(null);
  const [appState, setAppState] = useState(AppState.currentState);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const channelsRef = useRef([]);
  const appStateRef = useRef(appState);
    const { isResettingPassword } = useAuth();
  // Memoized sign out handler
  const handleSignOut = useCallback(async () => {
    try {
      await signOut(null, 'Signin');
    } catch (error) {
      console.error('Error signing out:', error);
      // Handle error appropriately
    }
  }, []);
  const linking = {
  prefixes: ['alghorfa://','exp://192.168.1.109:8081/--/', 'exp://','http://localhost:8081',
'http://localhost:8081/','https://tiny-crepe-b758ab.netlify.app','https://alghorfa.net','https://alghorfa.net/',
'https://www.alghorfa.net', 'https://www.alghorfa.net/',
'http://alghorfa.net', 'http://alghorfa.net/','http://www.alghorfa.net', 'http://www.alghorfa.net/', 'alghorfa.net/','alghorfa.net'] ,
  config: {
    screens: {
      // Auth screens
      Signin: 'signin',
      Signup: 'signup',
      ForgotPassword: 'forgot-password',
      ResetPassword: 'reset-password',
      ContactUs: 'contact-us', 
      TravelRequestRedirect: 'travel-request/:id',
      OfferRedirect: 'offer/:offerId',
      PublicTravelRequest: 'new-travel-request', 

      // Client routes
      ClientApp: {
        screens: {
          Home: {
            screens: {
              ClientTabs: {
                screens: {
                  Requests: 'client/requests',
                  NewRequest: 'client/new-request'
                }
              },
              ClientTravelRequestDetails: 'client/request/:id?',
              ClientOfferDetails: 'client/offer/:offerId?',
              ClientUpdatedRequests: 'client/updated-requests'
            }
          },
          Profile: 'client/profile',
          //ContactUs: 'client/contact-us',
        }
      },
      
      // Agent routes
      AgentApp: {
        screens: {

          Home: {
            screens: {
              AgentTabs: {
                screens: {
                  SearchRequests: 'agent/search',
                  MyOffers: 'agent/offers'
                }
              },
              AgentTravelRequestDetails: 'agent/request/:requestId?',
              AgentUpdatedRequests: 'agent/updated-requests'
            }
          },
          Profile: 'agent/profile',
          //ContactUs: 'agent/contact-us',
        }
      },
      
      // Company routes
      CompanyApp: {
        screens: {
          Home: { 
        screens:{
       CompanyTabs:{
        screens: {
              'Create Agent': 'company/create-agent',
              'Agents': 'company/agents'
            }
         },
     CompanyAgentProfile: 'company/agent/:agentId?'
        }},
          Profile: 'company/profile',
         // ContactUs: 'company/contact-us',
         
        }
      },
      
      // Admin routes
      AdminApp: {
        screens: {
          Home: {
          screens:{
           AdminTabs:{
            screens: {
              'Create Company': 'admin/create-company',
             // 'My Companies': 'admin/companies'
            } 
           },
         AdminCompanyProfile: 'admin/company/:companyId?'
          }},
          Profile: 'admin/profile',
          //ContactUs: 'admin/contact-us',
         
        }
      }
    }
  },

};
      useEffect(() => {
  if (isAuthLoading || !userType) return;
  (async () => {
    const raw = await storage.getItem('pendingOffer');
    if (!raw) return;
    const { offerId } = JSON.parse(raw);
    const nav = navigationRef.current;
    if (!nav?.isReady()) return;

    if (userType === 'client') {
      nav.dispatch(StackActions.replace('ClientApp', {
        screen: 'Home',
        params: { screen: 'ClientOfferDetails', params: { offerId } },
      }));
    } else if (userType === 'agent') {
      nav.dispatch(StackActions.replace('AgentApp', {
        screen: 'Home',
        params: { screen: 'AgentTabs', params: { screen: 'AgentTravelRequestDetails' } },
      }));
    }
    await storage.removeItem('pendingOffer');
  })();
}, [userType, isAuthLoading]);
  // Handle app state changes (foreground, background)
  useEffect(() => {
    const subscription = AppState.addEventListener('change', nextAppState => {
      if (appState.match(/active/) && nextAppState.match(/inactive|background/)) {
        // App is going to background or becoming inactive
        console.log('App going to background - removing all channels');
        supabase.removeAllChannels();
      }
      else if (appState.match(/inactive|background/) && nextAppState === 'active') {
        // App coming back to foreground - setup channels again if user is logged in
        if (session?.user) {
          setupUserChannels(session.user.app_metadata.role, session.user.id);
        }
      }
      setAppState(nextAppState);
    });

    return () => {
      subscription.remove();
    };
  }, [appState,session]);

 const setupUserChannels = (role, userId) => {
    // Clean up any existing channels first
    if (channelsRef.current.length > 0) {
      channelsRef.current.forEach(channel => {
        supabase.removeChannel(channel);
      });
      channelsRef.current = [];
    }
  
    // Create a sign out handler that uses the existing signOut function
    const handleSignOut = async () => {
      try {
        await signOut(null, 'Signin');
      } catch (error) {
        console.error('Error signing out:', error);
        navigation.navigate('Signin');
      }
    };
      
    switch (role) {
      case 'client':
        //channels = setupClientChannels(userId, handleSignOut);
        break;
      case 'agent':
        
        break;
      case 'company':
      
        break;
      case 'admin':
        break;
      default:
        console.log('Unknown user role:', role);
    }

    

  };

  //auth state management
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      if (session?.user) {
        setUserType(session.user.app_metadata.role);
        setupUserChannels(session.user.app_metadata.role, session.user.id);
      }
    });

    supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      if (session?.user) {
        setUserType(session.user.app_metadata.role);
        setIsAuthLoading(false); 
      }
      else{
        setUserType(null);
          if (channelsRef.current.length > 0) {
            supabase.removeAllChannels();
            channelsRef.current = [];
        }
         setIsAuthLoading(false); 
      }
    });
    return () => {
      if (channelsRef.current.length > 0) {
        supabase.removeAllChannels();
            channelsRef.current = [];
      }
    } ;
  }, []);
  // Memoized navigation components
  const authScreens = useMemo(() => (
    <>
     <Stack.Screen 
      name="PublicTravelRequest" 
      component={TravelRequestForm}
      options={{ headerShown: false }}
    />
      <Stack.Screen 
        name="Signin" 
        component={SigninScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen 
        name="Signup" 
        component={SignupScreen}
        options={{ headerShown: false }}
      />
    <Stack.Screen 
        name="ForgotPassword" 
        component={ForgotPasswordScreen}
        options={{ headerShown: false }}
     />
   <Stack.Screen 
        name="ResetPassword" 
        component={ResetPasswordScreen}
        options={{ headerShown: false }}
    />
     <Stack.Screen 
        name="ContactUs" 
        component={ContactUsScreen}
        options={{ headerShown: false }}
    />
   
   
    </>
  ), []);

  const appScreens = useMemo(() => {
    if (!userType) return null;
    
    const screenConfigs = {
      client: { name: 'ClientApp', component: ClientDrawer },
      agent: { name: 'AgentApp', component: AgentDrawer },
      company: { name: 'CompanyApp', component: CompanyDrawer },
      admin: { name: 'AdminApp', component: AdminDrawer },
    };
    
    const config = screenConfigs[userType];
    if (!config) return null;
    
    return (
      <Stack.Screen 
        name={config.name} 
        component={config.component}
        options={{ headerShown: false }}
      />
    );
  }, [userType]);

  if (isAuthLoading) {
  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: theme.colors.background }}>
      <ActivityIndicator size="large" color={theme.colors.primary} />
    </View>
  );
}
 
  return (
    <NavigationContainer ref={navigationRef}
     theme={navigationTheme}
     onStateChange={() => {
        if (Platform.OS === 'web' && typeof window !== 'undefined' && window.gtag) {
          //window.gtag('config', 'G-2WEP5WYXXW', {
           // page_path: window.location.pathname,
         // });
        }
      }}
     linking={linking}>

      <Stack.Navigator screenOptions={{ contentStyle: { backgroundColor: theme.colors.background } }}>
        {!session || isResettingPassword? authScreens : appScreens}
         <Stack.Screen 
        name="TravelRequestRedirect" 
        component={TravelRequestRedirectScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
       name="OfferRedirect" 
      component={OfferRedirectScreen}
       options={{ headerShown: false }} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
