'use client';

import { useCallback, useEffect, useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { Command } from 'cmdk';
import { motion, AnimatePresence } from 'framer-motion';

// Custom event for opening the command palette from anywhere
export const OPEN_COMMAND_PALETTE_EVENT = 'openCommandPalette';

export function openCommandPalette() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(OPEN_COMMAND_PALETTE_EVENT));
  }
}

interface CommandItem {
  id: string;
  label: string;
  shortcut?: string[];
  icon?: React.ReactNode;
  onSelect: () => void;
  group: 'navigation' | 'actions';
  keywords?: string[];
}

const navigationIcon = (
  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
    <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5 21 12m0 0-7.5 7.5M21 12H3" />
  </svg>
);

const actionIcon = (
  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
    <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
  </svg>
);

// Fuzzy matching function with typo tolerance
function fuzzyMatch(text: string, query: string): { matches: boolean; score: number; indices: number[] } {
  const textLower = text.toLowerCase();
  const queryLower = query.toLowerCase();

  if (!query) return { matches: true, score: 1, indices: [] };
  if (textLower === queryLower) return { matches: true, score: 1, indices: Array.from({ length: text.length }, (_, i) => i) };
  if (textLower.includes(queryLower)) {
    const startIndex = textLower.indexOf(queryLower);
    return {
      matches: true,
      score: 0.9,
      indices: Array.from({ length: queryLower.length }, (_, i) => startIndex + i)
    };
  }

  // Fuzzy matching with character skipping
  const indices: number[] = [];
  let queryIndex = 0;
  let lastMatchIndex = -1;
  let score = 0;

  for (let i = 0; i < textLower.length && queryIndex < queryLower.length; i++) {
    if (textLower[i] === queryLower[queryIndex]) {
      indices.push(i);
      // Consecutive matches score higher
      if (lastMatchIndex === i - 1) {
        score += 0.2;
      }
      // Matches at word boundaries score higher
      if (i === 0 || textLower[i - 1] === ' ') {
        score += 0.15;
      }
      score += 0.1;
      lastMatchIndex = i;
      queryIndex++;
    }
  }

  const matches = queryIndex === queryLower.length;
  // Penalize long gaps between matches
  if (matches && indices.length > 1) {
    const totalGap = indices[indices.length - 1] - indices[0] - indices.length + 1;
    score -= totalGap * 0.02;
  }

  return { matches, score: Math.max(0, score), indices };
}

// Highlight matched characters in text
function HighlightedText({ text, indices }: { text: string; indices: number[] }) {
  if (indices.length === 0) return <>{text}</>;

  const indexSet = new Set(indices);
  const result: React.ReactNode[] = [];
  let currentGroup: { isHighlight: boolean; chars: string } = { isHighlight: false, chars: '' };

  for (let i = 0; i < text.length; i++) {
    const isHighlight = indexSet.has(i);
    if (currentGroup.chars === '' || currentGroup.isHighlight === isHighlight) {
      currentGroup.isHighlight = isHighlight;
      currentGroup.chars += text[i];
    } else {
      result.push(
        currentGroup.isHighlight ? (
          <span key={result.length} className="text-primary font-semibold bg-primary/10 rounded px-0.5">
            {currentGroup.chars}
          </span>
        ) : (
          <span key={result.length}>{currentGroup.chars}</span>
        )
      );
      currentGroup = { isHighlight, chars: text[i] };
    }
  }

  // Push the last group
  if (currentGroup.chars) {
    result.push(
      currentGroup.isHighlight ? (
        <span key={result.length} className="text-primary font-semibold bg-primary/10 rounded px-0.5">
          {currentGroup.chars}
        </span>
      ) : (
        <span key={result.length}>{currentGroup.chars}</span>
      )
    );
  }

  return <>{result}</>;
}

