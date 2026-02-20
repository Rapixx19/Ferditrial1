# Business Dashboard - Designer Guide

## Overview

This is the customer-facing dashboard for VECTERAI's AI-powered appointment booking and customer management platform. The frontend is scaffolded and ready for UI implementation.

**Tech Stack:**

- Next.js 16 (App Router)
- React 19
- TypeScript
- Tailwind CSS
- Custom UI Component Library

---

## Quick Start for Designers

### 1. Understanding the Structure

```
src/
├── app/                    # Pages (Next.js App Router)
│   ├── (auth)/            # Authentication pages
│   │   ├── login/
│   │   ├── register/
│   │   └── forgot-password/
│   ├── (dashboard)/       # Main dashboard pages
│   │   ├── dashboard/     # Home dashboard
│   │   ├── customers/     # Customer management
│   │   ├── appointments/  # Scheduling
│   │   ├── leads/         # Sales pipeline
│   │   ├── calls/         # AI call logs
│   │   ├── messages/      # WhatsApp/SMS
│   │   ├── services/      # Service management
│   │   ├── staff/         # Staff management
│   │   ├── locations/     # Location management
│   │   ├── analytics/     # Reports & charts
│   │   ├── integrations/  # CRM & webhooks
│   │   └── settings/      # Account settings
│   ├── globals.css        # Global styles & CSS variables
│   └── layout.tsx         # Root layout
├── components/
│   ├── ui/                # Reusable UI components
│   ├── layout/            # Layout components
│   └── data-table/        # Data table component
├── lib/
│   ├── api/               # API client (all endpoints ready)
│   ├── hooks/             # React hooks
│   └── utils.ts           # Utility functions
└── types/
    └── index.ts           # TypeScript types (842 lines, comprehensive)
```

### 2. What's Already Built (Don't Rebuild)

#### UI Components (`src/components/ui/`)

All these are **complete and ready to use**:

| Component | File           | Description                                                                                |
| --------- | -------------- | ------------------------------------------------------------------------------------------ |
| Button    | `button.tsx`   | Multiple variants (primary, secondary, outline, ghost, destructive), sizes, loading states |
| Input     | `input.tsx`    | Text input with labels, errors, icons                                                      |
| Select    | `select.tsx`   | Dropdown select                                                                            |
| Textarea  | `textarea.tsx` | Multi-line text input                                                                      |
| Checkbox  | `checkbox.tsx` | Checkbox with label                                                                        |
| Switch    | `switch.tsx`   | Toggle switch                                                                              |
| Modal     | `modal.tsx`    | Dialog/modal with header, body, footer                                                     |
| Badge     | `badge.tsx`    | Status badges with colors                                                                  |
| Card      | `card.tsx`     | Container card                                                                             |
| Avatar    | `avatar.tsx`   | User avatar with fallback                                                                  |

#### Layout Components (`src/components/layout/`)

- **DashboardLayout** - Main wrapper with sidebar + header
- **Sidebar** - Collapsible navigation
- **Header** - Top bar with search, notifications, user menu

#### Data Components (`src/components/data-table/`)

- **DataTable** - Full-featured table with sorting, pagination, row selection

#### Hooks (`src/lib/hooks/`)

- **useAuth** - Authentication context
- **useApi** - Data fetching with loading/error states
- **useMutation** - Form submissions
- **useToast** - Toast notifications

### 3. What Needs Design Work

Every page in `(dashboard)/` is a **scaffold** with TODO comments. Look for:

```tsx
{
  /* TODO: Add chart component */
}
{
  /* TODO: Map through customers data */
}
```

---

## Design System

### Color Variables (in `globals.css`)

```css
:root {
  --primary: 99 102 241; /* Indigo-500 - Main brand color */
  --primary-foreground: 255 255 255; /* White text on primary */
  --background: 255 255 255; /* Page background */
  --foreground: 17 24 39; /* Text color */
}
```

