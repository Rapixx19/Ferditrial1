/**
 * Floor Plan Types for Restaurant Table Management
 */

// Table shapes
export type TableShape = 'round' | 'square' | 'rectangle' | 'oval' | 'bar';

// Table status
export type TableStatus = 'available' | 'occupied' | 'reserved' | 'cleaning' | 'blocked';

// Section types
export type SectionType = 'main' | 'patio' | 'bar' | 'private' | 'outdoor' | 'vip';

/**
 * A table in the floor plan
 */
export interface FloorPlanTable {
  id: string;
  name: string; // e.g., "Table 1", "Bar 3", "Patio A"
  shape: TableShape;
  capacity: number; // Number of seats
  minCapacity?: number; // Minimum party size (optional)
  x: number; // X position on canvas (0-100%)
  y: number; // Y position on canvas (0-100%)
  width: number; // Width in grid units
  height: number; // Height in grid units
  rotation: number; // Rotation in degrees (0, 90, 180, 270)
  sectionId: string; // Which section this table belongs to
  status?: TableStatus; // Current status (for live view)
  reservationId?: string; // Current reservation (if occupied/reserved)
  notes?: string; // Special notes (e.g., "Wobbly leg", "Near window")
  isAccessible?: boolean; // Wheelchair accessible
  createdAt?: string;
  updatedAt?: string;
}

/**
 * A section/zone in the restaurant
 */
export interface FloorPlanSection {
  id: string;
  name: string; // e.g., "Main Dining", "Patio", "Bar Area"
  type: SectionType;
  color: string; // Color for visual distinction
  isActive: boolean; // Whether section is currently open
  sortOrder: number; // Display order
  capacity?: number; // Total capacity (auto-calculated from tables)
}

/**
 * The complete floor plan
 */
export interface FloorPlan {
  id: string;
  tenantId: string;
  locationId?: string; // For multi-location support
  name: string; // e.g., "Main Floor", "Rooftop"
  sections: FloorPlanSection[];
  tables: FloorPlanTable[];
  gridSize: number; // Grid size for snapping (e.g., 10 = 10x10 grid)
  canvasWidth: number; // Canvas aspect ratio width
  canvasHeight: number; // Canvas aspect ratio height
  backgroundImage?: string; // Optional floor plan image overlay
  isDefault: boolean; // Default floor plan for this location
  createdAt: string;
  updatedAt: string;
}

/**
 * Default section configurations
 */
export const DEFAULT_SECTIONS: Omit<FloorPlanSection, 'id'>[] = [
  { name: 'Main Dining', type: 'main', color: '#3B82F6', isActive: true, sortOrder: 0 },
  { name: 'Patio', type: 'patio', color: '#10B981', isActive: true, sortOrder: 1 },
  { name: 'Bar Area', type: 'bar', color: '#F59E0B', isActive: true, sortOrder: 2 },
  { name: 'Private Room', type: 'private', color: '#8B5CF6', isActive: true, sortOrder: 3 },
];

/**
 * Table presets for quick adding
 */
export interface TablePreset {
  shape: TableShape;
  capacity: number;
  width: number;
  height: number;
  label: string;
  icon: string; // SVG path or icon name
}

export const TABLE_PRESETS: TablePreset[] = [
  { shape: 'round', capacity: 2, width: 6, height: 6, label: '2-Top Round', icon: 'circle' },
  { shape: 'round', capacity: 4, width: 8, height: 8, label: '4-Top Round', icon: 'circle' },
  { shape: 'round', capacity: 6, width: 10, height: 10, label: '6-Top Round', icon: 'circle' },
  { shape: 'square', capacity: 4, width: 8, height: 8, label: '4-Top Square', icon: 'square' },
  {
    shape: 'rectangle',
    capacity: 6,
    width: 12,
    height: 8,
    label: '6-Top Rectangle',
    icon: 'rectangle',
  },
  {
    shape: 'rectangle',
    capacity: 8,
    width: 16,
    height: 8,
    label: '8-Top Rectangle',
    icon: 'rectangle',
  },
  { shape: 'oval', capacity: 8, width: 16, height: 10, label: '8-Top Oval', icon: 'oval' },
  { shape: 'bar', capacity: 1, width: 4, height: 4, label: 'Bar Stool', icon: 'bar' },
];

/**
 * Section colors for UI
 */
export const SECTION_COLORS: Record<SectionType, string> = {
  main: '#3B82F6', // Blue
  patio: '#10B981', // Green
  bar: '#F59E0B', // Amber
  private: '#8B5CF6', // Purple
  outdoor: '#06B6D4', // Cyan
  vip: '#EC4899', // Pink
};

/**
 * Status colors for tables
 */
export const TABLE_STATUS_CONFIG: Record<
  TableStatus,
  { label: string; color: string; bgColor: string }
> = {
  available: { label: 'Available', color: 'text-green-700', bgColor: 'bg-green-100' },
  occupied: { label: 'Occupied', color: 'text-blue-700', bgColor: 'bg-blue-100' },
  reserved: { label: 'Reserved', color: 'text-purple-700', bgColor: 'bg-purple-100' },
  cleaning: { label: 'Cleaning', color: 'text-yellow-700', bgColor: 'bg-yellow-100' },
  blocked: { label: 'Blocked', color: 'text-gray-700', bgColor: 'bg-gray-100' },
};

/**
 * Create a new table with defaults
 */
export function createTable(
  preset: TablePreset,
  sectionId: string,
  position: { x: number; y: number },
  tableNumber: number,
): FloorPlanTable {
  return {
    id: `table-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    name: `Table ${tableNumber}`,
    shape: preset.shape,
    capacity: preset.capacity,
    x: position.x,
    y: position.y,
    width: preset.width,
    height: preset.height,
    rotation: 0,
    sectionId,
    status: 'available',
  };
}

/**
 * Create a new section with defaults
 */
export function createSection(
  name: string,
  type: SectionType,
  sortOrder: number,
): FloorPlanSection {
  return {
    id: `section-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    name,
    type,
    color: SECTION_COLORS[type],
    isActive: true,
    sortOrder,
  };
}

/**
 * Create an empty floor plan
 */
export function createFloorPlan(tenantId: string, name: string = 'Main Floor'): FloorPlan {
  const now = new Date().toISOString();
  return {
    id: `floorplan-${Date.now()}`,
    tenantId,
    name,
    sections: DEFAULT_SECTIONS.map((s, i) => ({
      ...s,
      id: `section-${Date.now()}-${i}`,
    })),
    tables: [],
    gridSize: 5, // 5% grid for snapping
    canvasWidth: 100,
    canvasHeight: 75, // 4:3 aspect ratio
    isDefault: true,
    createdAt: now,
    updatedAt: now,
  };
}
