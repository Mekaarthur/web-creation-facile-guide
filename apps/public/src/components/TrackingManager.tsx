import { useLayoutEffect } from 'react';
import { useLocation } from 'react-router-dom';
import seoRoutes from '@/utils/seoRoutes.json';
import { familyPackages } from '@/utils/familyPackages';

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

const packageItem = (slug: string) => {
  const offer = familyPackages.find(item => item.slug === slug);
  return offer ? { item_id: offer.slug, item_name: offer.name, item_category: 'package', quantity: 1 } : null;
};
type PackageEvent = 'select_item' | 'package_configured' | 'begin_checkout';

// Intention only. Never accepts identifiers, addresses, scheduling details or arbitrary parameters.
export function trackPackageIntent(event: PackageEvent, slug: string, totalCents?: number) {
  try {
    if (!initialized || win[disabled] || !analyticsConsent() || window.location.hostname !== 'bikawo.com') return;
    const path = window.location.pathname.replace(/\/$/, '') || '/';
    if (path !== '/' && path !== '/packages' && path !== '/packages/' + slug) return;
    const item = packageItem(slug);
    if (!item) return;
    const validAmount = typeof totalCents === 'number' && Number.isSafeInteger(totalCents) && totalCents > 0;
    window.gtag('event', event, {
      send_to: ID, page_location: 'https://bikawo.com' + path,
      page_title: routes[path]?.title || 'Bikawô', page_referrer: '',
      items: [validAmount ? { ...item, price: totalCents! / 100 } : item],
      item_list_id: 'family_packages',
      ...(validAmount ? { currency: 'EUR', value: totalCents! / 100 } : {})
    });
  } catch { /* Analytics must never block a reservation. */ }
}

function trackPackageView(route: string) {
  if (route === '/' || route === '/packages') {
    window.gtag('event', 'view_item_list', {
      send_to: ID, item_list_id: 'family_packages', item_list_name: 'Packages Bikawô',
      items: familyPackages.map(p => packageItem(p.slug)).filter(Boolean)
    });
  } else if (route.startsWith('/packages/')) {
    const item = packageItem(route.slice('/packages/'.length));
    if (item) window.gtag('event', 'view_item', { send_to: ID, items: [item] });
  }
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
  trackPackageView(route);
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
