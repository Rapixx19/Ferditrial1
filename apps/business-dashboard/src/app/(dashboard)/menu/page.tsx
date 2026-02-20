'use client';

import { useState, useMemo } from 'react';
import { PageWrapper } from '@/components/layout';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { MenuItemForm } from '@/components/menu/menu-item-form';
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog';
import { useMenuItems, useMenuCategories } from '@/lib/hooks/use-menu-items';
import { toast } from '@/lib/hooks/use-toast';
import type { MenuItem, CreateMenuItemInput, UpdateMenuItemInput } from '@vecterai/shared-types';

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(amount);
}

export default function MenuPage() {
  // State
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [showUnavailable, setShowUnavailable] = useState(false);
  const [filterVegetarian, setFilterVegetarian] = useState(false);
  const [filterVegan, setFilterVegan] = useState(false);
  const [filterGlutenFree, setFilterGlutenFree] = useState(false);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [deleteItemId, setDeleteItemId] = useState<string | null>(null);

  // Hooks
  const {
    items,
    total,
    page,
    totalPages,
    isLoading,
    isMutating,
    error,
    updateFilters,
    createMenuItem,
    updateMenuItem,
    toggleAvailability,
    deleteMenuItem,
    refresh,
  } = useMenuItems({
    page: 1,
    limit: 50,
    isAvailable: showUnavailable ? undefined : true,
    category: categoryFilter || undefined,
  });

  const { categories } = useMenuCategories();

  // Filter items by search query and dietary preferences
  const filteredItems = useMemo(() => {
    let result = items;

    // Apply search filter
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      result = result.filter((item: MenuItem) => {
        return (
          item.name.toLowerCase().includes(query) ||
          item.description?.toLowerCase().includes(query) ||
          item.category?.toLowerCase().includes(query)
        );
      });
    }

    // Apply dietary filters
    if (filterVegetarian) {
      result = result.filter((item: MenuItem) => item.isVegetarian);
    }
    if (filterVegan) {
      result = result.filter((item: MenuItem) => item.isVegan);
    }
    if (filterGlutenFree) {
      result = result.filter((item: MenuItem) => item.isGlutenFree);
    }

    return result;
  }, [items, searchQuery, filterVegetarian, filterVegan, filterGlutenFree]);

  // Group items by category
  const groupedItems = useMemo(() => {
    const groups: Record<string, MenuItem[]> = {};
    filteredItems.forEach((item: MenuItem) => {
      const cat = item.category || 'Uncategorized';
      if (!groups[cat]) groups[cat] = [];
      groups[cat].push(item);
    });
    // Sort categories alphabetically, but put 'Uncategorized' last
    return Object.entries(groups).sort(([a], [b]) => {
      if (a === 'Uncategorized') return 1;
      if (b === 'Uncategorized') return -1;
      return a.localeCompare(b);
    });
  }, [filteredItems]);

  // Handlers
  const handleCreate = async (data: CreateMenuItemInput) => {
    try {
      await createMenuItem(data);
      toast.success('Menu item created');
      setIsFormOpen(false);
    } catch {
      toast.error('Failed to create menu item');
    }
  };

  const handleUpdate = async (data: UpdateMenuItemInput) => {
    if (!editingItem) return;
    try {
      await updateMenuItem(editingItem.id, data);
      toast.success('Menu item updated');
      setEditingItem(null);
    } catch {
      toast.error('Failed to update menu item');
    }
  };

  const handleSubmit = async (data: CreateMenuItemInput | UpdateMenuItemInput) => {
    if (editingItem) {
      await handleUpdate(data as UpdateMenuItemInput);
    } else {
      await handleCreate(data as CreateMenuItemInput);
    }
  };

  const handleToggleAvailability = async (item: MenuItem) => {
    try {
      await toggleAvailability(item.id, !item.isAvailable);
      toast.success(item.isAvailable ? 'Item marked as unavailable' : 'Item marked as available');
    } catch {
      toast.error('Failed to update availability');
    }
  };

  // 86 handler - restaurant term for "out of stock"
  const handle86 = async (item: MenuItem) => {
    try {
      const is86d = (item as MenuItem & { is86d?: boolean }).is86d;
      await updateMenuItem(item.id, { is86d: !is86d } as UpdateMenuItemInput);
      toast.success(is86d ? 'Item back on menu' : "Item 86'd (out of stock)");
    } catch {
      toast.error('Failed to update item');
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteItemId) return;
    try {
      await deleteMenuItem(deleteItemId);
      toast.success('Menu item deleted');
    } catch {
      toast.error('Failed to delete menu item');
    } finally {
      setDeleteItemId(null);
    }
  };

  // Category options for filter
  const categoryOptions = [
    { value: '', label: 'All Categories' },
    ...categories.map((c) => ({ value: c, label: c })),
  ];

  return (
    <PageWrapper>
      <div className="space-y-6">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Menu</h1>
            <p className="mt-1 text-sm text-gray-500">
              {total} item{total !== 1 ? 's' : ''} &middot; {categories.length} categor
              {categories.length !== 1 ? 'ies' : 'y'}
            </p>
          </div>
          <Button variant="primary" onClick={() => setIsFormOpen(true)}>
            <svg
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth={1.5}
              stroke="currentColor"
              className="w-4 h-4"
              aria-hidden="true"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
            </svg>
            Add Item
          </Button>
        </div>

        {/* Filter Bar */}
        <div className="bg-white border border-gray-200 rounded-lg p-4">
          <div className="flex flex-col lg:flex-row lg:items-center gap-4">
            {/* Search */}
            <div className="flex-1 max-w-sm">
              <Input
                placeholder="Search menu items..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                leftIcon={
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                    strokeWidth={1.5}
                    stroke="currentColor"
                    className="w-4 h-4"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z"
                    />
                  </svg>
                }
              />
            </div>

            {/* Category Filter */}
            <div className="w-44">
              <Select
                options={categoryOptions}
                value={categoryFilter}
                onChange={(value) => {
                  setCategoryFilter(value);
                  updateFilters({ category: value || undefined });
                }}
              />
            </div>

            {/* Show Unavailable Toggle */}
            <label className="flex items-center gap-2 text-sm text-gray-600">
              <Switch
                checked={showUnavailable}
                onChange={(checked) => {
                  setShowUnavailable(checked);
                  updateFilters({ isAvailable: checked ? undefined : true });
                }}
              />
              Show unavailable
            </label>

            {/* Dietary Filters */}
            <div className="flex flex-wrap items-center gap-4 lg:border-l lg:pl-4">
              <label
                htmlFor="filter-vegetarian"
                className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer"
              >
                <input
                  id="filter-vegetarian"
                  type="checkbox"
                  checked={filterVegetarian}
                  onChange={(e) => setFilterVegetarian(e.target.checked)}
                  className="rounded border-gray-300 text-green-600 focus:ring-green-500"
                />
                <span className="inline-flex items-center gap-1">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    fill="currentColor"
                    className="w-4 h-4 text-green-600"
                    aria-hidden="true"
                  >
                    <path d="M12 2C9.5 2 7.5 4 7.5 6.5c0 1.5.7 2.8 1.8 3.7-.5 1.8-1.3 4.3-1.3 5.3 0 2.5 2 4.5 4 4.5s4-2 4-4.5c0-1-.8-3.5-1.3-5.3 1.1-.9 1.8-2.2 1.8-3.7C16.5 4 14.5 2 12 2z" />
                  </svg>
                  Vegetarian
                </span>
              </label>
              <label
                htmlFor="filter-vegan"
                className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer"
              >
                <input
                  id="filter-vegan"
                  type="checkbox"
                  checked={filterVegan}
                  onChange={(e) => setFilterVegan(e.target.checked)}
                  className="rounded border-gray-300 text-green-700 focus:ring-green-600"
                />
                <span
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-green-700 text-white text-xs font-bold rounded"
                  aria-hidden="true"
                >
                  V
                </span>
                Vegan
              </label>
              <label
                htmlFor="filter-gluten-free"
                className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer"
              >
                <input
                  id="filter-gluten-free"
                  type="checkbox"
                  checked={filterGlutenFree}
                  onChange={(e) => setFilterGlutenFree(e.target.checked)}
                  className="rounded border-gray-300 text-amber-600 focus:ring-amber-500"
                />
                <span
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-amber-500 text-white text-xs font-bold rounded"
                  aria-hidden="true"
                >
                  GF
                </span>
                Gluten-Free
              </label>
            </div>

            {/* Refresh */}
            <Button
              variant="outline"
              onClick={() => refresh()}
              disabled={isLoading}
              aria-label="Refresh menu items"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={1.5}
                stroke="currentColor"
                className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99"
                />
              </svg>
            </Button>
          </div>
        </div>

        {/* Error State */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4">
            <p className="text-sm text-red-700">Failed to load menu items. Please try again.</p>
          </div>
        )}

        {/* Loading State */}
        {isLoading && (
          <div className="bg-white border border-gray-200 rounded-lg p-12">
            <div className="flex flex-col items-center justify-center">
              <svg
                className="animate-spin h-8 w-8 text-primary mb-4"
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                />
              </svg>
              <p className="text-sm text-gray-500">Loading menu items...</p>
            </div>
          </div>
        )}

        {/* Empty State */}
        {!isLoading && !error && filteredItems.length === 0 && (
          <div className="bg-white border border-gray-200 rounded-lg p-12">
            <div className="flex flex-col items-center justify-center text-center">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={1}
                stroke="currentColor"
                className="w-16 h-16 text-gray-300 mb-4"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5"
                />
              </svg>
              <h3 className="text-lg font-medium text-gray-900 mb-1">No menu items found</h3>
              <p className="text-sm text-gray-500 mb-4">
                {searchQuery
                  ? 'Try adjusting your search or filters.'
                  : 'Get started by adding your first menu item.'}
              </p>
              {!searchQuery && (
                <Button variant="primary" onClick={() => setIsFormOpen(true)}>
                  Add Menu Item
                </Button>
              )}
            </div>
          </div>
        )}

        {/* Menu Items Grid (grouped by category) */}
        {!isLoading && !error && groupedItems.length > 0 && (
          <div className="space-y-8">
            {groupedItems.map(([category, categoryItems]) => (
              <div key={category}>
                <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                  {category}
                  <span className="text-sm font-normal text-gray-500">
                    ({categoryItems.length} item{categoryItems.length !== 1 ? 's' : ''})
                  </span>
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {categoryItems.map((item: MenuItem) => (
                    <div
                      key={item.id}
                      className={`bg-white dark:bg-gray-800 border rounded-lg overflow-hidden hover:shadow-md transition-shadow ${
                        !item.isAvailable ? 'opacity-60' : ''
                      } ${(item as MenuItem & { is86d?: boolean }).is86d ? 'opacity-50 border-red-300 dark:border-red-700 bg-red-50 dark:bg-red-900/10' : ''}`}
                    >
                      {/* Item Image */}
                      {item.imageUrl && (
                        <div className="h-32 bg-gray-100 overflow-hidden">
                          <img
                            src={item.imageUrl}
                            alt={item.name}
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              // Hide broken image and show placeholder
                              const target = e.target as HTMLImageElement;
                              target.style.display = 'none';
                              const parent = target.parentElement;
                              if (parent) {
                                parent.classList.add('flex', 'items-center', 'justify-center');
                                parent.innerHTML =
                                  '<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1" stroke="currentColor" class="w-8 h-8 text-gray-300"><path stroke-linecap="round" stroke-linejoin="round" d="m2.25 15.75 5.159-5.159a2.25 2.25 0 0 1 3.182 0l5.159 5.159m-1.5-1.5 1.409-1.409a2.25 2.25 0 0 1 3.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 0 0 1.5-1.5V6a1.5 1.5 0 0 0-1.5-1.5H3.75A1.5 1.5 0 0 0 2.25 6v12a1.5 1.5 0 0 0 1.5 1.5Zm10.5-11.25h.008v.008h-.008V8.25Zm.375 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Z" /></svg>';
                              }
                            }}
                          />
                        </div>
                      )}

                      {/* Item Content */}
                      <div className="p-4">
                        <div className="flex items-start justify-between mb-2">
                          <div className="flex-1">
                            <h3 className="font-medium text-gray-900">{item.name}</h3>
                            {item.description && (
                              <p className="text-sm text-gray-500 line-clamp-2 mt-1">
                                {item.description}
                              </p>
                            )}
                          </div>
                          <span className="font-semibold text-gray-900 ml-2">
                            {formatCurrency(item.price)}
                          </span>
                        </div>

                        {/* Dietary Icons */}
                        <div className="flex flex-wrap gap-1 mb-2">
                          {item.isVegetarian && (
                            <span
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-green-100 text-green-700 text-xs font-medium rounded"
                              title="Vegetarian"
                            >
                              <svg
                                xmlns="http://www.w3.org/2000/svg"
                                viewBox="0 0 24 24"
                                fill="currentColor"
                                className="w-3 h-3"
                              >
                                <path d="M12 2C9.5 2 7.5 4 7.5 6.5c0 1.5.7 2.8 1.8 3.7-.5 1.8-1.3 4.3-1.3 5.3 0 2.5 2 4.5 4 4.5s4-2 4-4.5c0-1-.8-3.5-1.3-5.3 1.1-.9 1.8-2.2 1.8-3.7C16.5 4 14.5 2 12 2z" />
                              </svg>
                              Vegetarian
                            </span>
                          )}
                          {item.isVegan && (
                            <span
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-green-700 text-white text-xs font-bold rounded"
                              title="Vegan"
                            >
                              V
                            </span>
                          )}
                          {item.isGlutenFree && (
                            <span
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-amber-500 text-white text-xs font-bold rounded"
                              title="Gluten-Free"
                            >
                              GF
                            </span>
                          )}
                          {(item as MenuItem & { is86d?: boolean }).is86d && (
                            <span
                              className="inline-flex items-center px-2 py-0.5 bg-red-600 text-white text-xs font-bold rounded animate-pulse"
                              title="86'd - Out of stock"
                            >
                              86'd
                            </span>
                          )}
                        </div>

                        {/* Allergen Badges */}
                        {item.allergens && item.allergens.length > 0 && (
                          <div className="flex flex-wrap gap-1 mb-2">
                            {item.allergens.map((allergen, idx) => (
                              <span
                                key={idx}
                                className="inline-flex items-center px-1.5 py-0.5 bg-red-100 text-red-700 text-xs font-medium rounded border border-red-200"
                                title={`Contains ${allergen}`}
                              >
                                {allergen}
                              </span>
                            ))}
                          </div>
                        )}

                        {/* Preparation Time */}
                        {item.preparationTime && (
                          <div className="flex items-center gap-1 text-xs text-gray-500 mb-2">
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              fill="none"
                              viewBox="0 0 24 24"
                              strokeWidth={1.5}
                              stroke="currentColor"
                              className="w-3.5 h-3.5"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                d="M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"
                              />
                            </svg>
                            {item.preparationTime} min
                          </div>
                        )}

                        {/* Customizations Badge */}
                        {item.customizations && item.customizations.length > 0 && (
                          <div className="flex flex-wrap gap-1 mb-3">
                            {item.customizations.map((c, idx) => (
                              <Badge key={idx} variant="default" className="text-xs">
                                {c.name}
                              </Badge>
                            ))}
                          </div>
                        )}

                        {/* Availability Toggle */}
                        <div className="flex items-center justify-between pt-3 border-t">
                          <label className="flex items-center gap-2 text-sm">
                            <Switch
                              checked={item.isAvailable}
                              onChange={() => handleToggleAvailability(item)}
                              disabled={isMutating}
                            />
                            <span className={item.isAvailable ? 'text-green-600' : 'text-gray-500'}>
                              {item.isAvailable ? 'Available' : 'Unavailable'}
                            </span>
                          </label>

                          {/* Actions */}
                          <div className="flex items-center gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handle86(item)}
                              disabled={isMutating}
                              className={
                                (item as MenuItem & { is86d?: boolean }).is86d
                                  ? 'text-green-600 hover:text-green-700 hover:bg-green-50'
                                  : 'text-red-600 hover:text-red-700 hover:bg-red-50'
                              }
                              aria-label={
                                (item as MenuItem & { is86d?: boolean }).is86d
                                  ? 'Bring back'
                                  : '86 item'
                              }
                              title={
                                (item as MenuItem & { is86d?: boolean }).is86d
                                  ? 'Bring back to menu'
                                  : "Mark as 86'd (out of stock)"
                              }
                            >
                              {(item as MenuItem & { is86d?: boolean }).is86d ? 'Back' : '86'}
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setEditingItem(item)}
                              disabled={isMutating}
                              aria-label={`Edit ${item.name}`}
                            >
                              <svg
                                xmlns="http://www.w3.org/2000/svg"
                                fill="none"
                                viewBox="0 0 24 24"
                                strokeWidth={1.5}
                                stroke="currentColor"
                                className="w-4 h-4"
                                aria-hidden="true"
                              >
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L10.582 16.07a4.5 4.5 0 0 1-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 0 1 1.13-1.897l8.932-8.931Zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0 1 15.75 21H5.25A2.25 2.25 0 0 1 3 18.75V8.25A2.25 2.25 0 0 1 5.25 6H10"
                                />
                              </svg>
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-red-500 hover:text-red-700 hover:bg-red-50"
                              onClick={() => setDeleteItemId(item.id)}
                              disabled={isMutating}
                              aria-label={`Delete ${item.name}`}
                            >
                              <svg
                                xmlns="http://www.w3.org/2000/svg"
                                fill="none"
                                viewBox="0 0 24 24"
                                strokeWidth={1.5}
                                stroke="currentColor"
                                className="w-4 h-4"
                                aria-hidden="true"
                              >
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0"
                                />
                              </svg>
                            </Button>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => updateFilters({ page: page - 1 })}
              disabled={page <= 1}
            >
              Previous
            </Button>
            <span className="text-sm text-gray-500">
              Page {page} of {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => updateFilters({ page: page + 1 })}
              disabled={page >= totalPages}
            >
              Next
            </Button>
          </div>
        )}

        {/* Create/Edit Form Modal */}
        <MenuItemForm
          isOpen={isFormOpen || editingItem !== null}
          onClose={() => {
            setIsFormOpen(false);
            setEditingItem(null);
          }}
          onSubmit={handleSubmit}
          item={editingItem}
          categories={categories}
          isLoading={isMutating}
        />

        {/* Delete Confirmation Dialog */}
        <ConfirmationDialog
          isOpen={deleteItemId !== null}
          onClose={() => setDeleteItemId(null)}
          title="Delete Menu Item"
          message="Are you sure you want to delete this menu item? This action cannot be undone."
          confirmText="Yes, Delete"
          cancelText="Cancel"
          variant="danger"
          onConfirm={handleDeleteConfirm}
          isLoading={isMutating}
        />
      </div>
    </PageWrapper>
  );
}
