// Visit counts, through Cloudflare Web Analytics: a cookie-free beacon that keeps no personal data
// and needs no consent banner. It reports the page, the referrer, the country and the kind of
// device, and nothing from inside the game (no saves, no names, no chat).
//
// It loads only when all of these hold, so a local build, the smoke run (file://), a downloaded
// release opened from disk and a preview on another host never count as a visit:
//   - the build has a site token (BUILD.analyticsToken, from VITE_CF_ANALYTICS_TOKEN or state.js);
//   - the page is served over https from one of BUILD.analyticsHosts;
//   - the browser has not asked not to be tracked (Global Privacy Control or Do Not Track).
import { BUILD } from './state.js';

export const BEACON_SRC = 'https://static.cloudflareinsights.com/beacon.min.js';

// Why the beacon would or would not load for this page: 'on', or the first reason it is off.
export function analyticsDecision(loc = location, nav = navigator, token = BUILD.analyticsToken, hosts = BUILD.analyticsHosts) {
  if (!token) return 'no token';
  if (loc.protocol !== 'https:' || !hosts.includes(loc.hostname)) return 'not the published site';
  if (nav.globalPrivacyControl === true || nav.doNotTrack === '1') return 'the browser asked not to be tracked';
  return 'on';
}

export function startAnalytics() {
  const why = analyticsDecision();
  if (why !== 'on' || document.querySelector(`script[src="${BEACON_SRC}"]`)) return why;
  const s = document.createElement('script');
  s.defer = true;
  s.src = BEACON_SRC;
  s.setAttribute('data-cf-beacon', JSON.stringify({ token: BUILD.analyticsToken }));
  document.head.appendChild(s);
  return why;
}