**Usage in Tailwind:**

```tsx
<button className="bg-primary text-primary-foreground">
<div className="bg-background text-foreground">
```

### Missing Design Tokens (Need to Define)

You should expand `globals.css` and `tailwind.config.js` with:

1. **Semantic Colors**
   - `--success` (green)
   - `--warning` (amber)
   - `--error` (red)
   - `--info` (blue)

2. **Status Colors** (for badges)
   - `--status-active`
   - `--status-pending`
   - `--status-completed`
   - `--status-cancelled`

3. **Border Radius Tokens**
   - Currently using raw values like `rounded-lg`
   - Consider standardizing

---

## Page-by-Page Requirements

### Dashboard (`/dashboard`)

**Current State:** Scaffold with static stats

**Needs:**

- [ ] Stat cards with trend indicators (up/down arrows)
- [ ] Quick action buttons design
- [ ] Today's appointments widget
- [ ] Activity feed design
- [ ] Revenue chart (line chart)
- [ ] Appointments chart (bar chart)

**Data Available:** Dashboard API returns stats, recent appointments, activity

---

### Customers (`/customers`)

**Current State:** Table scaffold with empty state

**Needs:**

- [ ] Customer list/table row design
- [ ] Customer avatar with initials fallback
- [ ] Tag badges
- [ ] Filters sidebar
- [ ] Add/Edit customer modal
- [ ] Import/Export modals
- [ ] Bulk action dropdown

**Data Available:** Full CRUD API, CSV import, bulk operations

---

### Customer Detail (`/customers/[id]`)

**Current State:** Basic layout scaffold

**Needs:**

- [ ] Customer profile card
- [ ] Edit form (slide-over or modal)
- [ ] Tabs: Overview, Appointments, Calls, Messages, Notes
- [ ] Interactions timeline
- [ ] AI-generated customer summary card
- [ ] Tag management

**Data Available:** Full customer data, interactions, AI context

---

### Appointments (`/appointments`)

**Current State:** View toggle, empty calendar area

**Needs:**

- [ ] **Calendar component** (install react-big-calendar or FullCalendar)
- [ ] Calendar event styling by status
- [ ] Create appointment modal (multi-step wizard?)
- [ ] Appointment detail popover
- [ ] Drag-and-drop rescheduling
- [ ] Staff filter
- [ ] Service filter

**Data Available:** Full booking API, recurring appointments, availability

---

### Leads (`/leads`)

**Current State:** Pipeline columns scaffold

**Needs:**

- [ ] **Kanban board** (install @dnd-kit/core)
- [ ] Lead card design (name, value, days in stage)
- [ ] Column headers with count and total value
- [ ] Drag-and-drop between stages
- [ ] Lead detail slide-over
- [ ] Create lead modal

**Data Available:** Full pipeline API, stage management, activities

---

### Calls (`/calls`)

**Current State:** Table scaffold

**Needs:**

- [ ] Call row with status indicator (answered, missed, voicemail)
- [ ] Duration badge
- [ ] Sentiment badge (positive/neutral/negative)
- [ ] Audio player component
- [ ] Transcript viewer
- [ ] Call detail slide-over

**Data Available:** Call logs with transcripts, recordings, AI analysis

---

### Messages (`/messages`)

**Current State:** Two-column layout scaffold

**Needs:**

- [ ] Conversation list (like WhatsApp/iMessage)
- [ ] Message bubbles (sent vs received styling)
- [ ] Message composer
- [ ] Attachment preview
- [ ] Read receipts
- [ ] Channel indicator (WhatsApp/SMS)

**Data Available:** Messages API, templates, delivery status

---

### Analytics (`/analytics`)

**Current State:** Empty chart areas

**Needs:**

