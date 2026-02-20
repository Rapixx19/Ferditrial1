'use client';

import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import apiClient from '@/lib/api/client';

// Types
interface TaskItem {
  id: string;
  title: string;
  description: string | null;
  type: string;
  status: string;
  priority: string;
  source: string;
  aiConfidence: number | null;
  requiresReview: boolean;
  dueAt: string | null;
  completedAt: string | null;
  createdAt: string;
  tenantId: string;
  tenantName: string | null;
  assignedStaff: { id: string; name: string; email: string } | null;
  customer: { id: string; name: string | null; email: string | null } | null;
}

interface TaskStats {
  total: number;
  pending: number;
  inProgress: number;
  completed: number;
  cancelled: number;
  overdue: number;
  aiExtracted: number;
  requiresReview: number;
  byPriority: { priority: string; count: number }[];
  byType: { type: string; count: number }[];
  byTenant: { tenantId: string; tenantName: string; count: number }[];
}

interface StaffWorkload {
  staffId: string;
  staffName: string;
  staffEmail: string;
  tenantId: string;
  tenantName: string | null;
  pendingTasks: number;
  inProgressTasks: number;
  completedTasks: number;
  overdueTasks: number;
  totalTasks: number;
}

// Demo data
const demoStats: TaskStats = {
  total: 156,
  pending: 42,
  inProgress: 28,
  completed: 78,
  cancelled: 8,
  overdue: 12,
  aiExtracted: 134,
  requiresReview: 15,
  byPriority: [
    { priority: 'urgent', count: 8 },
    { priority: 'high', count: 24 },
    { priority: 'medium', count: 86 },
    { priority: 'low', count: 38 },
  ],
  byType: [
    { type: 'follow_up', count: 52 },
    { type: 'callback', count: 34 },
    { type: 'appointment', count: 28 },
    { type: 'send_document', count: 22 },
    { type: 'action_item', count: 20 },
  ],
  byTenant: [
    { tenantId: '1', tenantName: 'Bella Spa & Wellness', count: 45 },
    { tenantId: '2', tenantName: 'AutoCare Pro', count: 38 },
    { tenantId: '3', tenantName: 'Fresh Bites Restaurant', count: 32 },
    { tenantId: '4', tenantName: 'Urban Fitness Studio', count: 25 },
    { tenantId: '5', tenantName: 'TechFix Solutions', count: 16 },
  ],
};

const demoTasks: TaskItem[] = [
  {
    id: '1',
    title: 'Follow up on pricing inquiry',
    description: 'Customer asked about premium package pricing during call',
    type: 'follow_up',
    status: 'pending',
    priority: 'high',
    source: 'ai_extracted',
    aiConfidence: 0.92,
    requiresReview: false,
    dueAt: new Date(Date.now() + 86400000).toISOString(),
    completedAt: null,
    createdAt: new Date(Date.now() - 3600000).toISOString(),
    tenantId: '1',
    tenantName: 'Bella Spa & Wellness',
    assignedStaff: { id: 's1', name: 'Sarah Johnson', email: 'sarah@bellaspa.com' },
    customer: { id: 'c1', name: 'Emily Chen', email: 'emily@example.com' },
  },
  {
    id: '2',
    title: 'Schedule callback for service quote',
    description: 'Customer requested callback to discuss car detailing options',
    type: 'callback',
    status: 'in_progress',
    priority: 'medium',
    source: 'ai_extracted',
    aiConfidence: 0.65,
    requiresReview: true,
    dueAt: new Date(Date.now() + 172800000).toISOString(),
    completedAt: null,
    createdAt: new Date(Date.now() - 7200000).toISOString(),
    tenantId: '2',
    tenantName: 'AutoCare Pro',
    assignedStaff: { id: 's2', name: 'Mike Thompson', email: 'mike@autocare.com' },
    customer: { id: 'c2', name: 'David Wilson', email: 'david@example.com' },
  },
  {
    id: '3',
    title: 'Send menu PDF to customer',
    description: 'Customer requested catering menu for corporate event',
    type: 'send_document',
    status: 'pending',
    priority: 'urgent',
    source: 'ai_extracted',
    aiConfidence: 0.88,
    requiresReview: false,
    dueAt: new Date(Date.now() + 43200000).toISOString(),
    completedAt: null,
    createdAt: new Date(Date.now() - 1800000).toISOString(),
    tenantId: '3',
    tenantName: 'Fresh Bites Restaurant',
    assignedStaff: null,
    customer: { id: 'c3', name: 'Corporate Events LLC', email: 'events@corp.com' },
  },
  {
    id: '4',
    title: 'Confirm membership upgrade',
    description: 'Customer wants to upgrade from basic to premium membership',
    type: 'action_item',
    status: 'pending',
    priority: 'high',
    source: 'ai_extracted',
    aiConfidence: 0.55,
    requiresReview: true,
    dueAt: new Date(Date.now() + 86400000).toISOString(),
    completedAt: null,
    createdAt: new Date(Date.now() - 5400000).toISOString(),
    tenantId: '4',
    tenantName: 'Urban Fitness Studio',
    assignedStaff: { id: 's3', name: 'Alex Rivera', email: 'alex@urbanfit.com' },
    customer: { id: 'c4', name: 'Jennifer Park', email: 'jen@example.com' },
  },
  {
    id: '5',
    title: 'Schedule device repair appointment',
    description: 'Customer needs laptop screen replacement',
    type: 'appointment',
    status: 'completed',
    priority: 'medium',
    source: 'ai_extracted',
    aiConfidence: 0.95,
    requiresReview: false,
    dueAt: new Date(Date.now() - 86400000).toISOString(),
    completedAt: new Date(Date.now() - 3600000).toISOString(),
    createdAt: new Date(Date.now() - 172800000).toISOString(),
    tenantId: '5',
    tenantName: 'TechFix Solutions',
    assignedStaff: { id: 's4', name: 'Chris Lee', email: 'chris@techfix.com' },
    customer: { id: 'c5', name: 'Robert Brown', email: 'rob@example.com' },
  },
];

