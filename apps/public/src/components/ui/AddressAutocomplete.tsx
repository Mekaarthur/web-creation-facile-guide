import { useEffect, useId, useRef, useState } from 'react';
import { Input } from '@/components/ui/input';
import { MapPin, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { usePublicCopy } from '@/hooks/usePublicCopy';

type Selection = { address: string; streetAddress: string; city: string; postcode: string; lat: number; lon: number };
type Props = Omit<React.ComponentProps<typeof Input>, 'value' | 'onChange' | 'onSelect'> & {
  value: string; onChange: (value: string) => void; onSelect?: (value: Selection) => void; showIcon?: boolean;
};

export default function AddressAutocomplete({ value, onChange, onSelect, showIcon = true, className, placeholder, disabled, ...props }: Props) {
  const { isEnglish } = usePublicCopy();
  const copy = (fr: string, en: string) => isEnglish ? en : fr;
  const listId = useId();
  const [items, setItems] = useState<Selection[]>([]);
  const [active, setActive] = useState(-1);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [query, setQuery] = useState('');
  const container = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!query || query.trim().length < 3 || disabled) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams({ q: query.trim(), limit: '6', index: 'address' });
        const response = await fetch('https://data.geopf.fr/geocodage/search?' + params, { signal: controller.signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
        if (!response.ok) throw new Error('Search unavailable');
        const data = await response.json();
        if (controller.signal.aborted) return;
        const results: Selection[] = (data.features ?? []).flatMap((f: any) => {
          const p = f.properties, c = f.geometry?.coordinates;
          return p?.label && /^\d{5}$/.test(p.postcode ?? '') && p.city && Number.isFinite(c?.[0]) && Number.isFinite(c?.[1]) && ['housenumber','street'].includes(p.type)
            ? [{ address: p.label, streetAddress: p.name || p.label, city: p.city, postcode: p.postcode, lat: c[1], lon: c[0] }] : [];
        });
        setItems(results); setActive(-1);
        setMessage(results.length ? '' : copy('Aucune suggestion. Vous pouvez saisir votre adresse manuellement.', 'No suggestions. You can enter your address manually.'));
      } catch {
        if (!controller.signal.aborted) setMessage(copy('Recherche indisponible. Continuez la saisie manuelle.', 'Search unavailable. Continue entering your address manually.'));
      } finally { if (!controller.signal.aborted) setLoading(false); }
    }, 350);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query, disabled, isEnglish]);
  function close() { setQuery(''); setItems([]); setActive(-1); setLoading(false); setMessage(''); }
  function select(item: Selection) { close(); onChange(item.address); onSelect?.(item); }
  return <div ref={container} className="relative" onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget as Node)) close(); }}>
    <div className="relative">
      {showIcon && <MapPin className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" />}
      <Input {...props} disabled={disabled} value={value} placeholder={placeholder ?? copy('Saisissez votre adresse', 'Enter your address')} className={cn('min-h-11', showIcon && 'pl-10', loading && 'pr-9', className)}
        autoComplete="street-address" role="combobox" aria-autocomplete="list" aria-expanded={items.length > 0} aria-controls={items.length ? listId : undefined} aria-activedescendant={active >= 0 ? listId+'-'+active : undefined}
        onChange={e => { setItems([]); setMessage(''); setActive(-1); setLoading(false); onChange(e.target.value); setQuery(e.target.value); }}
        onKeyDown={e => {
          if (e.key === 'Escape') { close(); return; }
          if (!items.length) return;
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setActive(i => e.key==='ArrowDown' ? (i+1)%items.length : (i<=0?items.length-1:i-1)); }
          if (e.key === 'Enter' && active >= 0) { e.preventDefault(); select(items[active]); }
        }} />
      {loading && <Loader2 aria-hidden className="absolute right-3 top-3 h-4 w-4 animate-spin text-muted-foreground" />}
    </div>
    {items.length > 0 && <ul id={listId} role="listbox" className="absolute z-50 mt-1 max-h-60 w-full overflow-auto rounded-lg border bg-popover shadow-lg">
      {items.map((item,i) => <li key={item.address+'-'+i} id={listId+'-'+i} role="option" aria-selected={active===i} className={cn('min-h-11 cursor-pointer px-3 py-3 text-sm hover:bg-accent',active===i&&'bg-accent')} onPointerDown={e=>e.preventDefault()} onClick={()=>select(item)}>{item.address}</li>)}
    </ul>}
    <p className="mt-1 text-xs text-muted-foreground" aria-live="polite">{message || copy('Suggestions IGN · saisie manuelle possible.', 'IGN suggestions · manual entry available.')}</p>
  </div>;
}