- [ ] **Chart library** (install recharts or tremor)
- [ ] KPI cards with sparklines
- [ ] Call volume chart (line)
- [ ] Appointment completion (bar)
- [ ] Customer sentiment (pie)
- [ ] Revenue trends (area)
- [ ] Date range picker
- [ ] Export buttons

**Data Available:** Full analytics API with revenue, calls, appointments

---

### Services (`/services`)

**Current State:** Grid scaffold

**Needs:**

- [ ] Service card (image, name, duration, price)
- [ ] Create/Edit modal
- [ ] Category grouping
- [ ] Staff assignment
- [ ] Availability toggle

**Data Available:** Full CRUD API

---

### Staff (`/staff`)

**Current State:** Grid scaffold

**Needs:**

- [ ] Staff card (avatar, name, role, schedule)
- [ ] Availability calendar view
- [ ] Performance metrics
- [ ] Create/Edit modal

**Data Available:** Full CRUD API, availability rules

---

### Settings Pages

**General (`/settings`):**

- [ ] Profile form
- [ ] Business info form
- [ ] Logo upload
- [ ] Notification preferences

**Billing (`/settings/billing`):**

- [ ] Subscription card
- [ ] Usage meters
- [ ] Invoice table
- [ ] Payment method management

**Security (`/settings/security`):**

- [ ] Password change form
- [ ] MFA setup with QR code
- [ ] Active sessions list

---

## Third-Party Libraries Needed

Before designing complex components, these libraries need to be installed:

```bash
# Charts (pick one)
npm install recharts
# OR
npm install @tremor/react

# Calendar
npm install react-big-calendar
# OR
npm install @fullcalendar/react @fullcalendar/daygrid @fullcalendar/timegrid

# Drag and Drop (for Kanban)
npm install @dnd-kit/core @dnd-kit/sortable

# Date Picker
npm install react-day-picker date-fns

# Form Validation (recommended)
npm install react-hook-form zod @hookform/resolvers
```

---

## Utility Functions Available

In `src/lib/utils.ts`:

```typescript
// Classname merging
cn('base-class', condition && 'conditional-class');

// Date formatting
formatDate(date); // "Jan 15, 2024"
formatDateTime(date); // "Jan 15, 2024, 2:30 PM"
formatTime(date); // "2:30 PM"
formatRelativeTime(date); // "2 hours ago"

// Currency
formatCurrency(1234.56); // "$1,234.56"

// Duration
formatDuration(90); // "1h 30m"

// Phone
formatPhoneNumber('+1234567890'); // "(123) 456-7890"

// Status colors
getStatusColor('confirmed'); // "bg-green-100 text-green-800"
getSentimentColor('positive'); // "bg-green-100 text-green-800"
```

---

## API Integration

All API endpoints are ready in `src/lib/api/`. Example usage:

```typescript
import { useApi, useMutation } from '@/lib/hooks';
import { customersApi } from '@/lib/api';

// Fetch data
const { data, loading, error, refetch } = useApi(() =>
  customersApi.list(tenantId, { page: 1, limit: 10 }),
);

// Mutations
const { mutate, loading } = useMutation(customersApi.create);
await mutate(tenantId, customerData);
```

---

## File Naming Conventions

- **Pages:** `page.tsx` (Next.js convention)
- **Components:** `kebab-case.tsx` (e.g., `data-table.tsx`)
- **Types:** `PascalCase` (e.g., `Customer`, `Appointment`)
- **Hooks:** `use-kebab-case.ts` (e.g., `use-auth.tsx`)

---

## Getting Help

- **Types:** Check `src/types/index.ts` for all data structures
- **API:** Check `src/lib/api/` for available endpoints
- **Components:** Check `src/components/ui/` for existing components

---

## Priority Order

1. **Design System** - Expand colors, define tokens
2. **Core Components** - Charts, calendar, forms
3. **High-Value Pages** - Dashboard, Customers, Appointments
4. **Complex Features** - Leads Kanban, Messages
5. **Settings** - Lower priority, simpler forms