const demoWorkload: StaffWorkload[] = [
  { staffId: 's1', staffName: 'Sarah Johnson', staffEmail: 'sarah@bellaspa.com', tenantId: '1', tenantName: 'Bella Spa & Wellness', pendingTasks: 8, inProgressTasks: 3, completedTasks: 24, overdueTasks: 1, totalTasks: 35 },
  { staffId: 's2', staffName: 'Mike Thompson', staffEmail: 'mike@autocare.com', tenantId: '2', tenantName: 'AutoCare Pro', pendingTasks: 5, inProgressTasks: 4, completedTasks: 18, overdueTasks: 2, totalTasks: 27 },
  { staffId: 's3', staffName: 'Alex Rivera', staffEmail: 'alex@urbanfit.com', tenantId: '4', tenantName: 'Urban Fitness Studio', pendingTasks: 6, inProgressTasks: 2, completedTasks: 15, overdueTasks: 0, totalTasks: 23 },
  { staffId: 's4', staffName: 'Chris Lee', staffEmail: 'chris@techfix.com', tenantId: '5', tenantName: 'TechFix Solutions', pendingTasks: 3, inProgressTasks: 1, completedTasks: 12, overdueTasks: 1, totalTasks: 16 },
];

// Helper functions
function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function getPriorityColor(priority: string): string {
  switch (priority) {
    case 'urgent': return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400';
    case 'high': return 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400';
    case 'medium': return 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400';
    case 'low': return 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-400';
    default: return 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-400';
  }
}

function getStatusColor(status: string): string {
  switch (status) {
    case 'pending': return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400';
    case 'in_progress': return 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400';
    case 'completed': return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400';
    case 'cancelled': return 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-400';
    default: return 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-400';
  }
}

function getConfidenceColor(confidence: number | null): string {
  if (confidence === null) return 'text-gray-400';
  if (confidence >= 0.8) return 'text-green-600 dark:text-green-400';
  if (confidence >= 0.6) return 'text-yellow-600 dark:text-yellow-400';
  return 'text-red-600 dark:text-red-400';
}

