import React from 'react';
import { Platform, Alert } from 'react-native';

// The main function - drop-in replacement for Alert.alert
export const showAlert = (title, message, buttons = [{ text: 'OK' }]) => {
  if (Platform.OS === 'web') {
    showWebAlert(title, message, buttons);
  } else {
    Alert.alert(title, message, buttons);
  }
};

// Web-specific imperative alert function. react-dom/client is loaded on demand so
// the native bundle never pays for it.
const showWebAlert = (title, message, buttons) => {
  const { createRoot } = require('react-dom/client');

  // Create a container div
  const alertContainer = document.createElement('div');
  document.body.appendChild(alertContainer);

  // Create React root
  const root = createRoot(alertContainer);

  const handleClose = () => {
    // Clean up: unmount and remove from DOM
    root.unmount();
    document.body.removeChild(alertContainer);
  };

  // Limit to 2 buttons and render the alert
  const limitedButtons = buttons.slice(0, 2);

  root.render(
    <WebAlertComponent
      title={title}
      message={message}
      buttons={limitedButtons}
      onClose={handleClose}
    />
  );
};

// Web Alert Component (since we can't use React Native Modal on web)
const WebAlertComponent = ({ title, message, buttons, onClose }) => {
  const handleButtonPress = (button) => {
    onClose();
    if (button.onPress) {
      button.onPress();
    }
  };

  const handleOverlayClick = (e) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  const buttonColor = (style) => {
    if (style === 'destructive') return '#dc3545';
    if (style === 'cancel') return '#6c757d';
    return '#4A90E2';
  };

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 9999,
        padding: '16px',
        boxSizing: 'border-box',
      }}
      onClick={handleOverlayClick}
    >
      <div
        style={{
          backgroundColor: 'white',
          borderRadius: '16px',
          padding: '20px',
          width: '100%',
          maxWidth: '340px',
          boxShadow: '0 10px 25px rgba(0, 0, 0, 0.25)',
        }}
      >
        {title && (
          <h3
            style={{
              fontSize: '18px',
              fontWeight: '600',
              textAlign: 'left',
              marginBottom: '10px',
              margin: 0,
              color: '#212529',
            }}
          >
            {title}
          </h3>
        )}
        {message && (
          <p
            style={{
              fontSize: '16px',
              textAlign: 'center',
              margin: '0 0 20px 0',
              color: '#495057',
              lineHeight: '22px',
            }}
          >
            {message}
          </p>
        )}

        <div
          style={{
            display: 'flex',
            gap: '10px',
            justifyContent: buttons.length === 1 ? 'center' : 'space-between',
          }}
        >
          {buttons.map((button, index) => (
            <button
              key={index}
              style={{
                flex: 1,
                padding: '12px 16px',
                borderRadius: '10px',
                border: 'none',
                fontSize: '16px',
                fontWeight: '600',
                cursor: 'pointer',
                transition: 'background-color 0.2s',
                backgroundColor: buttonColor(button.style),
                color: 'white',
                maxWidth: buttons.length === 1 ? '140px' : 'none',
              }}
              onClick={() => handleButtonPress(button)}
              onMouseOver={(e) => {
                e.target.style.opacity = '0.85';
              }}
              onMouseOut={(e) => {
                e.target.style.opacity = '1';
              }}
            >
              {button.text || 'OK'}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export default showAlert;
