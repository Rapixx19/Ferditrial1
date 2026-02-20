'use client';

import { useState, useEffect } from 'react';
import { PageWrapper } from '@/components/layout';
import { FloorPlanEditor } from '@/components/floor-plan';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/lib/hooks/use-auth';
import { toast } from '@/lib/hooks/use-toast';
import type { FloorPlan } from '@/types/floor-plan';
import { createFloorPlan } from '@/types/floor-plan';

// Icons
function TableIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <rect width="18" height="18" x="3" y="3" rx="2" ry="2" />
      <line x1="3" x2="21" y1="9" y2="9" />
      <line x1="9" x2="9" y1="3" y2="21" />
    </svg>
  );
}

function RefreshIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" />
      <path d="M21 3v5h-5" />
    </svg>
  );
}

// Local storage key for floor plan
const FLOOR_PLAN_STORAGE_KEY = 'vecterai_floor_plan';

export default function TablesPage() {
  const { user: _user, tenant } = useAuth();
  const [floorPlan, setFloorPlan] = useState<FloorPlan | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Load floor plan from local storage (would be API in production)
  useEffect(() => {
    const loadFloorPlan = () => {
      try {
        const stored = localStorage.getItem(FLOOR_PLAN_STORAGE_KEY);
        if (stored) {
          const parsed = JSON.parse(stored);
          setFloorPlan(parsed);
        } else {
          // Create default floor plan
          const defaultPlan = createFloorPlan(tenant?.id || 'default');
          setFloorPlan(defaultPlan);
        }
      } catch (error) {
        console.error('Failed to load floor plan:', error);
        const defaultPlan = createFloorPlan(tenant?.id || 'default');
        setFloorPlan(defaultPlan);
      } finally {
        setIsLoading(false);
      }
    };

    loadFloorPlan();
  }, [tenant?.id]);

  // Save floor plan to local storage (would be API in production)
  const handleSave = async (updatedFloorPlan: FloorPlan) => {
    try {
      localStorage.setItem(FLOOR_PLAN_STORAGE_KEY, JSON.stringify(updatedFloorPlan));
      setFloorPlan(updatedFloorPlan);
      toast.success('Floor plan saved');
    } catch (error) {
      console.error('Failed to save floor plan:', error);
      toast.error('Failed to save floor plan');
      throw error;
    }
  };

  // Reset floor plan
  const handleReset = () => {
    if (!confirm('Are you sure you want to reset the floor plan? All tables will be removed.')) {
      return;
    }

    const defaultPlan = createFloorPlan(tenant?.id || 'default');
    localStorage.setItem(FLOOR_PLAN_STORAGE_KEY, JSON.stringify(defaultPlan));
    setFloorPlan(defaultPlan);
    toast.success('Floor plan reset');
  };

  if (isLoading) {
    return (
      <PageWrapper>
        <div className="h-full flex items-center justify-center">
          <div className="text-center">
            <RefreshIcon className="w-8 h-8 animate-spin text-primary mx-auto mb-4" />
            <p className="text-sm text-gray-500 dark:text-gray-400">Loading floor plan...</p>
          </div>
        </div>
      </PageWrapper>
    );
  }

  return (
    <PageWrapper>
      <div className="h-full flex flex-col -mx-4 md:-mx-6 lg:-mx-8 -my-4 md:-my-6">
        {/* Header */}
        <div className="flex items-center justify-between px-4 md:px-6 py-4 bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
              <TableIcon className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-gray-900 dark:text-white">Table Layout</h1>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Design your restaurant floor plan
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={handleReset}>
              Reset
            </Button>
          </div>
        </div>

        {/* Floor Plan Editor */}
        <div className="flex-1 overflow-hidden">
          {floorPlan && (
            <FloorPlanEditor
              initialFloorPlan={floorPlan}
              tenantId={tenant?.id || 'default'}
              onSave={handleSave}
            />
          )}
        </div>
      </div>
    </PageWrapper>
  );
}
