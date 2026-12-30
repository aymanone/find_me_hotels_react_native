// Shared RNE-compatible helpers used by rne.js, ui.js and icon.js.

import React from 'react';

// RNE's patchWebProps: strip theme props that should not reach native/DOM nodes
export const stripThemeProps = (props = {}) => {
  const { updateTheme, replaceTheme, onClear, ...rest } = props;
  return rest;
};

// Render a node while passing `key` directly to JSX (React 19 warns when
// spreading a props object that contains `key`).
const renderElement = (Component, props, children) => {
  const { key, ...rest } = props || {};
  return children === undefined ? (
    <Component key={key} {...rest} />
  ) : (
    <Component key={key} {...rest}>{children}</Component>
  );
};

// RNE's renderNode helper
export const renderNode = (Component, content, defaultProps = {}) => {
  if (content == null || content === false) {
    return null;
  }
  if (React.isValidElement(content)) {
    return content;
  }
  if (typeof content === 'function') {
    return content();
  }
  if (content === true) {
    return renderElement(Component, defaultProps);
  }
  if (typeof content === 'string') {
    if (content.length === 0) {
      return null;
    }
    return renderElement(Component, defaultProps, content);
  }
  if (typeof content === 'number') {
    return renderElement(Component, defaultProps, content);
  }
  return renderElement(Component, { ...defaultProps, ...content });
};

export const androidFonts = {
  regular: { fontFamily: 'sans-serif', fontWeight: 'normal' },
  bold: { fontFamily: 'sans-serif', fontWeight: 'bold' },
  black: { fontFamily: 'sans-serif', fontWeight: 'bold' },
  medium: { fontFamily: 'sans-serif-medium', fontWeight: 'normal' },
};
