# Component Inventory

This document lists all components that exist and what needs to be built.

---

## Existing Components (Ready to Use)

### UI Components (`src/components/ui/`)

#### Button

**File:** `button.tsx`
**Status:** ✅ Complete

```tsx
import { Button } from '@/components/ui';

// Variants
<Button variant="primary">Primary</Button>
<Button variant="secondary">Secondary</Button>
<Button variant="outline">Outline</Button>
<Button variant="ghost">Ghost</Button>
<Button variant="destructive">Delete</Button>

// Sizes
<Button size="sm">Small</Button>
<Button size="md">Medium</Button>
<Button size="lg">Large</Button>

// States
<Button loading>Loading...</Button>
<Button disabled>Disabled</Button>

// With icons
<Button>
  <PlusIcon className="w-4 h-4 mr-2" />
  Add Item
</Button>
```

---

#### Input

**File:** `input.tsx`
**Status:** ✅ Complete

```tsx
import { Input } from '@/components/ui';

// Basic
<Input
  label="Email"
  placeholder="you@example.com"
/>

// With error
<Input
  label="Email"
  error="Invalid email address"
/>

// With icon
<Input
  label="Search"
  icon={<SearchIcon />}
/>

// Password
<Input
  type="password"
  label="Password"
/>
```

---

#### Select

**File:** `select.tsx`
**Status:** ✅ Complete

```tsx
import { Select } from '@/components/ui';

<Select
  label="Status"
  value={status}
  onChange={setStatus}
  options={[
    { value: 'active', label: 'Active' },
    { value: 'inactive', label: 'Inactive' },
  ]}
/>;
```

---

#### Textarea

**File:** `textarea.tsx`
**Status:** ✅ Complete

```tsx
import { Textarea } from '@/components/ui';

<Textarea label="Notes" placeholder="Add notes..." rows={4} />;
```

---

#### Checkbox

**File:** `checkbox.tsx`
**Status:** ✅ Complete

```tsx
import { Checkbox } from '@/components/ui';

<Checkbox label="Remember me" checked={checked} onChange={setChecked} />;
```

---

#### Switch

**File:** `switch.tsx`
**Status:** ✅ Complete

```tsx
import { Switch } from '@/components/ui';

<Switch label="Enable notifications" checked={enabled} onChange={setEnabled} />;
```

---

#### Modal

**File:** `modal.tsx`
**Status:** ✅ Complete

```tsx
import { Modal } from '@/components/ui';

<Modal
  isOpen={isOpen}
  onClose={() => setIsOpen(false)}
  title="Add Customer"
  size="md" // sm, md, lg, xl, full
>
  {/* Modal content */}
  <div className="p-4">Form fields here...</div>

  {/* Footer with actions */}
  <div className="flex justify-end gap-2 p-4 border-t">
    <Button variant="outline" onClick={() => setIsOpen(false)}>
      Cancel
    </Button>
    <Button>Save</Button>
  </div>
</Modal>;
```

---

#### Badge

**File:** `badge.tsx`
**Status:** ✅ Complete

```tsx
import { Badge } from '@/components/ui';

// Variants
<Badge variant="default">Default</Badge>
<Badge variant="success">Confirmed</Badge>
<Badge variant="warning">Pending</Badge>
<Badge variant="error">Cancelled</Badge>
<Badge variant="info">New</Badge>

// With dot indicator
<Badge variant="success" dot>Active</Badge>
```

---

#### Card

**File:** `card.tsx`
**Status:** ✅ Complete

```tsx
import { Card } from '@/components/ui';

<Card>
  <Card.Header>
    <Card.Title>Card Title</Card.Title>
    <Card.Description>Optional description</Card.Description>
  </Card.Header>
  <Card.Content>Main content here</Card.Content>
  <Card.Footer>Footer actions</Card.Footer>
</Card>;
```

---

#### Avatar

**File:** `avatar.tsx`
**Status:** ✅ Complete

```tsx
import { Avatar } from '@/components/ui';

// With image
<Avatar
  src="/path/to/image.jpg"
  alt="John Doe"
  size="md" // sm, md, lg
/>

// With fallback initials
<Avatar
  fallback="JD"
  size="md"
/>
```

---

### Layout Components (`src/components/layout/`)

#### DashboardLayout

**File:** `dashboard-layout.tsx`
**Status:** ✅ Complete

```tsx
import { DashboardLayout } from '@/components/layout';

export default function Page() {
  return <DashboardLayout>{/* Page content */}</DashboardLayout>;
}
```

---

#### Sidebar

**File:** `sidebar.tsx`
**Status:** ✅ Complete
**Note:** Used internally by DashboardLayout

---

#### Header

**File:** `header.tsx`
**Status:** ✅ Complete
**Note:** Used internally by DashboardLayout

---

### Data Components (`src/components/data-table/`)

#### DataTable

**File:** `data-table.tsx`
**Status:** ✅ Complete

```tsx
import { DataTable } from '@/components/data-table';

const columns = [
  { key: 'name', header: 'Name', sortable: true },
  { key: 'email', header: 'Email', sortable: true },
  { key: 'status', header: 'Status' },
  {
    key: 'actions',
    header: '',
    render: (row) => <Button size="sm">Edit</Button>,
  },
];

<DataTable
  data={customers}
  columns={columns}
  sortable
  selectable
  pagination={{
    page: 1,
    pageSize: 10,
    total: 100,
    onPageChange: setPage,
  }}
  onRowSelect={(selected) => console.log(selected)}
/>;
```

