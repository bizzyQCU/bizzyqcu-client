import { forwardRef } from 'react';
import './DotGridBackground.css';

/**
 * DotGridBackground - Staggered BizzyQCU bee SVG pattern background with radial vignette
 *
 * Features:
 * - Staggered bee vector pattern tiles (140px x 140px with 70px offset)
 * - Light mode (#f8fafc) and Dark mode (#14181f) support
 * - Fixed viewport depth while foreground content scrolls over it
 */
const DotGridBackground = forwardRef(function DotGridBackground(
  { children, className = '', ...rest },
  ref
) {
  return (
    <div ref={ref} className={`dot-grid-container ${className}`} {...rest}>
      {/* Foreground content - positioned above the gradient */}
      <div className="dot-content">
        {children}
      </div>
    </div>
  );
});

export default DotGridBackground;
