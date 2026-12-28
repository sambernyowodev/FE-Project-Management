import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Info } from 'lucide-react';
import {
  GENERAL_CATEGORY_META,
  SLA_RULE_MAP,
  SLA_RULES,
  SUPPORT_CATEGORY_OPTIONS,
} from '@/modules/support/constants';
import type { SupportCategory } from '@/modules/support/types';
import { cn } from '@/shared/lib/utils';

interface CategorySelectorProps {
  value: SupportCategory;
  onChange: (category: SupportCategory) => void;
  showLegacyOption?: boolean;
}

export function CategorySelector({
  value,
  onChange,
  showLegacyOption = false,
}: Readonly<CategorySelectorProps>) {
  const options = showLegacyOption
    ? [...SUPPORT_CATEGORY_OPTIONS, GENERAL_CATEGORY_META]
    : SUPPORT_CATEGORY_OPTIONS;

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-sm font-semibold text-on-background mb-1">
        Kategori Support Ticket
      </legend>
      <div className={cn('grid grid-cols-1 gap-3', showLegacyOption ? 'sm:grid-cols-2 lg:grid-cols-4' : 'sm:grid-cols-3')}>
        {options.map((opt) => {
          const isSelected = value === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => onChange(opt.value)}
              aria-pressed={isSelected}
              className={cn(
                'relative flex flex-col items-start gap-1.5 rounded-xl border p-4 text-left transition-all cursor-pointer',
                isSelected
                  ? opt.cardActiveClass
                  : 'border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low/60'
              )}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className={cn('px-2 py-0.5 rounded-full text-[11px] font-bold border uppercase', opt.badgeClass)}>
                  {opt.shortLabel}
                </span>
                {isSelected && (
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-primary text-on-primary">
                    <Check className="w-3 h-3" />
                  </span>
                )}
              </div>
              <span className="text-sm font-bold text-on-background">{opt.label}</span>
              <span className="text-xs text-secondary leading-relaxed">{opt.description}</span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

interface CreatableComboboxProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  suggestions: string[];
  placeholder?: string;
  required?: boolean;
  helperText?: string;
  showQuickChips?: boolean;
}

export function CreatableCombobox({
  id,
  label,
  value,
  onChange,
  suggestions,
  placeholder,
  required = false,
  helperText,
  showQuickChips = false,
}: Readonly<CreatableComboboxProps>) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const filtered = useMemo(() => {
    const query = value.trim().toLowerCase();
    if (!query) return suggestions;
    return suggestions.filter((s) => s.toLowerCase().includes(query));
  }, [suggestions, value]);

  const appendChipValue = (chip: string) => {
    const current = value.trim();
    if (!current) {
      onChange(chip);
      return;
    }
    const existing = current.split(',').map((part) => part.trim().toLowerCase());
    if (existing.includes(chip.toLowerCase())) return;
    onChange(`${current}, ${chip}`);
  };

  return (
    <div className="flex flex-col gap-1.5" ref={containerRef}>
      <label htmlFor={id} className="text-sm font-semibold text-on-background">
        {label}
        {required ? ' *' : ''}
      </label>
      <div className="relative">
        <input
          id={id}
          type="text"
          required={required}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onFocus={() => setIsOpen(true)}
          placeholder={placeholder}
          autoComplete="off"
          className="w-full px-4 py-2.5 pr-9 border border-outline-variant rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-background"
        />
        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          aria-label={`Tampilkan pilihan ${label}`}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-secondary hover:text-on-background cursor-pointer"
        >
          <ChevronDown className="w-4 h-4" />
        </button>

        {isOpen && filtered.length > 0 && (
          <div className="absolute z-40 left-0 right-0 mt-1 max-h-52 overflow-y-auto bg-surface-container-lowest border border-outline-variant rounded-lg shadow-lg p-1 flex flex-col gap-0.5">
            {filtered.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => {
                  onChange(item);
                  setIsOpen(false);
                }}
                className={cn(
                  'w-full px-3 py-2 text-left text-xs rounded-md transition-colors cursor-pointer hover:bg-surface-container-low',
                  value === item && 'bg-primary/10 text-primary font-semibold'
                )}
              >
                {item}
              </button>
            ))}
          </div>
        )}
      </div>

      {showQuickChips && suggestions.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-0.5">
          {suggestions.slice(0, 8).map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => appendChipValue(chip)}
              className="px-2 py-0.5 rounded-full text-[11px] font-medium border border-outline-variant bg-surface-container-low/60 text-secondary hover:border-primary/40 hover:text-primary transition-colors cursor-pointer"
            >
              + {chip}
            </button>
          ))}
        </div>
      )}

      {helperText && <span className="text-[11px] text-secondary">{helperText}</span>}
    </div>
  );
}

interface AppOption {
  id: string;
  name: string;
}

interface SearchableAppSelectorProps {
  projectId: string;
  newProjectName: string;
  apps: AppOption[];
  onSelect: (value: string) => void;
  onNewNameChange: (name: string) => void;
  label?: string;
}

