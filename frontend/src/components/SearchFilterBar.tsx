import { useState, type FormEvent } from 'react';
import { EVENT_CATEGORIES } from '../data/showcaseEvents';
import type { EventSearchFilters } from '../types/api';
import { CustomSelect } from './CustomSelect';
import { SearchIcon } from './Icons';

interface SearchFilterBarProps {
  selectedCategory?: string;
  onCategoryChange?: (category: string) => void;
  onSearch: (filters: EventSearchFilters) => void;
  onReset: () => void;
  isSearching?: boolean;
}

const CATEGORY_OPTIONS = [
  { value: '', label: 'All Categories' },
  ...EVENT_CATEGORIES.map((cat) => ({ value: cat.id, label: cat.label })),
];

export function SearchFilterBar({
  selectedCategory,
  onCategoryChange,
  onSearch,
  onReset,
  isSearching = false,
}: SearchFilterBarProps) {
  const [name, setName] = useState('');
  const [venue, setVenue] = useState('');
  const [internalCategory, setInternalCategory] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);

  const category =
    selectedCategory !== undefined ? selectedCategory : internalCategory;

  const setCategory = (next: string) => {
    setInternalCategory(next);
    if (onCategoryChange) {
      onCategoryChange(next);
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    onSearch({
      name: name || undefined,
      venue: venue || undefined,
      category: category || undefined,
      min_price: minPrice || undefined,
      max_price: maxPrice || undefined,
      start_date: startDate ? new Date(startDate).toISOString() : undefined,
      end_date: endDate ? new Date(endDate).toISOString() : undefined,
    });
  };

  const handleClear = () => {
    setName('');
    setVenue('');
    setCategory('');
    setMinPrice('');
    setMaxPrice('');
    setStartDate('');
    setEndDate('');
    onReset();
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="animate-fade-up rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm"
    >
      <div className="grid gap-3 md:grid-cols-12">
        <div className="md:col-span-4">
          <label
            htmlFor="search-name"
            className="mb-1 block text-xs font-semibold text-slate-600"
          >
            Event Name
          </label>
          <div className="relative">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="search-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Search concerts, dance, games..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/80 py-2.5 pr-3 pl-10 text-sm text-slate-900 transition focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10 focus:outline-none"
            />
          </div>
        </div>

        <div className="md:col-span-3">
          <label
            htmlFor="search-venue"
            className="mb-1 block text-xs font-semibold text-slate-600"
          >
            Venue
          </label>
          <input
            id="search-venue"
            type="text"
            value={venue}
            onChange={(e) => setVenue(e.target.value)}
            placeholder="Arena, hall, stadium..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-2.5 text-sm text-slate-900 transition focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10 focus:outline-none"
          />
        </div>

        <div className="md:col-span-2">
          <CustomSelect
            id="search-category"
            label="Category"
            value={category}
            options={CATEGORY_OPTIONS}
            onChange={setCategory}
          />
        </div>

        <div className="flex items-end gap-2 md:col-span-3">
          <button
            type="submit"
            disabled={isSearching}
            className="animate-gradient-flow flex-1 rounded-xl bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 disabled:opacity-60"
          >
            {isSearching ? 'Searching...' : 'Search'}
          </button>
          <button
            type="button"
            onClick={() => setShowAdvanced((prev) => !prev)}
            className="rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
          >
            {showAdvanced ? 'Less' : 'Filters'}
          </button>
          <button
            type="button"
            onClick={handleClear}
            className="rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
          >
            Reset
          </button>
        </div>
      </div>

      {showAdvanced && (
        <div className="animate-fade-up mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label
              htmlFor="search-min-price"
              className="mb-1 block text-xs font-semibold text-slate-600"
            >
              Min Price ($)
            </label>
            <input
              id="search-min-price"
              type="number"
              min="0"
              step="0.01"
              value={minPrice}
              onChange={(e) => setMinPrice(e.target.value)}
              placeholder="0.00"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="search-max-price"
              className="mb-1 block text-xs font-semibold text-slate-600"
            >
              Max Price ($)
            </label>
            <input
              id="search-max-price"
              type="number"
              min="0"
              step="0.01"
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              placeholder="500.00"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="search-start-date"
              className="mb-1 block text-xs font-semibold text-slate-600"
            >
              From Date
            </label>
            <input
              id="search-start-date"
              type="datetime-local"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="search-end-date"
              className="mb-1 block text-xs font-semibold text-slate-600"
            >
              To Date
            </label>
            <input
              id="search-end-date"
              type="datetime-local"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
            />
          </div>
        </div>
      )}
    </form>
  );
}
