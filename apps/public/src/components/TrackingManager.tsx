import { useLayoutEffect } from 'react';
import { useLocation } from 'react-router-dom';
import seoRoutes from '@/utils/seoRoutes.json';

declare global {
  interface Window {
    gtag: (...args: any[]) => void;
    fbq: (...args: any[]) => void;
    dataLayer: any[];
  }
}
const ID = 'G-WZEP8ZZ70V';
const disabled = 'ga-disable-' + ID;
const win = window as Window & Record<string, any>;
let initialized = false;
let lastPage = '';
const routes = seoRoutes as Record<string, { index: boolean; title: string }>;

export function analyticsConsent(): boolean {
  try {
    const prefs = JSON.parse(localStorage.getItem('cookie_consent') || 'null');
    const date = new Date(localStorage.getItem('cookie_consent_date') || '');
    const threshold = new Date();
    threshold.setMonth(threshold.getMonth() - 6);
    return prefs?.analytics === true && Number.isFinite(date.getTime()) &&
      date >= threshold && date <= new Date();
  } catch { return false; }
}

function disableTracking() {
  win[disabled] = true;
  lastPage = '';
}
function initialize() {
  if (initialized) return;
  initialized = true;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { window.dataLayer.push(arguments); };
  window.gtag('consent', 'default', {
    analytics_storage: 'granted', ad_storage: 'denied',
    ad_user_data: 'denied', ad_personalization: 'denied'
  });
  window.gtag('js', new Date());
  window.gtag('config', ID, {
    send_page_view: false, allow_google_signals: false,
    cookie_expires: 180 * 24 * 60 * 60, cookie_update: false,
    allow_ad_personalization_signals: false,
    page_location: 'https://bikawo.com/', page_referrer: ''
  });
  const script = document.createElement('script');
  script.async = true;
  script.src = 'https://www.googletagmanager.com/gtag/js?id=' + ID;
  document.head.appendChild(script);
}
function sync() {
  const route = window.location.pathname.replace(/\/$/, '') || '/';
  const entry = Object.prototype.hasOwnProperty.call(routes, route) ? routes[route] : undefined;
  if (window.location.hostname !== 'bikawo.com' || !entry?.index || !analyticsConsent()) {
    disableTracking();
    return;
  }
  win[disabled] = false;
  initialize();
  if (lastPage === route) return;
  let referrer = '';
  try {
    if (lastPage) referrer = 'https://bikawo.com' + lastPage;
    else if (document.referrer) {
      const ref = new URL(document.referrer);
      if (ref.origin !== window.location.origin && /^https?:$/.test(ref.protocol)) referrer = ref.origin + '/';
    }
  } catch { /* no referrer */ }
  lastPage = route;
  const page = { page_title: entry.title, page_location: 'https://bikawo.com' + route, page_referrer: referrer };
  window.gtag('set', page);
  window.gtag('event', 'page_view', page);
}
export default function TrackingManager() {
  const { pathname, search } = useLocation();
  useLayoutEffect(() => { sync(); }, [pathname, search]);
  useLayoutEffect(() => {
    window.addEventListener('cookieConsentUpdated', sync);
    window.addEventListener('storage', sync);
    window.addEventListener('focus', sync);
    return () => {
      window.removeEventListener('cookieConsentUpdated', sync);
      window.removeEventListener('storage', sync);
      window.removeEventListener('focus', sync);
      disableTracking();
    };
  }, []);
  return null;
}