export function SearchableAppSelector({
  projectId,
  newProjectName,
  apps,
  onSelect,
  onNewNameChange,
  label = 'App / Modul (Nama Aplikasi)',
}: Readonly<SearchableAppSelectorProps>) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const filteredApps = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return apps;
    return apps.filter((p) => p.name.toLowerCase().includes(query));
  }, [apps, searchQuery]);

  const selectedLabel = useMemo(() => {
    if (projectId === 'new') return '+ Tambah Aplikasi Baru';
    if (!projectId || projectId === 'none') return '-- Tanpa Aplikasi --';
    const found = apps.find((p) => String(p.id) === projectId);
    return found ? found.name : '-- Tanpa Aplikasi --';
  }, [apps, projectId]);

  const hasSelectedApp = Boolean(projectId && projectId !== 'none');

  return (
    <div className="flex flex-col gap-2" ref={containerRef}>
      <label htmlFor="support-app-selector" className="text-sm font-semibold text-on-background">
        {label}
      </label>
      <div className="relative">
        <button
          id="support-app-selector"
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          className="w-full px-4 py-2.5 border border-outline-variant rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-background font-semibold text-left flex justify-between items-center cursor-pointer"
        >
          <span className={hasSelectedApp ? 'text-on-background' : 'text-secondary'}>
            {selectedLabel}
          </span>
          <ChevronDown className="w-4 h-4 text-secondary shrink-0" />
        </button>

        {isOpen && (
          <div className="absolute z-50 left-0 right-0 mt-1 bg-surface-container-lowest border border-outline-variant rounded-lg shadow-lg flex flex-col p-2 gap-2 max-h-80">
            <input
              type="text"
              placeholder="Cari Aplikasi..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full px-3 py-1.5 border border-outline-variant rounded-md text-sm focus:outline-none focus:ring-1 focus:ring-primary bg-background"
              autoFocus
            />
            <div className="overflow-y-auto flex flex-col max-h-48 gap-1">
              <button
                type="button"
                onClick={() => {
                  onSelect('none');
                  setIsOpen(false);
                  setSearchQuery('');
                }}
                className={cn(
                  'w-full px-3 py-2 text-left text-sm hover:bg-surface-container-low rounded transition-colors cursor-pointer text-secondary italic',
                  (projectId === 'none' || !projectId) && 'bg-surface-container-high font-bold'
                )}
              >
                -- Tanpa Aplikasi --
              </button>
              {filteredApps.length > 0 ? (
                filteredApps.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      onSelect(String(p.id));
                      setIsOpen(false);
                      setSearchQuery('');
                    }}
                    className={cn(
                      'w-full px-3 py-2 text-left text-sm hover:bg-surface-container-low rounded transition-colors cursor-pointer',
                      projectId === String(p.id) && 'bg-surface-container-high font-bold'
                    )}
                  >
                    {p.name}
                  </button>
                ))
              ) : (
                <div className="px-3 py-2 text-xs text-secondary text-center">
                  Tidak ditemukan aplikasi
                </div>
              )}

              <div className="border-t border-outline-variant/60 my-1" />

              <button
                type="button"
                onClick={() => {
                  onSelect('new');
                  setIsOpen(false);
                  setSearchQuery('');
                }}
                className={cn(
                  'w-full px-3 py-2 text-left text-sm hover:bg-surface-container-low text-primary font-bold rounded transition-colors cursor-pointer',
                  projectId === 'new' && 'bg-surface-container-high'
                )}
              >
                + Tambah Aplikasi Baru
              </button>
            </div>
          </div>
        )}
      </div>

      {projectId === 'new' && (
        <div className="flex flex-col gap-1.5 pt-1">
          <label htmlFor="newProjectName" className="text-sm font-semibold text-on-background">
            Nama Aplikasi Baru *
          </label>
          <input
            id="newProjectName"
            name="newProjectName"
            type="text"
            required
            value={newProjectName}
            onChange={(e) => onNewNameChange(e.target.value)}
            className="w-full px-4 py-2.5 border border-outline-variant rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-background"
            placeholder="e.g. Aplikasi HRIS"
          />
        </div>
      )}
    </div>
  );
}

interface SeveritySlaPickerProps {
  value: string;
  onChange: (value: string) => void;
  id?: string;
  label?: string;
}

export function SeveritySlaPicker({
  value,
  onChange,
  id = 'severity',
  label = 'Severity',
}: Readonly<SeveritySlaPickerProps>) {
  const activeRule = value ? SLA_RULE_MAP[value.toLowerCase()] : undefined;

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm font-semibold text-on-background">
        {label}
      </label>
      <select
        id={id}
        name={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full px-4 py-2.5 border border-outline-variant rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-background font-semibold"
      >
        <option value="">-- Pilih Severity --</option>
        {SLA_RULES.map((rule) => (
          <option key={rule.severity} value={rule.severity}>
            {rule.severity}
          </option>
        ))}
      </select>

      {activeRule && (
        <div className={cn('flex items-start gap-2 rounded-lg border px-3 py-2 text-[11px]', activeRule.badgeClass)}>
          <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <div className="leading-snug">
            <span className="font-bold">Target SLA: </span>
            <span>
              Response {activeRule.responseTarget} • Resolution {activeRule.resolutionTarget} • Fixing{' '}
              {activeRule.fixingTarget}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