export function CommandPalette() {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const router = useRouter();

  const open = useCallback(() => setIsOpen(true), []);
  const close = useCallback(() => {
    setIsOpen(false);
    setSearch('');
  }, []);
  const toggle = useCallback(() => setIsOpen((prev) => !prev), []);

  // Toggle command palette with Cmd+K or Ctrl+K
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        toggle();
      }
      // Close on Escape
      if (e.key === 'Escape') {
        close();
      }
    };

    document.addEventListener('keydown', down);
    return () => document.removeEventListener('keydown', down);
  }, [toggle, close]);

  // Listen for custom open event
  useEffect(() => {
    const handleOpen = () => open();
    window.addEventListener(OPEN_COMMAND_PALETTE_EVENT, handleOpen);
    return () => window.removeEventListener(OPEN_COMMAND_PALETTE_EVENT, handleOpen);
  }, [open]);

  const navigate = useCallback((path: string) => {
    router.push(path);
    close();
  }, [router, close]);

  const commands: CommandItem[] = useMemo(() => [
    // Navigation
    { id: 'dashboard', label: 'Dashboard', shortcut: ['G', 'D'], icon: navigationIcon, onSelect: () => navigate('/dashboard'), group: 'navigation', keywords: ['home', 'main', 'overview'] },
    { id: 'appointments', label: 'Appointments', shortcut: ['G', 'A'], icon: navigationIcon, onSelect: () => navigate('/appointments'), group: 'navigation', keywords: ['booking', 'schedule', 'calendar', 'appt', 'meeting'] },
    { id: 'customers', label: 'Customers', shortcut: ['G', 'C'], icon: navigationIcon, onSelect: () => navigate('/customers'), group: 'navigation', keywords: ['clients', 'users', 'people', 'contacts'] },
    { id: 'leads', label: 'Leads', shortcut: ['G', 'L'], icon: navigationIcon, onSelect: () => navigate('/leads'), group: 'navigation', keywords: ['prospects', 'potential', 'pipeline', 'sales'] },
    { id: 'calls', label: 'Calls', icon: navigationIcon, onSelect: () => navigate('/calls'), group: 'navigation', keywords: ['phone', 'voice', 'conversations', 'recordings'] },
    { id: 'messages', label: 'Messages', shortcut: ['G', 'M'], icon: navigationIcon, onSelect: () => navigate('/messages'), group: 'navigation', keywords: ['chat', 'sms', 'text', 'inbox', 'communication'] },
    { id: 'orders', label: 'Orders', icon: navigationIcon, onSelect: () => navigate('/orders'), group: 'navigation', keywords: ['purchases', 'transactions', 'sales'] },
    { id: 'analytics', label: 'Analytics', icon: navigationIcon, onSelect: () => navigate('/analytics'), group: 'navigation', keywords: ['stats', 'reports', 'metrics', 'data', 'insights'] },
    { id: 'settings', label: 'Settings', icon: navigationIcon, onSelect: () => navigate('/settings'), group: 'navigation', keywords: ['preferences', 'config', 'options', 'account'] },

    // Quick Actions
    { id: 'new-appointment', label: 'New Appointment', shortcut: ['N', 'A'], icon: actionIcon, onSelect: () => navigate('/appointments?action=new'), group: 'actions', keywords: ['booking', 'schedule', 'create', 'add'] },
    { id: 'add-customer', label: 'Add Customer', shortcut: ['N', 'C'], icon: actionIcon, onSelect: () => navigate('/customers?action=new'), group: 'actions', keywords: ['new client', 'create', 'add'] },
    { id: 'add-lead', label: 'Add Lead', shortcut: ['N', 'L'], icon: actionIcon, onSelect: () => navigate('/leads?action=new'), group: 'actions', keywords: ['new prospect', 'create', 'add'] },
  ], [navigate]);

  // Filter and score commands based on search
  const filteredCommands = useMemo(() => {
    if (!search) return commands.map(cmd => ({ ...cmd, score: 1, indices: [] }));

    return commands
      .map(cmd => {
        // Check label match
        const labelMatch = fuzzyMatch(cmd.label, search);

        // Check keyword matches
        let bestKeywordMatch = { matches: false, score: 0, indices: [] as number[] };
        for (const keyword of cmd.keywords || []) {
          const match = fuzzyMatch(keyword, search);
          if (match.matches && match.score > bestKeywordMatch.score) {
            bestKeywordMatch = match;
          }
        }

        // Use the best match
        const matches = labelMatch.matches || bestKeywordMatch.matches;
        const score = Math.max(labelMatch.score, bestKeywordMatch.score * 0.8);

        return {
          ...cmd,
          matches,
          score,
          indices: labelMatch.matches ? labelMatch.indices : [],
        };
      })
      .filter(cmd => cmd.matches)
      .sort((a, b) => b.score - a.score);
  }, [commands, search]);

  const navigationCommands = filteredCommands.filter(cmd => cmd.group === 'navigation');
  const actionCommands = filteredCommands.filter(cmd => cmd.group === 'actions');

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 bg-black/50 z-50"
            onClick={close}
            aria-hidden="true"
          />

          {/* Command Palette */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.15, ease: 'easeOut' }}
            className="fixed top-[20%] left-1/2 -translate-x-1/2 w-full max-w-lg z-50 px-4"
          >
            <Command
              className="bg-white dark:bg-gray-900 rounded-xl shadow-2xl border border-gray-200 dark:border-gray-700 overflow-hidden"
              loop
              shouldFilter={false}
            >
              {/* Search Input */}
              <div className="flex items-center gap-3 px-4 py-3 border-b border-gray-200 dark:border-gray-700">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                  strokeWidth={1.5}
                  stroke="currentColor"
                  className="w-5 h-5 text-gray-400"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z"
                  />
                </svg>
                <Command.Input
                  placeholder="Search commands..."
                  className="flex-1 bg-transparent text-gray-900 dark:text-gray-100 placeholder-gray-400 focus:outline-none text-base"
                  autoFocus
                  value={search}
                  onValueChange={setSearch}
                />
                {search && (
                  <button
                    onClick={() => setSearch('')}
                    className="p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 rounded transition-colors"
                    aria-label="Clear search"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
                    </svg>
                  </button>
                )}
                <kbd className="hidden sm:inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-gray-400 bg-gray-100 dark:bg-gray-800 rounded">
                  ESC
                </kbd>
              </div>

              {/* Command List */}
              <Command.List className="max-h-80 overflow-y-auto p-2">
                {filteredCommands.length === 0 && (
                  <Command.Empty className="py-6 text-center text-sm text-gray-500 dark:text-gray-400">
                    No results found for &quot;{search}&quot;
                  </Command.Empty>
                )}

                {/* Navigation Group */}
                {navigationCommands.length > 0 && (
                  <Command.Group heading="Navigation">
                    <div className="px-2 py-1.5 text-xs font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wider">
                      Navigation
                    </div>
                    {navigationCommands.map((command) => (
                      <Command.Item
                        key={command.id}
                        value={command.id}
                        onSelect={command.onSelect}
                        className="flex items-center gap-3 px-3 py-2.5 rounded-lg cursor-pointer text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 data-[selected=true]:bg-primary/10 data-[selected=true]:text-primary transition-colors"
                      >
                        <span className="text-gray-400 dark:text-gray-500">{command.icon}</span>
                        <span className="flex-1">
                          <HighlightedText text={command.label} indices={command.indices} />
                        </span>
                        {command.shortcut && (
                          <div className="flex items-center gap-1">
                            {command.shortcut.map((key, index) => (
                              <kbd
                                key={index}
                                className="px-1.5 py-0.5 text-xs font-medium text-gray-400 bg-gray-100 dark:bg-gray-800 rounded"
                              >
                                {key}
                              </kbd>
                            ))}
                          </div>
                        )}
                      </Command.Item>
                    ))}
                  </Command.Group>
                )}

                {/* Actions Group */}
                {actionCommands.length > 0 && (
                  <Command.Group heading="Actions" className="mt-2">
                    <div className="px-2 py-1.5 text-xs font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wider">
                      Actions
                    </div>
                    {actionCommands.map((command) => (
                      <Command.Item
                        key={command.id}
                        value={command.id}
                        onSelect={command.onSelect}
                        className="flex items-center gap-3 px-3 py-2.5 rounded-lg cursor-pointer text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 data-[selected=true]:bg-primary/10 data-[selected=true]:text-primary transition-colors"
                      >
                        <span className="text-gray-400 dark:text-gray-500">{command.icon}</span>
                        <span className="flex-1">
                          <HighlightedText text={command.label} indices={command.indices} />
                        </span>
                        {command.shortcut && (
                          <div className="flex items-center gap-1">
                            {command.shortcut.map((key, index) => (
                              <kbd
                                key={index}
                                className="px-1.5 py-0.5 text-xs font-medium text-gray-400 bg-gray-100 dark:bg-gray-800 rounded"
                              >
                                {key}
                              </kbd>
                            ))}
                          </div>
                        )}
                      </Command.Item>
                    ))}
                  </Command.Group>
                )}
              </Command.List>

              {/* Footer */}
              <div className="flex items-center justify-between px-4 py-2.5 border-t border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50">
                <div className="flex items-center gap-4 text-xs text-gray-400 dark:text-gray-500">
                  <span className="flex items-center gap-1.5">
                    <kbd className="px-1.5 py-0.5 bg-gray-200 dark:bg-gray-700 rounded text-gray-500 dark:text-gray-400">↑↓</kbd>
                    <span>Navigate</span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    <kbd className="px-1.5 py-0.5 bg-gray-200 dark:bg-gray-700 rounded text-gray-500 dark:text-gray-400">↵</kbd>
                    <span>Select</span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    <kbd className="px-1.5 py-0.5 bg-gray-200 dark:bg-gray-700 rounded text-gray-500 dark:text-gray-400">Esc</kbd>
                    <span>Close</span>
                  </span>
                </div>
              </div>
            </Command>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

export default CommandPalette;
