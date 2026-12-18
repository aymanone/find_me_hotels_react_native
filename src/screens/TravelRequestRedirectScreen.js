import React, { useEffect, useState } from 'react';
import { getCurrentUser, getUserRole } from '../utils/auth';
import storage from '../utils/storage';
import { ScreenContainer, LoadingState } from '../components/ui';
export default function TravelRequestRedirect({ navigation, route }) {
  const [loading, setLoading] = useState(true);
  const { id } = route.params?? {};

  useEffect(() => {
    const handleRedirect = async () => {
      try {
        setLoading(true);
        
        // Get current user
        const user = await getCurrentUser();
        
        // If not authenticated, redirect to signup
        if (!user) {
          await storage.setItem('pendingTravelRequest', JSON.stringify({ id }));
          navigation.replace('Signin');
          return;
        }

        // Get user role
        const userRole = await getUserRole();
         
        // Redirect based on user role
        switch (userRole?.toLowerCase()) {
          case 'client':
            navigation.replace('ClientApp', {
              screen: 'Home',
              params: {
                screen: 'ClientTravelRequestDetails',
                params: { id }
              }
            });
            break;
            
          case 'agent':
            
            navigation.replace('AgentApp', {
              screen: 'Home',
              params: {
                screen: 'AgentTravelRequestDetails',
                params: { requestId: id }
              }
            });
            break;
            
          case 'company':
            // Redirect to company home screen
            navigation.replace('CompanyApp', {
              screen: 'Home'
            });
            break;
            
          case 'admin':
            // Redirect to admin home screen
            navigation.replace('AdminApp', {
              screen: 'Home'
            });
            break;
            
          default:
            // Fallback - redirect to signin if user role is unknown
            console.warn('Unknown user role:', userRole);
            navigation.replace('Signin');
        }
      } catch (error) {
        console.error('Error in TravelRequestRedirect:', error);
        // On error, redirect to signin
        navigation.navigate('Signin');
      } finally {
        setLoading(false);
      }
    };

    // Execute redirect logic
    handleRedirect();
  }, [navigation, id]);

  // Show loading indicator while processing redirect
  if (loading) {
    return (
      <ScreenContainer>
        <LoadingState />
      </ScreenContainer>
    );
  }

  // This should never be reached as we always navigate away
  return null;
}
