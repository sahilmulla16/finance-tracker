import React from "react";
import Svg, { Path } from "react-native-svg";

/**
 * Official multicolored Google "G" mark per Google Sign-In branding guidelines.
 * Colors must never be altered or recolored.
 */
export function GoogleLogoIcon({ size = 20 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityElementsHidden>
      <Path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <Path
        fill="#34A853"
        d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.09.73-2.48 1.16-4.22 1.16-3.24 0-5.98-2.19-6.96-5.13H1.05v3.14C3.06 21.15 7.21 24 12 24Z"
      />
      <Path
        fill="#FBBC05"
        d="M5.04 14.02c-.25-.73-.39-1.51-.39-2.32s.14-1.59.39-2.32V6.24H1.05A11.97 11.97 0 0 0 0 11.7c0 1.93.46 3.76 1.05 5.46l3.99-3.14Z"
      />
      <Path
        fill="#EA4335"
        d="M12 4.75c1.8 0 3.41.62 4.68 1.84l3.51-3.51C18.07 1.14 15.3 0 12 0 7.21 0 3.06 2.85 1.05 6.24l3.99 3.14c.98-2.94 3.72-4.63 6.96-4.63Z"
      />
    </Svg>
  );
}
