'use client';

import React, { useState, useEffect } from 'react';
import { Modal, ModalFooter } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import type {
  MenuItem,
  CreateMenuItemInput,
  UpdateMenuItemInput,
  MenuItemCustomization,
} from '@vecterai/shared-types';

interface MenuItemFormProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: CreateMenuItemInput | UpdateMenuItemInput) => Promise<void>;
  item?: MenuItem | null;
  categories: string[];
  isLoading?: boolean;
}

interface CustomizationFormData {
  name: string;
  options: string;
  required: boolean;
}

const COMMON_ALLERGENS = [
  'Milk',
  'Eggs',
  'Fish',
  'Shellfish',
  'Tree Nuts',
  'Peanuts',
  'Wheat',
  'Soy',
  'Sesame',
  'Gluten',
  'Mustard',
  'Celery',
  'Lupin',
  'Molluscs',
  'Sulphites',
];

export function MenuItemForm({
  isOpen,
  onClose,
  onSubmit,
  item,
  categories,
  isLoading,
}: MenuItemFormProps) {
  const isEditing = !!item;

  // Form state
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [category, setCategory] = useState('');
  const [newCategory, setNewCategory] = useState('');
  const [isAvailable, setIsAvailable] = useState(true);
  const [imageUrl, setImageUrl] = useState('');
  const [customizations, setCustomizations] = useState<CustomizationFormData[]>([]);
  const [allergens, setAllergens] = useState<string[]>([]);
  const [isVegetarian, setIsVegetarian] = useState(false);
  const [isVegan, setIsVegan] = useState(false);
  const [isGlutenFree, setIsGlutenFree] = useState(false);
  const [preparationTime, setPreparationTime] = useState('');

  // Reset form when modal opens or item changes
  useEffect(() => {
    if (!isOpen) {
      // Don't update state when modal is closed
      return;
    }

    if (item) {
      setName(item.name);
      setDescription(item.description || '');
      setPrice(String(item.price));
      setCategory(item.category || '');
      setIsAvailable(item.isAvailable);
      setImageUrl(item.imageUrl || '');
      setCustomizations(
        item.customizations.map((c) => ({
          name: c.name,
          options: c.options.join(', '),
          required: c.required || false,
        })),
      );
      setAllergens(item.allergens || []);
      setIsVegetarian(item.isVegetarian || false);
      setIsVegan(item.isVegan || false);
      setIsGlutenFree(item.isGlutenFree || false);
      setPreparationTime(item.preparationTime ? String(item.preparationTime) : '');
    } else {
      resetForm();
    }
  }, [item, isOpen]);

  const resetForm = () => {
    setName('');
    setDescription('');
    setPrice('');
    setCategory('');
    setNewCategory('');
    setIsAvailable(true);
    setImageUrl('');
    setCustomizations([]);
    setAllergens([]);
    setIsVegetarian(false);
    setIsVegan(false);
    setIsGlutenFree(false);
    setPreparationTime('');
  };

  const toggleAllergen = (allergen: string) => {
    setAllergens((prev) =>
      prev.includes(allergen) ? prev.filter((a) => a !== allergen) : [...prev, allergen],
    );
  };

  const addCustomization = () => {
    setCustomizations([...customizations, { name: '', options: '', required: false }]);
  };

  const removeCustomization = (index: number) => {
    setCustomizations(customizations.filter((_, i) => i !== index));
  };

  const updateCustomization = (
    index: number,
    field: keyof CustomizationFormData,
    value: string | boolean,
  ) => {
    const updated = [...customizations];
    updated[index] = { ...updated[index], [field]: value };
    setCustomizations(updated);
  };

  const handleSubmit = async () => {
    const finalCategory = newCategory.trim() || category;

    const customizationsData: MenuItemCustomization[] = customizations
      .filter((c) => c.name.trim() && c.options.trim())
      .map((c) => ({
        name: c.name.trim(),
        options: c.options
          .split(',')
          .map((o) => o.trim())
          .filter(Boolean),
        required: c.required,
      }));

    const data: CreateMenuItemInput | UpdateMenuItemInput = {
      name: name.trim(),
      description: description.trim() || undefined,
      price: parseFloat(price),
      category: finalCategory || undefined,
      isAvailable,
      imageUrl: imageUrl.trim() || undefined,
      customizations: customizationsData.length > 0 ? customizationsData : undefined,
      allergens: allergens.length > 0 ? allergens : undefined,
      isVegetarian,
      isVegan,
      isGlutenFree,
      preparationTime: preparationTime ? parseInt(preparationTime, 10) : undefined,
    };

    // Note: The parent component (page.tsx) handles closing the modal
    // on success via setIsFormOpen(false) or setEditingItem(null)
    await onSubmit(data);
  };

  const categoryOptions = [
    { value: '', label: 'No category' },
    ...categories.map((c) => ({ value: c, label: c })),
    { value: '__new__', label: '+ New category...' },
  ];

  const isValid = name.trim() && price && !isNaN(parseFloat(price)) && parseFloat(price) >= 0;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? 'Edit Menu Item' : 'Add Menu Item'}
      size="lg"
    >
      <div className="space-y-4">
        {/* Name */}
        <Input
          label="Item Name"
          placeholder="e.g., Margherita Pizza"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />

        {/* Description */}
        <Textarea
          label="Description"
          placeholder="Describe the item (optional)"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={2}
        />

        {/* Price */}
        <Input
          label="Price"
          type="number"
          step="0.01"
          min="0"
          placeholder="0.00"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          leftIcon={<span className="text-gray-500">$</span>}
          required
        />

        {/* Category */}
        <div className="space-y-2">
          <Select
            label="Category"
            options={categoryOptions}
            value={category === '__new__' ? '__new__' : category}
            onChange={(value) => {
              setCategory(value);
              if (value !== '__new__') setNewCategory('');
            }}
          />
          {category === '__new__' && (
            <Input
              placeholder="Enter new category name"
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
            />
          )}
        </div>

        {/* Availability */}
        <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
          <div>
            <p className="font-medium text-gray-900">Available for Order</p>
            <p className="text-sm text-gray-500">Toggle off to hide this item from the menu</p>
          </div>
          <Switch checked={isAvailable} onChange={setIsAvailable} />
        </div>

        {/* Image URL */}
        <Input
          label="Image URL (optional)"
          type="url"
          placeholder="https://example.com/image.jpg"
          value={imageUrl}
          onChange={(e) => setImageUrl(e.target.value)}
        />

        {/* Preparation Time */}
        <Input
          label="Preparation Time (minutes)"
          type="number"
          min="0"
          placeholder="e.g., 15"
          value={preparationTime}
          onChange={(e) => setPreparationTime(e.target.value)}
          leftIcon={
            <svg
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth={1.5}
              stroke="currentColor"
              className="w-4 h-4 text-gray-500"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"
              />
            </svg>
          }
        />

        {/* Dietary Information */}
        <fieldset className="space-y-3">
          <legend className="text-sm font-medium text-gray-700">Dietary Information</legend>
          <div className="grid grid-cols-3 gap-3">
            {/* Vegetarian Toggle */}
            <button
              type="button"
              onClick={() => setIsVegetarian(!isVegetarian)}
              aria-pressed={isVegetarian}
              className={`flex items-center gap-2 p-3 rounded-lg border-2 cursor-pointer transition-colors focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2 ${
                isVegetarian
                  ? 'border-green-500 bg-green-50'
                  : 'border-gray-200 bg-white hover:border-gray-300'
              }`}
            >
              <div
                className={`flex items-center justify-center w-8 h-8 rounded-full ${
                  isVegetarian ? 'bg-green-500 text-white' : 'bg-gray-100 text-gray-400'
                }`}
                aria-hidden="true"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  className="w-5 h-5"
                >
                  <path d="M12 2C9.5 2 7.5 4 7.5 6.5c0 1.5.7 2.8 1.8 3.7-.5 1.8-1.3 4.3-1.3 5.3 0 2.5 2 4.5 4 4.5s4-2 4-4.5c0-1-.8-3.5-1.3-5.3 1.1-.9 1.8-2.2 1.8-3.7C16.5 4 14.5 2 12 2z" />
                </svg>
              </div>
              <span
                className={`text-sm font-medium ${isVegetarian ? 'text-green-700' : 'text-gray-600'}`}
              >
                Vegetarian
              </span>
            </button>

            {/* Vegan Toggle */}
            <button
              type="button"
              onClick={() => setIsVegan(!isVegan)}
              aria-pressed={isVegan}
              className={`flex items-center gap-2 p-3 rounded-lg border-2 cursor-pointer transition-colors focus:outline-none focus:ring-2 focus:ring-green-700 focus:ring-offset-2 ${
                isVegan
                  ? 'border-green-700 bg-green-50'
                  : 'border-gray-200 bg-white hover:border-gray-300'
              }`}
            >
              <div
                className={`flex items-center justify-center w-8 h-8 rounded-full ${
                  isVegan ? 'bg-green-700 text-white' : 'bg-gray-100 text-gray-400'
                }`}
                aria-hidden="true"
              >
                <span className="text-sm font-bold">V</span>
              </div>
              <span
                className={`text-sm font-medium ${isVegan ? 'text-green-800' : 'text-gray-600'}`}
              >
                Vegan
              </span>
            </button>

            {/* Gluten-Free Toggle */}
            <button
              type="button"
              onClick={() => setIsGlutenFree(!isGlutenFree)}
              aria-pressed={isGlutenFree}
              className={`flex items-center gap-2 p-3 rounded-lg border-2 cursor-pointer transition-colors focus:outline-none focus:ring-2 focus:ring-amber-500 focus:ring-offset-2 ${
                isGlutenFree
                  ? 'border-amber-500 bg-amber-50'
                  : 'border-gray-200 bg-white hover:border-gray-300'
              }`}
            >
              <div
                className={`flex items-center justify-center w-8 h-8 rounded-full ${
                  isGlutenFree ? 'bg-amber-500 text-white' : 'bg-gray-100 text-gray-400'
                }`}
                aria-hidden="true"
              >
                <span className="text-xs font-bold">GF</span>
              </div>
              <span
                className={`text-sm font-medium ${isGlutenFree ? 'text-amber-700' : 'text-gray-600'}`}
              >
                Gluten-Free
              </span>
            </button>
          </div>
        </fieldset>

        {/* Allergens */}
        <fieldset className="space-y-3">
          <legend className="text-sm font-medium text-gray-700">Allergens</legend>
          <p className="text-xs text-gray-500">Select all allergens that apply to this item</p>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Allergen selection">
            {COMMON_ALLERGENS.map((allergen) => (
              <button
                key={allergen}
                type="button"
                onClick={() => toggleAllergen(allergen)}
                aria-pressed={allergens.includes(allergen)}
                className={`px-3 py-1.5 text-sm rounded-full border transition-colors focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-1 ${
                  allergens.includes(allergen)
                    ? 'bg-red-100 text-red-700 border-red-300 font-medium'
                    : 'bg-gray-50 text-gray-600 border-gray-200 hover:border-gray-300'
                }`}
              >
                {allergen}
              </button>
            ))}
          </div>
          {allergens.length > 0 && (
            <p className="text-xs text-red-600" aria-live="polite">
              Selected: {allergens.join(', ')}
            </p>
          )}
        </fieldset>

        {/* Customizations */}
        <fieldset className="space-y-3">
          <div className="flex items-center justify-between">
            <legend className="text-sm font-medium text-gray-700">Customizations</legend>
            <Button type="button" variant="outline" size="sm" onClick={addCustomization}>
              + Add Option
            </Button>
          </div>

          {customizations.length === 0 && (
            <p className="text-sm text-gray-500 italic">
              No customizations. Add options like size, toppings, etc.
            </p>
          )}

          {customizations.map((c, index) => (
            <div key={index} className="p-3 border rounded-lg space-y-2 bg-gray-50">
              <div className="flex items-start gap-2">
                <div className="flex-1">
                  <Input
                    placeholder="Option name (e.g., Size)"
                    value={c.name}
                    onChange={(e) => updateCustomization(index, 'name', e.target.value)}
                    className="py-1.5 text-sm"
                    aria-label={`Customization ${index + 1} name`}
                  />
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => removeCustomization(index)}
                  className="text-red-500 hover:text-red-700"
                  aria-label={`Remove customization ${index + 1}`}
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
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </Button>
              </div>
              <Input
                placeholder="Options separated by commas (e.g., Small, Medium, Large)"
                value={c.options}
                onChange={(e) => updateCustomization(index, 'options', e.target.value)}
                className="py-1.5 text-sm"
                aria-label={`Customization ${index + 1} options`}
              />
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={c.required}
                  onChange={(e) => updateCustomization(index, 'required', e.target.checked)}
                  className="rounded border-gray-300 focus:ring-2 focus:ring-primary focus:ring-offset-1"
                />
                Required
              </label>
            </div>
          ))}
        </fieldset>
      </div>

      <ModalFooter>
        <Button variant="outline" onClick={onClose} disabled={isLoading}>
          Cancel
        </Button>
        <Button
          variant="primary"
          onClick={handleSubmit}
          disabled={!isValid || isLoading}
          isLoading={isLoading}
        >
          {isEditing ? 'Save Changes' : 'Add Item'}
        </Button>
      </ModalFooter>
    </Modal>
  );
}

export default MenuItemForm;