---

## Components Needed (To Build)

### Charts

**Priority:** HIGH
**Library:** Install recharts or @tremor/react

Needed components:

- [ ] `LineChart` - For trends (revenue, calls over time)
- [ ] `BarChart` - For comparisons (appointments by day)
- [ ] `PieChart` - For distributions (sentiment breakdown)
- [ ] `AreaChart` - For cumulative data (customer growth)
- [ ] `SparklineChart` - Small inline charts for KPI cards

---

### Calendar

**Priority:** HIGH
**Library:** Install react-big-calendar or @fullcalendar/react

Needed components:

- [ ] `Calendar` - Main calendar view (day/week/month)
- [ ] `CalendarEvent` - Styled event blocks
- [ ] `CalendarToolbar` - Navigation and view switcher

---

### Kanban Board

**Priority:** HIGH
**Library:** Install @dnd-kit/core @dnd-kit/sortable

Needed components:

- [ ] `KanbanBoard` - Container
- [ ] `KanbanColumn` - Pipeline stage column
- [ ] `KanbanCard` - Draggable lead card

---

### Date Picker

**Priority:** HIGH
**Library:** Install react-day-picker date-fns

Needed components:

- [ ] `DatePicker` - Single date selection
- [ ] `DateRangePicker` - Date range for filters

---

### Forms

**Priority:** MEDIUM
**Library:** Install react-hook-form zod @hookform/resolvers

Needed components:

- [ ] `Form` - Form wrapper with validation
- [ ] `FormField` - Field with label and error
- [ ] `FormSection` - Grouped fields

---

### Slide-Over / Drawer

**Priority:** MEDIUM

```tsx
// Similar to Modal but slides from right
<SlideOver isOpen={isOpen} onClose={() => setIsOpen(false)} title="Customer Details">
  Content here
</SlideOver>
```

---

### Tabs

**Priority:** MEDIUM

```tsx
<Tabs defaultValue="overview">
  <TabsList>
    <Tab value="overview">Overview</Tab>
    <Tab value="appointments">Appointments</Tab>
    <Tab value="calls">Calls</Tab>
  </TabsList>
  <TabPanel value="overview">...</TabPanel>
  <TabPanel value="appointments">...</TabPanel>
  <TabPanel value="calls">...</TabPanel>
</Tabs>
```

---

### Dropdown Menu

**Priority:** MEDIUM

```tsx
<DropdownMenu>
  <DropdownTrigger>
    <Button variant="ghost">
      <MoreVerticalIcon />
    </Button>
  </DropdownTrigger>
  <DropdownContent>
    <DropdownItem onClick={handleEdit}>Edit</DropdownItem>
    <DropdownItem onClick={handleDelete}>Delete</DropdownItem>
  </DropdownContent>
</DropdownMenu>
```

---

### Toast / Notifications

**Priority:** MEDIUM
**Note:** Hook exists (`useToast`) but UI component incomplete

```tsx
// Trigger
toast.success('Customer created');
toast.error('Failed to save');
toast.info('Processing...');

// Component needed for rendering
<ToastContainer position="top-right" />;
```

---

### Skeleton Loaders

**Priority:** MEDIUM

```tsx
<Skeleton className="h-4 w-[200px]" />
<Skeleton className="h-12 w-full" />
<Skeleton variant="circle" className="w-10 h-10" />
```

---

### Empty State

**Priority:** LOW

```tsx
<EmptyState
  icon={<InboxIcon />}
  title="No customers yet"
  description="Add your first customer to get started"
  action={<Button>Add Customer</Button>}
/>
```

---

### Audio Player

**Priority:** LOW
**For:** Call recordings

```tsx
<AudioPlayer src="/recording.mp3" duration={120} />
```

---

### Timeline

**Priority:** LOW
**For:** Activity feeds, interaction history

```tsx
<Timeline>
  <TimelineItem icon={<PhoneIcon />} title="Called customer" timestamp={date}>
    Optional description
  </TimelineItem>
</Timeline>
```

---

## Component Checklist

### Must Have (Before Launch)

- [x] Button
- [x] Input
- [x] Select
- [x] Textarea
- [x] Checkbox
- [x] Switch
- [x] Modal
- [x] Badge
- [x] Card
- [x] Avatar
- [x] DataTable
- [ ] Charts (LineChart, BarChart, PieChart)
- [ ] Calendar
- [ ] DatePicker
- [ ] Tabs
- [ ] DropdownMenu
- [ ] Toast
- [ ] Skeleton

### Nice to Have

- [ ] KanbanBoard
- [ ] SlideOver
- [ ] AudioPlayer
- [ ] Timeline
- [ ] EmptyState
- [ ] DateRangePicker

---

## Import Shortcuts

All UI components can be imported from the barrel:

```tsx
import {
  Button,
  Input,
  Select,
  Modal,
  Badge,
  Card,
  Avatar,
  Checkbox,
  Switch,
  Textarea,
} from '@/components/ui';

import { DataTable } from '@/components/data-table';

import { DashboardLayout } from '@/components/layout';
```