// Main component
export default function AdminTasksPage() {
  const [stats, setStats] = useState<TaskStats | null>(null);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [workload, setWorkload] = useState<StaffWorkload[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'all' | 'review' | 'workload'>('all');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [priorityFilter, setPriorityFilter] = useState<string>('');

  const isDemoMode = process.env.NEXT_PUBLIC_DEMO_MODE === 'true';

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      if (isDemoMode) {
        await new Promise(r => setTimeout(r, 500));
        setStats(demoStats);
        setTasks(demoTasks);
        setWorkload(demoWorkload);
      } else {
        const [statsData, tasksData, workloadData] = await Promise.all([
          apiClient.get<TaskStats>('/admin/tasks/stats'),
          apiClient.get<{ data: TaskItem[] }>('/admin/tasks'),
          apiClient.get<StaffWorkload[]>('/admin/tasks/staff-workload'),
        ]);
        setStats(statsData);
        setTasks(tasksData.data);
        setWorkload(workloadData);
      }
    } catch (error) {
      console.error('Failed to load task data:', error);
      // Fallback to demo data
      setStats(demoStats);
      setTasks(demoTasks);
      setWorkload(demoWorkload);
    } finally {
      setIsLoading(false);
    }
  }, [isDemoMode]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleApproveTask = async (taskId: string) => {
    if (isDemoMode) {
      setTasks(prev => prev.map(t => t.id === taskId ? { ...t, requiresReview: false } : t));
      return;
    }
    try {
      await apiClient.post(`/admin/tasks/${taskId}/approve`);
      loadData();
    } catch (error) {
      console.error('Failed to approve task:', error);
    }
  };

  const filteredTasks = tasks.filter(task => {
    if (activeTab === 'review' && !task.requiresReview) return false;
    if (statusFilter && task.status !== statusFilter) return false;
    if (priorityFilter && task.priority !== priorityFilter) return false;
    return true;
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-48 bg-gray-200 dark:bg-gray-700 rounded animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map(i => (
            <div key={i} className="h-24 bg-gray-200 dark:bg-gray-700 rounded-lg animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">AI Task Supervision</h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1">
            Monitor and supervise AI-assigned tasks across all tenants
          </p>
        </div>
        <Button onClick={loadData} variant="outline">
          Refresh
        </Button>
      </div>

      {/* Stats Cards */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card className="bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-500 dark:text-gray-400">Total Tasks</p>
                  <p className="text-2xl font-bold text-gray-900 dark:text-white">{stats.total}</p>
                </div>
                <div className="p-2 bg-blue-100 dark:bg-blue-900/30 rounded-lg">
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5 text-blue-600 dark:text-blue-400">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 002.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 00-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 00.75-.75 2.25 2.25 0 00-.1-.664m-5.8 0A2.251 2.251 0 0113.5 2.25H15c1.012 0 1.867.668 2.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m0 0H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V9.375c0-.621-.504-1.125-1.125-1.125H8.25z" />
                  </svg>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-500 dark:text-gray-400">AI Extracted</p>
                  <p className="text-2xl font-bold text-purple-600 dark:text-purple-400">{stats.aiExtracted}</p>
                </div>
                <div className="p-2 bg-purple-100 dark:bg-purple-900/30 rounded-lg">
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5 text-purple-600 dark:text-purple-400">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z" />
                  </svg>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-500 dark:text-gray-400">Needs Review</p>
                  <p className="text-2xl font-bold text-amber-600 dark:text-amber-400">{stats.requiresReview}</p>
                </div>
                <div className="p-2 bg-amber-100 dark:bg-amber-900/30 rounded-lg">
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5 text-amber-600 dark:text-amber-400">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
                  </svg>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-500 dark:text-gray-400">Overdue</p>
                  <p className="text-2xl font-bold text-red-600 dark:text-red-400">{stats.overdue}</p>
                </div>
                <div className="p-2 bg-red-100 dark:bg-red-900/30 rounded-lg">
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5 text-red-600 dark:text-red-400">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-4 border-b border-gray-200 dark:border-gray-700">
        <button
          onClick={() => setActiveTab('all')}
          className={`pb-3 px-1 text-sm font-medium border-b-2 transition-colors ${
            activeTab === 'all'
              ? 'border-primary text-primary'
              : 'border-transparent text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'
          }`}
        >
          All Tasks
        </button>
        <button
          onClick={() => setActiveTab('review')}
          className={`pb-3 px-1 text-sm font-medium border-b-2 transition-colors flex items-center gap-2 ${
            activeTab === 'review'
              ? 'border-primary text-primary'
              : 'border-transparent text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'
          }`}
        >
          Review Queue
          {stats && stats.requiresReview > 0 && (
            <span className="px-1.5 py-0.5 text-xs bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400 rounded-full">
              {stats.requiresReview}
            </span>
          )}
        </button>
        <button
          onClick={() => setActiveTab('workload')}
          className={`pb-3 px-1 text-sm font-medium border-b-2 transition-colors ${
            activeTab === 'workload'
              ? 'border-primary text-primary'
              : 'border-transparent text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'
          }`}
        >
          Staff Workload
        </button>
      </div>

      {/* Filters (for tasks view) */}
      {activeTab !== 'workload' && (
        <div className="flex items-center gap-4">
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={[
              { value: '', label: 'All Statuses' },
              { value: 'pending', label: 'Pending' },
              { value: 'in_progress', label: 'In Progress' },
              { value: 'completed', label: 'Completed' },
              { value: 'cancelled', label: 'Cancelled' },
            ]}
          />
          <Select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            options={[
              { value: '', label: 'All Priorities' },
              { value: 'urgent', label: 'Urgent' },
              { value: 'high', label: 'High' },
              { value: 'medium', label: 'Medium' },
              { value: 'low', label: 'Low' },
            ]}
          />
        </div>
      )}

      {/* Tasks Table */}
      {activeTab !== 'workload' && (
        <Card className="bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700">
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 dark:bg-gray-900/50 border-b border-gray-200 dark:border-gray-700">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Task</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Assigned To</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Tenant</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Status</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">AI Confidence</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Due</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                  {filteredTasks.map((task) => (
                    <tr key={task.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/50">
                      <td className="px-4 py-3">
                        <div className="flex items-start gap-3">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-gray-900 dark:text-white">{task.title}</span>
                              <span className={`px-2 py-0.5 text-xs rounded-full ${getPriorityColor(task.priority)}`}>
                                {task.priority}
                              </span>
                            </div>
                            <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{task.type.replace('_', ' ')}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        {task.assignedStaff ? (
                          <div>
                            <p className="text-sm font-medium text-gray-900 dark:text-white">{task.assignedStaff.name}</p>
                            <p className="text-xs text-gray-500 dark:text-gray-400">{task.assignedStaff.email}</p>
                          </div>
                        ) : (
                          <span className="text-sm text-amber-600 dark:text-amber-400">Unassigned</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-sm text-gray-900 dark:text-white">{task.tenantName}</span>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-1 text-xs rounded-full ${getStatusColor(task.status)}`}>
                          {task.status.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {task.aiConfidence !== null ? (
                          <div className="flex items-center gap-2">
                            <span className={`text-sm font-medium ${getConfidenceColor(task.aiConfidence)}`}>
                              {Math.round(task.aiConfidence * 100)}%
                            </span>
                            {task.requiresReview && (
                              <span className="px-1.5 py-0.5 text-xs bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400 rounded">
                                Review
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-sm text-gray-400">Manual</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {task.dueAt ? (
                          <span className="text-sm text-gray-600 dark:text-gray-300">{formatDate(task.dueAt)}</span>
                        ) : (
                          <span className="text-sm text-gray-400">No due date</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {task.requiresReview && (
                          <Button size="sm" variant="outline" onClick={() => handleApproveTask(task.id)}>
                            Approve
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {filteredTasks.length === 0 && (
              <div className="p-8 text-center text-gray-500 dark:text-gray-400">
                No tasks found
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Staff Workload Table */}
      {activeTab === 'workload' && (
        <Card className="bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700">
          <CardHeader>
            <CardTitle className="text-gray-900 dark:text-white">Staff Workload Distribution</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 dark:bg-gray-900/50 border-b border-gray-200 dark:border-gray-700">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Staff Member</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Tenant</th>
                    <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Pending</th>
                    <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">In Progress</th>
                    <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Completed</th>
                    <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Overdue</th>
                    <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                  {workload.map((staff) => (
                    <tr key={staff.staffId} className="hover:bg-gray-50 dark:hover:bg-gray-700/50">
                      <td className="px-4 py-3">
                        <div>
                          <p className="font-medium text-gray-900 dark:text-white">{staff.staffName}</p>
                          <p className="text-xs text-gray-500 dark:text-gray-400">{staff.staffEmail}</p>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-sm text-gray-900 dark:text-white">{staff.tenantName}</span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className="text-sm font-medium text-yellow-600 dark:text-yellow-400">{staff.pendingTasks}</span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className="text-sm font-medium text-blue-600 dark:text-blue-400">{staff.inProgressTasks}</span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className="text-sm font-medium text-green-600 dark:text-green-400">{staff.completedTasks}</span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className={`text-sm font-medium ${staff.overdueTasks > 0 ? 'text-red-600 dark:text-red-400' : 'text-gray-400'}`}>
                          {staff.overdueTasks}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className="text-sm font-bold text-gray-900 dark:text-white">{staff.totalTasks}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
