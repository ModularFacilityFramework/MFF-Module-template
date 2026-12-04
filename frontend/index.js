// Module entry point. mff-core's auto-loader (App_frontend/src/core/moduleLoader.js)
// finds this file and calls register(coreApi) once at app startup - see
// docs/MFF-Core_module-core-api.md for the full coreApi contract. This file is the ONLY place
// this module's frontend talks to core.
//
// A module may use registerDashboardTab (a tab in the Dashboard tab row),
// registerMenuPage (a button in the left-hand menu with its own route) or both.
// Since core v0.1.312:
//   - the two with the SAME label are ONE page, with one menu entry. Core draws
//     the tab's component (the page's only if just the page has hostsParts).
//   - with different labels they are two pages.
//   - a menu page that is not fullscreen is drawn under the Dashboard tab row
//     at its own path.
// This template registers both with the same label and the same Dashboard
// component (see frontend/components/Dashboard.js - the module's own tab bar,
// styled per docs/MFF-Core_module-ui-guide.md): the menu page gives it its own
// path. Delete whichever this module doesn't need.
//
// `position` below is NOT part of coreApi today - registerDashboardTab only
// reads {key, label, component}, so this field is currently a no-op. It's
// left in as the shape of a pending core feature request (numeric ordering
// for the Dashboard tab bar, WordPress-style magic numbers, so a module can
// land e.g. right after the File Upload tab). Remove it if that request
// gets dropped; update the value once core actually implements and
// publishes real position numbers.
import Dashboard from './components/Dashboard';
import manifest from '../module.manifest.json';

// Layout options (core v0.1.275; an older core ignores them, so no feature test
// is needed just to register):
//   icon: one or two characters shown in the left menu (default: the first
//     letter of the label). Set it on every registration.
//   viewer: true  - for a full-screen viewer (Moorhen, CCP4i2, cryoSPARC, image
//     viewers): no page padding, and Focus mode is on for the page.
//   focus: true   - a normal page that benefits from the whole screen (Focus
//     mode: the F key, Esc to leave).
// This example module is a plain page, so it sets neither viewer nor focus.
// To use core's theme from JavaScript (canvas, charts) read coreApi.theme.color,
// guarded with `coreApi.theme`; in styles use var(--brand) etc. See README, Theme and layout.
const ICON = 'Ex';

export function register(coreApi) {
  coreApi.registerDashboardTab(manifest.id, {
    key: manifest.id,
    label: manifest.label,
    icon: ICON,
    component: () => <Dashboard coreApi={coreApi} />,
    position: 11 // placeholder - see comment above; real value depends on core's published numbers
  });

  coreApi.registerMenuPage(manifest.id, {
    key: manifest.id,
    label: manifest.label,
    icon: ICON,
    path: `/${manifest.id}`,
    component: () => <Dashboard coreApi={coreApi} />
  });
}
