import { useLayoutEffect } from 'react';
import { useLocation } from 'react-router-dom';
import seoRoutes from '@/utils/seoRoutes.json';

const PROJECT = 'xjz6s2zuuy';
const win = window as Window & { clarity?: ((...args: any[]) => void) & { q?: any[] } };
const routes = seoRoutes as Record<string, { index: boolean }>;
let script: HTMLScriptElement | null = null;
let retired = false;

function consent(): boolean {
  try {
    const prefs = JSON.parse(localStorage.getItem('cookie_consent') || 'null');
    const date = new Date(localStorage.getItem('cookie_consent_date') || '');
    const threshold = new Date();
    threshold.setMonth(threshold.getMonth() - 6);
    return prefs?.clarity === true && Number.isFinite(date.getTime()) &&
      date >= threshold && date <= new Date();
  } catch { return false; }
}
function eligible() {
  const { hostname, pathname, search, hash } = window.location;
  const path = pathname.replace(/\/$/, '') || '/';
  // Only read-only catalogues and editorial pages; no configurator, chat or account.
  return import.meta.env.VITE_BIKAWO_CLARITY_ENABLED === 'true' && hostname === 'bikawo.com' && !search && !hash &&
    (path === '/packages' || path === '/services' || path === '/blog' ||
      path === '/services/zone/ile-de-france' ||
      (path.startsWith('/blog/') && Object.prototype.hasOwnProperty.call(routes, path) && routes[path].index)) &&
    consent();
}
function stop() {
  if (!script || retired) return;
  retired = true;
  // Denial alone can still produce cookieless measurements. Explicitly stop too.
  win.clarity?.('consentv2', { analytics_Storage: 'denied', ad_Storage: 'denied' });
  win.clarity?.('stop');
  script.remove();
  // Never restart the hosted recorder in the same document after leaving scope.
}
function sync() {
  if (!eligible()) { stop(); return; }
  if (script || retired) return;
  // Strict masking is additionally required in the Microsoft project settings.
  document.body.setAttribute('data-clarity-mask', 'true');
  const queue: NonNullable<typeof win.clarity> = function (...args: any[]) { (queue.q ||= []).push(args); };
  queue.q = [] as any[];
  win.clarity = queue;
  queue('consentv2', { analytics_Storage: 'granted', ad_Storage: 'denied' });
  script = document.createElement('script');
  script.async = true;
  script.src = 'https://www.clarity.ms/tag/' + PROJECT;
  script.referrerPolicy = 'no-referrer';
  script.onload = () => {
    // An in-flight script can finish after a route or consent change.
    if (retired || !eligible()) {
      win.clarity?.('consentv2', { analytics_Storage: 'denied', ad_Storage: 'denied' });
      win.clarity?.('stop');
      retired = true;
    }
  };
  document.head.appendChild(script);
}
export default function ClarityManager() {
  const { pathname, search, hash } = useLocation();
  useLayoutEffect(() => { sync(); }, [pathname, search, hash]);
  useLayoutEffect(() => {
    window.addEventListener('cookieConsentUpdated', sync);
    window.addEventListener('storage', sync);
    window.addEventListener('focus', sync);
    return () => {
      window.removeEventListener('cookieConsentUpdated', sync);
      window.removeEventListener('storage', sync);
      window.removeEventListener('focus', sync);
      stop();
    };
  }, []);
  return null;
}
