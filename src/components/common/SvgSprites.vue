<template>
  <svg class="sprite" aria-hidden="true" style="position: absolute; width: 0; height: 0; overflow: hidden;">
    <!-- CueBoard Home & Details Icons -->
    <symbol id="i-arrow" viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></symbol>
    <symbol id="i-search" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></symbol>
    <symbol id="i-bell" viewBox="0 0 24 24"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></symbol>
    <symbol id="i-play" viewBox="0 0 24 24"><path d="m8 5 11 7-11 7V5Z"/></symbol>
    <symbol id="i-pin" viewBox="0 0 24 24"><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></symbol>
    <symbol id="i-bookmark" viewBox="0 0 24 24"><path d="M6 3h12v18l-6-4-6 4V3Z"/></symbol>
    <symbol id="i-calendar" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></symbol>
    <symbol id="i-clock" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></symbol>
    <symbol id="i-globe" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></symbol>
    <symbol id="i-trophy" viewBox="0 0 24 24"><path d="M8 21h8M12 17v4M7 4h10v4a5 5 0 0 1-10 0V4Z"/><path d="M7 6H4v2a4 4 0 0 0 4 4M17 6h3v2a4 4 0 0 1-4 4"/></symbol>
    <symbol id="i-home" viewBox="0 0 24 24"><path d="m3 11 9-8 9 8v9a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1v-9Z"/></symbol>
    <symbol id="i-live" viewBox="0 0 24 24"><path d="M5.6 5.6a9 9 0 0 0 0 12.8M18.4 5.6a9 9 0 0 1 0 12.8M8.5 8.5a5 5 0 0 0 0 7M15.5 8.5a5 5 0 0 1 0 7"/><circle cx="12" cy="12" r="1.5"/></symbol>
    <symbol id="i-bars" viewBox="0 0 24 24"><path d="M8 21V11H4v10M14 21V3h-4v18M20 21v-6h-4v6"/></symbol>
    <symbol id="i-user" viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></symbol>
    <symbol id="i-check" viewBox="0 0 24 24"><path d="m5 12 4 4L19 6"/></symbol>
    <symbol id="i-link" viewBox="0 0 24 24"><path d="M10 13.5 8.5 15a4 4 0 0 1-5.7-5.7l4-4a4 4 0 0 1 5.7 0M14 10.5l1.5-1.5a4 4 0 0 1 5.7 5.7l-4 4a4 4 0 0 1-5.7 0M8.5 15.5l7-7"/></symbol>
    <symbol id="i-info" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/></symbol>

    <!-- Organizer overview icons -->
    <symbol id="org-trophy" viewBox="0 0 24 24"><path d="M8 4h8v4a4 4 0 0 1-8 0V4Z"/><path d="M8 6H4v1a4 4 0 0 0 4 4M16 6h4v1a4 4 0 0 1-4 4M12 12v5m-4 3h8m-6-3h4"/></symbol>
    <symbol id="org-bolt" viewBox="0 0 24 24"><path d="m13.5 2-8 11h6l-.8 9 7.8-12h-6.2L13.5 2Z"/></symbol>
    <symbol id="org-users" viewBox="0 0 24 24"><circle cx="12" cy="7" r="3"/><circle cx="5" cy="9" r="2"/><circle cx="19" cy="9" r="2"/><path d="M5.5 20v-1.5a6.5 6.5 0 0 1 13 0V20m-16-1v-1a3.5 3.5 0 0 1 3.5-3.5m13 4.5v-1a3.5 3.5 0 0 0-3.5-3.5"/></symbol>
    <symbol id="org-user-plus" viewBox="0 0 24 24"><circle cx="9" cy="7" r="3.5"/><path d="M2.5 20v-1.5a6.5 6.5 0 0 1 13 0V20m4-10v7m-3.5-3.5h7"/></symbol>
    <symbol id="org-plus-circle" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/></symbol>
    <symbol id="org-card" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3 10h18m-14 4h4"/></symbol>
    <symbol id="org-calendar" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M8 3v4m8-4v4M3 10h18"/><circle cx="8" cy="14" r=".7"/><circle cx="12" cy="14" r=".7"/><circle cx="16" cy="14" r=".7"/></symbol>
    <symbol id="org-pin" viewBox="0 0 24 24"><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.6"/></symbol>
    <symbol id="org-globe" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M3.5 12h17M12 3c2.2 2.4 3.3 5.4 3.3 9S14.2 18.6 12 21m0-18c-2.2 2.4-3.3 5.4-3.3 9S9.8 18.6 12 21"/></symbol>
    <symbol id="org-building" viewBox="0 0 24 24"><path d="M3 21h18M5 21V5l7-2v18m7 0V9l-7-2M8 8h1m-1 4h1m-1 4h1m7-4h1m-1 4h1"/></symbol>
    <symbol id="org-alert" viewBox="0 0 24 24"><path d="M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17Z"/><path d="M12 7.5v5m0 3.5h.01"/></symbol>
    <symbol id="org-clock" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/></symbol>
    <symbol id="org-check-circle" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="m7.5 12.2 3 3 6-6.3"/></symbol>
    <symbol id="org-bracket" viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="5" rx="1.5"/><rect x="3" y="16" width="6" height="5" rx="1.5"/><rect x="15" y="16" width="6" height="5" rx="1.5"/><path d="M12 8v4m-6 4v-2h12v2m-6-4v2"/></symbol>
    <symbol id="org-scoreboard" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M3 9h18m-9 0v11m-5-7h2m6 0h2m-9 4h2m6 0h2"/></symbol>
    <symbol id="org-certified" viewBox="0 0 24 24"><circle cx="12" cy="9" r="6.5"/><path d="m8 14-1 7 5-2.5 5 2.5-1-7"/><path d="m12 5.5 1 2 2.2.3-1.6 1.5.4 2.2-2-1.1-2 1.1.4-2.2-1.6-1.5 2.2-.3 1-2Z"/></symbol>
    <symbol id="org-award" viewBox="0 0 24 24"><path d="M8 4h8v4a4 4 0 0 1-8 0V4Zm0 2H4v1a4 4 0 0 0 4 4m8-5h4v1a4 4 0 0 1-4 4m-4 1v3m-5 5h10l-1-5H8l-1 5Z"/><path d="m12 14 .7 1.4 1.6.2-1.2 1.1.3 1.6-1.4-.8-1.4.8.3-1.6-1.2-1.1 1.6-.2.7-1.4Z"/></symbol>
    <symbol id="org-dots" viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/></symbol>
    <symbol id="org-document" viewBox="0 0 24 24"><path d="M7 3.5h7l4 4v13H7a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2Z"/><path d="M14 3.5v5h5M9 13h6M9 17h6"/></symbol>
    <symbol id="org-list" viewBox="0 0 24 24"><path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r=".7"/><circle cx="4.5" cy="12" r=".7"/><circle cx="4.5" cy="18" r=".7"/></symbol>
    <symbol id="org-list-numbered" viewBox="0 0 24 24"><path d="M10 6h10M10 12h10M10 18h10M4 5h2v3M4 11h2l-2 2h2m-2 4h2l-2 3h2"/></symbol>
    <symbol id="org-undo" viewBox="0 0 24 24"><path d="M9 14 4 9l5-5"/><path d="M4 9h9a7 7 0 0 1 0 14h-2"/></symbol>
    <symbol id="org-redo" viewBox="0 0 24 24"><path d="m15 14 5-5-5-5"/><path d="M20 9h-9a7 7 0 0 0 0 14h2"/></symbol>
    <symbol id="org-check" viewBox="0 0 24 24"><path d="m5 12 4 4L19 6"/></symbol>
    <symbol id="org-lock" viewBox="0 0 24 24"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3m-4 5v2"/></symbol>
    <symbol id="org-eye" viewBox="0 0 24 24"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></symbol>
    <symbol id="org-eye-external" viewBox="0 0 24 24"><path d="M2 12s3.6-7 10-7c2.2 0 4.1.8 5.7 1.9M2 12s3.6 7 10 7c1.4 0 2.7-.3 3.9-.8"/><circle cx="10.5" cy="12" r="2.8"/><path d="M14 14 21 7m-6 0h6v6"/></symbol>
    <symbol id="org-edit" viewBox="0 0 24 24"><path d="m14 5 5 5M4 20l4.3-1 10.4-10.4a2.1 2.1 0 0 0-3-3L5.3 16 4 20Z"/><path d="M13 20h7"/></symbol>
    <symbol id="org-chevron-down" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></symbol>
    <symbol id="org-eight-ball" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="9" r="2"/><circle cx="12" cy="15" r="2"/></symbol>
    <symbol id="org-nine-ball" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M4.5 9h15M4.5 15h15"/><circle cx="12" cy="12" r="2"/></symbol>
    <symbol id="org-info" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/></symbol>
    <symbol id="org-coin" viewBox="0 0 24 24"><ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v4c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 10v4c0 1.7 3.6 3 8 3 1.4 0 2.7-.2 3.8-.5M4 14v4c0 1.7 3.6 3 8 3 1.1 0 2.2-.1 3.2-.3"/></symbol>
    <symbol id="org-ranking" viewBox="0 0 24 24"><path d="M4 20V12h4v8M10 20V5h4v15M16 20V9h4v11"/></symbol>
    <symbol id="org-external" viewBox="0 0 24 24"><path d="M13 5h6v6m0-6-9 9"/><path d="M18 13v5a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></symbol>
    <symbol id="org-eye-off" viewBox="0 0 24 24"><path d="M3 3l18 18M10.6 10.7a2 2 0 0 0 2.7 2.7"/><path d="M9.9 5.2A10.8 10.8 0 0 1 12 5c6.4 0 10 7 10 7a15 15 0 0 1-3.1 3.8M6.2 6.2C3.5 8 2 12 2 12s3.6 7 10 7c1.2 0 2.3-.3 3.3-.7"/></symbol>
    <symbol id="org-pulse" viewBox="0 0 24 24"><path d="M3 12h4l2.2-7 4.4 14 2.2-7H21"/></symbol>
    <symbol id="org-settings" viewBox="0 0 24 24"><path d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z"/><path d="m19 13.5 2 1.5-2 3-2.4-1a8 8 0 0 1-2.1 1.2L14 21h-4l-.5-2.8a8 8 0 0 1-2.1-1.2L5 18l-2-3 2-1.5a8 8 0 0 1 0-2.5l-2-1.5 2-3 2.4 1a8 8 0 0 1 2.1-1.2L10 3h4l.5 2.8a8 8 0 0 1 2.1 1.2L19 6l2 3-2 1.5a8 8 0 0 1 0 3Z"/></symbol>
    <symbol id="org-user-check" viewBox="0 0 24 24"><circle cx="9" cy="7" r="3.5"/><path d="M2.5 20v-1.5a6.5 6.5 0 0 1 13 0V20m3-10 2 2 3-4"/></symbol>
    <symbol id="org-link" viewBox="0 0 24 24"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></symbol>
    <symbol id="org-copy" viewBox="0 0 24 24"><rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h2"/></symbol>
    <symbol id="org-mail" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/></symbol>
    <symbol id="org-table" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="11" rx="2"/><path d="M5 16v4m14-4v4M3 10h18m-9-5v11"/></symbol>
    <symbol id="org-food" viewBox="0 0 24 24"><path d="M6 3v7m-3-7v4a3 3 0 0 0 6 0V3M6 10v11m10-18v18m0-18c3 2 4 5 4 9h-4"/></symbol>
    <symbol id="org-parking" viewBox="0 0 24 24"><path d="M5 21V3h8a5 5 0 0 1 0 10H5m0-10v10"/></symbol>
    <symbol id="org-download" viewBox="0 0 24 24"><path d="M12 3v11m0 0 4-4m-4 4-4-4M5 16v4h14v-4"/></symbol>
    <symbol id="org-filter" viewBox="0 0 24 24"><path d="M4 6h16M7 12h10m-7 6h4"/></symbol>
    <symbol id="org-sliders" viewBox="0 0 24 24"><path d="M4 6h5m4 0h7M4 12h9m4 0h3M4 18h2m4 0h10"/><circle cx="11" cy="6" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="8" cy="18" r="2"/></symbol>
    <symbol id="org-dots-vertical" viewBox="0 0 24 24"><circle cx="12" cy="5" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="12" cy="19" r="1.5"/></symbol>
    <symbol id="org-mail-send" viewBox="0 0 24 24"><rect x="3" y="7" width="14" height="13" rx="2"/><path d="m4 9 6 4.5L16 9m0-5h5v5m0-5-7 7"/></symbol>
    <symbol id="org-pass" viewBox="0 0 24 24"><path d="M7 4h10a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z"/><path d="M9 4V2h6v2M9 9h6m-6 4h6m-6 4h3"/><circle cx="17.5" cy="17" r="2.5"/></symbol>
    <symbol id="org-pass-check" viewBox="0 0 24 24"><path d="M7 4h10a2 2 0 0 1 2 2v7M7 4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5"/><path d="M9 8h6m-6 4h4m4 6 2 2 4-5"/></symbol>
    <symbol id="org-seed-crown" viewBox="0 0 24 24"><path d="m4 6 5 4.5L12 4l3 6.5L20 6l-1.6 9H5.6L4 6Z"/><path d="M6 19h12M8 16.5h8"/><circle cx="4" cy="5" r="1"/><circle cx="12" cy="3" r="1"/><circle cx="20" cy="5" r="1"/></symbol>
    <symbol id="org-shuffle" viewBox="0 0 24 24"><path d="M4 7h3c4.5 0 5.5 10 10 10h3M17 14l3 3-3 3M4 17h3c1.8 0 3-1.6 4.2-3.6M14 7.8C15 7.3 16 7 17 7h3m-3-3 3 3-3 3"/></symbol>
    <symbol id="org-x-circle" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="m9 9 6 6m0-6-6 6"/></symbol>
    <symbol id="org-trash" viewBox="0 0 24 24"><path d="M4 7h16M10 11v6m4-6v6M5 7l1 14h12l1-14M9 7V4h6v3"/></symbol>
    <symbol id="org-crown" viewBox="0 0 24 24"><path d="m4 7 4 4 4-7 4 7 4-4-2 11H6L4 7Zm3 14h10"/></symbol>
    <symbol id="org-champion-cup" viewBox="0 0 120 88">
      <path d="M30 75C17 67 10 54 9 40 8 27 13 15 23 8M90 75c13-8 20-21 21-35 1-13-4-25-14-32" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>
      <path d="M25 66c-8 1-14-3-18-9 8-1 14 2 18 9ZM17 51C9 49 4 44 2 37c8 2 13 7 15 14ZM14 34C8 30 5 24 6 17c7 4 10 10 8 17ZM21 19c-3-7-2-13 2-18 5 7 5 13 0 19ZM95 66c8 1 14-3 18-9-8-1-14 2-18 9ZM103 51c8-2 13-7 15-14-8 2-13 7-15 14ZM106 34c6-4 9-10 8-17-7 4-10 10-8 17ZM99 19c3-7 2-13-2-18-5 7-5 13 0 19Z" fill="currentColor"/>
      <path d="M40 20h40v12c0 14-8 23-20 23s-20-9-20-23V20Z" fill="currentColor"/>
      <path d="M40 25H28v6c0 10 7 17 18 19m34-25h12v6c0 10-7 17-18 19" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M43 20h34M57 54v12H48v5h24v-5h-9V54Z" fill="currentColor"/>
    </symbol>
    <symbol id="org-empty-circle" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/></symbol>
    <symbol id="org-zoom-in" viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5M10.5 7.5v6m-3-3h6"/></symbol>
    <symbol id="org-zoom-out" viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5m-13.5-10h6"/></symbol>
    <symbol id="org-fit" viewBox="0 0 24 24"><path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5M8 8l3 3m5-3-3 3m-5 5 3-3m5 3-3-3"/></symbol>
    <symbol id="org-fullscreen" viewBox="0 0 24 24"><path d="M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4"/></symbol>
    <symbol id="org-fullscreen-exit" viewBox="0 0 24 24"><path d="M4 8h4V4m8 0v4h4m0 8h-4v4m-8 0v-4H4"/></symbol>
    <symbol id="org-reset" viewBox="0 0 24 24"><path d="M4 8V4m0 4h4m-4 0a8 8 0 1 1-1 8"/></symbol>

    <symbol id="pe-link" viewBox="0 0 24 24"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></symbol>
    <symbol id="pe-instagram" viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".8"/></symbol>
    <symbol id="pe-facebook" viewBox="0 0 24 24"><path d="M14 21v-8h3l.5-4H14V7c0-1.1.4-1.5 1.5-1.5H18V2h-3c-3.3 0-5 1.7-5 5v2H7v4h3v8"/></symbol>
    <symbol id="pe-youtube" viewBox="0 0 24 24"><rect x="2" y="5" width="20" height="14" rx="4"/><path d="m10 9 5 3-5 3V9Z"/></symbol>
    <symbol id="pe-camera" viewBox="0 0 24 24"><path d="M4 7h4l1.5-2h5L16 7h4a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z"/><circle cx="12" cy="13" r="3.5"/></symbol>

    <!-- Details Page Aliases -->
    <symbol id="d-arrow" viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></symbol>
    <symbol id="d-pin" viewBox="0 0 24 24"><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></symbol>
    <symbol id="d-calendar" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></symbol>
    <symbol id="d-users" viewBox="0 0 24 24"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></symbol>
    <symbol id="d-play" viewBox="0 0 24 24"><path d="m8 5 11 7-11 7V5Z"/></symbol>
    <symbol id="d-home" viewBox="0 0 24 24"><path d="m3 11 9-8 9 8v9a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1v-9Z"/></symbol>
    <symbol id="d-live" viewBox="0 0 24 24"><path d="M5.6 5.6a9 9 0 0 0 0 12.8M18.4 5.6a9 9 0 0 1 0 12.8"/><circle cx="12" cy="12" r="2"/></symbol>
    <symbol id="d-trophy" viewBox="0 0 24 24"><path d="M8 21h8M12 17v4M7 4h10v4a5 5 0 0 1-10 0V4Z"/></symbol>

    <!-- CueBoard Live Page Icons -->
    <symbol id="ca-search" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></symbol>
    <symbol id="ca-bell" viewBox="0 0 24 24"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></symbol>
    <symbol id="ca-calendar" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18M8 14h.01M12 14h.01"/></symbol>
    <symbol id="ca-users" viewBox="0 0 24 24"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></symbol>
    <symbol id="ca-pin" viewBox="0 0 24 24"><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></symbol>
    <symbol id="ca-chevron" viewBox="0 0 24 24"><path d="m9 18 6-6-6-6"/></symbol>
    <symbol id="ca-down" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></symbol>
    <symbol id="ca-menu" viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16"/></symbol>
    <symbol id="ca-sun" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.42 1.42M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.42-1.42M17.66 6.34l1.41-1.41"/></symbol>
    <symbol id="ca-moon" viewBox="0 0 24 24"><path d="M20 15.5A8.5 8.5 0 0 1 8.5 4 8.5 8.5 0 1 0 20 15.5Z"/></symbol>

    <!-- CueBoard Tournaments Page Icons -->
    <symbol id="td-search" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></symbol>
    <symbol id="td-bell" viewBox="0 0 24 24"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></symbol>
    <symbol id="td-calendar" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></symbol>
    <symbol id="td-clock" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v6l4 2"/></symbol>
    <symbol id="td-sort" viewBox="0 0 24 24"><path d="M8 4v16m0 0-4-4m4 4 4-4M16 20V4m0 0-4 4m4-4 4 4"/></symbol>
    <symbol id="td-globe" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18"/></symbol>
    <symbol id="td-game" viewBox="0 0 24 24"><circle cx="6" cy="12" r="3"/><circle cx="15" cy="7" r="3"/><circle cx="17" cy="16" r="3"/><path d="m8.5 10.5 4-2M8.8 13.2l5.4 1.8"/></symbol>
    <symbol id="td-users" viewBox="0 0 24 24"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8M22 21v-2a4 4 0 0 0-3-3.87"/></symbol>
    <symbol id="td-pin" viewBox="0 0 24 24"><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></symbol>
    <symbol id="td-reset" viewBox="0 0 24 24"><path d="M4 12a8 8 0 1 0 3-6.3L4 9M4 4v5h5"/></symbol>
    <symbol id="td-list" viewBox="0 0 24 24"><path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/></symbol>
    <symbol id="td-grid" viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></symbol>
    <symbol id="td-chevron" viewBox="0 0 24 24"><path d="m9 18 6-6-6-6"/></symbol>
    <symbol id="td-down" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></symbol>
    <symbol id="td-menu" viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16"/></symbol>
    <symbol id="td-sun" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.42 1.42M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.42-1.42M17.66 6.34l1.41-1.41"/></symbol>
    <symbol id="td-moon" viewBox="0 0 24 24"><path d="M20 15.5A8.5 8.5 0 0 1 8.5 4 8.5 8.5 0 1 0 20 15.5Z"/></symbol>

    <!-- Home Page Icons -->
    <symbol id="h-globe"    viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18"/></symbol>
    <symbol id="h-users"    viewBox="0 0 24 24"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></symbol>
    <symbol id="h-trophy"   viewBox="0 0 24 24"><path d="M8 21h8M12 17v4M7 4h10v4a5 5 0 0 1-10 0V4Z"/><path d="M7 6H4v2a4 4 0 0 0 4 4M17 6h3v2a4 4 0 0 1-4 4"/></symbol>
    <symbol id="h-building" viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 9h.01M15 9h.01M9 15h.01M15 15h.01"/></symbol>
    <symbol id="h-eye"      viewBox="0 0 24 24"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8Z"/><circle cx="12" cy="12" r="3"/></symbol>
    <symbol id="h-ball"     viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6 5.6 18.4"/></symbol>
    <symbol id="h-news"     viewBox="0 0 24 24"><path d="M19 4H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2ZM7 8h10M7 12h10M7 16h6"/></symbol>
  </svg>
</template>
