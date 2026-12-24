PULSETRACK — PULSE CORE LOGO KIT
================================

This kit contains the selected Pulse Core identity: a rounded-square app tile with a warm gold ECG trace.

FILES
-----
pulsetrack-logo-dark.svg / .png
  Horizontal wordmark with light text. Use on dark page/header backgrounds.

pulsetrack-logo-light.svg / .png
  Horizontal wordmark with dark text. Use on light page backgrounds.

pulse-core-icon.svg / pulse-core-icon-*.png
  Complete square app icon (dark tile included). 512px is recommended for app/PWA artwork.

pulse-core-mark-transparent.svg / .png
  Rounded outline + ECG trace with transparent interior/background. Use when placing the mark over a custom tile.

favicon.svg / favicon.ico / favicon-*.png
  Browser tab icons in vector and raster formats.

app-icon-192.png / app-icon-512.png / apple-touch-icon.png
  PWA and Apple home-screen icons.

site.webmanifest
  Optional PWA manifest referencing the app icons. Adjust paths if your app uses a different public folder.

SUGGESTED HTML
--------------
<link rel="icon" type="image/svg+xml" href="/assets/favicon.svg">
<link rel="apple-touch-icon" href="/assets/pulse-core-icon-192.png">

For a site header, use /assets/pulsetrack-logo-dark.svg on dark themes and
/assets/pulsetrack-logo-light.svg on light themes.

COLORS
------
Dark background: #171614
Icon tile:       #201E1A
Tile outline:    #695A49
Pulse gold:      #D7AD75
Light wordmark:  #F1EEE7
Dark wordmark:   #27231E

NOTES
-----
SVG files are editable vector assets. PNG files have transparent backgrounds where appropriate.
The horizontal PulseTrack wordmarks use the supplied Unibody 8 Regular typeface. SVG wordmarks contain vector-outlined lettering, so they render consistently without requiring the font to be installed. The original font file is included in fonts/ for use in your website or design tools.
