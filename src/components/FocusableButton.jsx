// FocusableButton.jsx
// Button with strong focus/hover/active states for controller/keyboard
import React from 'react';

export default function FocusableButton({ children, ...props }) {
  return (
    <button className="focusable" tabIndex={0} {...props}>
      {children}
    </button>
  );
}
