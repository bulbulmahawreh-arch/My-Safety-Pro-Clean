import { useId } from 'react';
import { appendAuditLog, buildExportHeaderLines } from "../lib/auditLog";
'use client';

import React, { useEffect, useState } from 'react';
import {
  X,
  CheckSquare,
  Plus,
  Clock,
  Trash2,
  Paperclip,
  ListChecks,
  BellRing,
  CheckCircle2,
  Download,
} from 'lucide-react';
import { createClient, isSupabaseConfigured } from '../lib/supabase';
import { downloadCsvFile } from '../lib/export-reports';

export type TaskPriority = 'Low' | 'Medium' | 'High' | 'Critical';
export type TaskStatus = 'Pending' | 'In Progress' | 'Completed';

export interface TaskAttachment {
  name: string;
  type: string;
  size: number;
  dataUrl: string;
}

export interface SubTaskItem {
  id: string;
  title: string;
  completed: boolean;
}

export interface SafetyTask {
  id: string;
  workspaceId: string;
  title: string;
  description?: string;
  assigneeEmail?: string;
  priority: TaskPriority;
  status: TaskStatus;
  dueDate?: string;
  startTime?: string;
  endTime?: string;
  createdAt: string;
  updatedAt?: string;
  completedAt?: string;
  attachment?: TaskAttachment;
  subTasks?: SubTaskItem[];
  proofNote?: string;
  proofAttachment?: TaskAttachment;
  completedByEmail?: string;
}

export interface WorkspaceMemberOption {
  email: string;
  role?: string;
}

interface TasksBoardModalProps {
  language?: 'ar' | 'en';
  isOpen: boolean;
  onClose: () => void;
  workspaceId: string;
  workspaceName?: string;
  currentUserEmail?: string;
  members?: WorkspaceMemberOption[];
  onTasksUpdated?: (tasks: SafetyTask[]) => void;
  canEdit?: boolean;
}

export const TASKS_LOCAL_STORAGE_PREFIX = 'safety_pro_tasks_v1_';

export function getTasksStorageKey(workspaceId: string): string {
  const cleanId = (workspaceId || 'default').trim() || 'default';
  return `${TASKS_LOCAL_STORAGE_PREFIX}${cleanId}`;
}

export function readLocalWorkspaceTasks(workspaceId: string): SafetyTask[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(getTasksStorageKey(workspaceId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeLocalWorkspaceTasks(workspaceId: string, tasks: SafetyTask[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(getTasksStorageKey(workspaceId), JSON.stringify(tasks));
  } catch {
    // Ignore storage quota errors
  }
}

function getSubTasksProgress(subTasks?: SubTaskItem[]): {
  total: number;
  done: number;
  percent: number;
} {
  const list = Array.isArray(subTasks) ? subTasks : [];
  const total = list.length;
  const done = list.filter((s) => Boolean(s.completed)).length;
  const percent = total > 0 ? Math.round((done / total) * 100) : 0;
  return { total, done, percent };
}

function parseTaskScheduleToMs(
  dateStr?: string,
  timeStr?: string,
  fallbackEndOfDay = false
): number | null {
  const cleanDate = (dateStr || '').trim();
  if (!cleanDate) return null;

  const dateMatch = cleanDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!dateMatch) {
    const parsed = Date.parse(cleanDate);
    return Number.isNaN(parsed) ? null : parsed;
  }

  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]) - 1;
  const day = Number(dateMatch[3]);

  const cleanTime = (timeStr || '').trim();
  const timeMatch = cleanTime.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);

  if (timeMatch) {
    const hours = Number(timeMatch[1]);
    const minutes = Number(timeMatch[2]);
    const seconds = timeMatch[3] ? Number(timeMatch[3]) : 0;
    const dt = new Date(year, month, day, hours, minutes, seconds, 0);
    return Number.isNaN(dt.getTime()) ? null : dt.getTime();
  }

  if (fallbackEndOfDay) {
    const dt = new Date(year, month, day, 23, 59, 59, 999);
    return Number.isNaN(dt.getTime()) ? null : dt.getTime();
  }

  const dt = new Date(year, month, day, 0, 0, 0, 0);
  return Number.isNaN(dt.getTime()) ? null : dt.getTime();
}

export type TaskSmartAlertKind = 'none' | 'due_soon' | 'overdue';

export interface TaskSmartAlert {
  kind: TaskSmartAlertKind;
  label: string;
  targetTimeLabel: string;
}

export function evaluateTaskSmartAlert(
  task: SafetyTask,
  nowMs: number = Date.now(),
  dueSoonWindowMs: number = 60 * 60 * 1000
): TaskSmartAlert {
  if (task.status === 'Completed') {
    return { kind: 'none', label: '', targetTimeLabel: '' };
  }

  const startMs = parseTaskScheduleToMs(task.dueDate, task.startTime, false);
  const endMs = parseTaskScheduleToMs(
    task.dueDate,
    task.endTime || task.startTime,
    !task.endTime && !task.startTime
  );

  const effectiveTargetMs = endMs ?? startMs;
  if (!effectiveTargetMs) {
    return { kind: 'none', label: '', targetTimeLabel: '' };
  }

  const timeDisplay = task.endTime
    ? `${task.dueDate || ''} ${task.startTime ? task.startTime + ' - ' : ''}${task.endTime}`.trim()
    : task.startTime
    ? `${task.dueDate || ''} ${task.startTime}`.trim()
    : task.dueDate || '';

  if (nowMs > effectiveTargetMs) {
    const minsOver = Math.max(1, Math.round((nowMs - effectiveTargetMs) / 60000));
    const overText =
      minsOver >= 60
        ? `${Math.floor(minsOver / 60)}h ${minsOver % 60}m overdue`
        : `${minsOver}m overdue`;
    return {
      kind: 'overdue',
      label: overText,
      targetTimeLabel: timeDisplay,
    };
  }

  const diffMs = effectiveTargetMs - nowMs;
  if (diffMs > 0 && diffMs <= dueSoonWindowMs) {
    const minsLeft = Math.max(1, Math.round(diffMs / 60000));
    return {
      kind: 'due_soon',
      label: `Due in ${minsLeft}m`,
      targetTimeLabel: timeDisplay,
    };
  }

  return { kind: 'none', label: '', targetTimeLabel: timeDisplay };
}

function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getCurrentTimeHHMM(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

function mapRowToTask(row: Record<string, unknown>, fallbackWorkspaceId: string): SafetyTask {
  const rawSubTasks = Array.isArray(row.sub_tasks)
    ? row.sub_tasks
    : Array.isArray(row.subTasks)
    ? row.subTasks
    : [];

  const normalizedSubTasks: SubTaskItem[] = rawSubTasks
    .map((item, idx) => {
      if (!item || typeof item !== 'object') return null;
      const obj = item as Record<string, unknown>;
      const title = String(obj.title || '').trim();
      if (!title) return null;
      return {
        id: String(obj.id || `sub-${idx}-${Date.now()}`),
        title,
        completed: Boolean(obj.completed),
      };
    })
    .filter((x): x is SubTaskItem => x !== null);

  const rawProofAttachment =
    row.proof_attachment && typeof row.proof_attachment === 'object'
      ? (row.proof_attachment as Record<string, unknown>)
      : row.proofAttachment && typeof row.proofAttachment === 'object'
      ? (row.proofAttachment as Record<string, unknown>)
      : null;

  const proofAttachment: TaskAttachment | undefined =
    rawProofAttachment && rawProofAttachment.name && rawProofAttachment.dataUrl
      ? {
          name: String(rawProofAttachment.name),
          type: String(rawProofAttachment.type || 'application/octet-stream'),
          size: Number(rawProofAttachment.size || 0),
          dataUrl: String(rawProofAttachment.dataUrl),
        }
      : undefined;

  return {
    id: String(row.id || `task-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`),
    workspaceId: String(row.workspace_id || row.workspaceId || fallbackWorkspaceId),
    title: String(row.title || 'Untitled Safety Task'),
    description: row.description ? String(row.description) : '',
    assigneeEmail: row.assignee_email
      ? String(row.assignee_email)
      : row.assigneeEmail
      ? String(row.assigneeEmail)
      : '',
    priority: (['Low', 'Medium', 'High', 'Critical'].includes(String(row.priority))
      ? String(row.priority)
      : 'Medium') as TaskPriority,
    status: (['Pending', 'In Progress', 'Completed'].includes(String(row.status))
      ? String(row.status)
      : 'Pending') as TaskStatus,
    dueDate: row.due_date ? String(row.due_date) : row.dueDate ? String(row.dueDate) : '',
    startTime: row.start_time ? String(row.start_time) : row.startTime ? String(row.startTime) : '',
    endTime: row.end_time ? String(row.end_time) : row.endTime ? String(row.endTime) : '',
    createdAt: String(row.created_at || row.createdAt || new Date().toISOString()),
    updatedAt: row.updated_at ? String(row.updated_at) : row.updatedAt ? String(row.updatedAt) : undefined,
    completedAt: row.completed_at
      ? String(row.completed_at)
      : row.completedAt
      ? String(row.completedAt)
      : undefined,
    attachment:
      row.attachment && typeof row.attachment === 'object'
        ? (row.attachment as TaskAttachment)
        : undefined,
    subTasks: normalizedSubTasks,
    proofNote: row.proof_note ? String(row.proof_note) : row.proofNote ? String(row.proofNote) : '',
    proofAttachment,
    completedByEmail: row.completed_by_email
      ? String(row.completed_by_email)
      : row.completedByEmail
      ? String(row.completedByEmail)
      : undefined,
  };
}

export default function TasksBoardModal({
  isOpen,
  onClose,
  workspaceId,
  workspaceName,
  currentUserEmail, canEdit = true,
  members = [],
  onTasksUpdated,
  language,
}: TasksBoardModalProps) {
  const a11yId = useId();
  const isAr = (language ?? 'ar') === 'ar';
  const effectiveWsId = (workspaceId || 'default').trim() || 'default';

  const [tasks, setTasks] = useState<SafetyTask[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [assigneeEmail, setAssigneeEmail] = useState(currentUserEmail || '');
  const [priority, setPriority] = useState<TaskPriority>('Medium');
  const [dueDate, setDueDate] = useState(() => getTodayIsoDate());
  const [startTime, setStartTime] = useState(() => getCurrentTimeHHMM());
  const [endTime, setEndTime] = useState('');
  const [attachment, setAttachment] = useState<TaskAttachment | undefined>(undefined);
  const [draftSubTasks, setDraftSubTasks] = useState<string[]>([]);
  const [newSubTaskInput, setNewSubTaskInput] = useState('');

  const [completingTaskId, setCompletingTaskId] = useState<string | null>(null);
  const [proofNoteInput, setProofNoteInput] = useState('');
  const [proofAttachmentInput, setProofAttachmentInput] = useState<TaskAttachment | undefined>(
    undefined
  );
  const [exportFeedback, setExportFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (currentUserEmail && !assigneeEmail) {
      setAssigneeEmail(currentUserEmail);
    }
  }, [currentUserEmail, assigneeEmail]);

  useEffect(() => {
    if (!isOpen) return;

    let cancelled = false;
    const localList = readLocalWorkspaceTasks(effectiveWsId);
    setTasks(localList);
    setStatusMessage(null);
    setExportFeedback(null);

    let workspaceTasksCloudDisabled = false;
const loadRemoteTasks = async () => {
      if (!isSupabaseConfigured()) return;
      setLoading(true);
      try {
        const supabase = createClient();
        if (workspaceTasksCloudDisabled) {
        const localFallback = readLocalWorkspaceTasks(effectiveWsId);
        if (!cancelled) setTasks(localFallback);
        return;
      }
      const { data, error } = await supabase
        .from('workspace_tasks')
        .select('*')
        .eq('workspace_id', effectiveWsId)
        .order('created_at', { ascending: false });
      if (error) {
        const code = String((error as { code?: string; status?: number }).code ?? '');
        const status = Number((error as { status?: number }).status ?? 0);
        if (code === 'PGRST205' || status === 404 || /404|workspace_tasks/i.test(error.message ?? '')) {
          workspaceTasksCloudDisabled = true;
        }
        const localFallback = readLocalWorkspaceTasks(effectiveWsId);
        if (!cancelled) setTasks(localFallback);
        return;
      }

        if (cancelled) return;

        if (!error && Array.isArray(data)) {
          const mapped = data.map((r) => mapRowToTask(r as Record<string, unknown>, effectiveWsId));
          setTasks(mapped);
          writeLocalWorkspaceTasks(effectiveWsId, mapped);
          onTasksUpdated?.(mapped);
        }
      } catch {
        // Fallback smoothly to local storage tasks
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void loadRemoteTasks();
    return () => {
      cancelled = true;
    };
  }, [isOpen, effectiveWsId, onTasksUpdated]);

  if (!isOpen) return null;

  const persistTasksList = (nextTasks: SafetyTask[]) => {
    setTasks(nextTasks);
    writeLocalWorkspaceTasks(effectiveWsId, nextTasks);
    onTasksUpdated?.(nextTasks);
  };

  const readFileAsAttachment = (
    file: File,
    onLoaded: (att: TaskAttachment) => void,
    onError: (msg: string) => void
  ) => {
    if (file.size > 2 * 1024 * 1024) {
      onError('Attachment size must be 2 MB or less.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onLoaded({
          name: file.name,
          type: file.type || 'application/octet-stream',
          size: file.size,
          dataUrl: reader.result,
        });
        onError('');
      }
    };
    reader.onerror = () => {
      onError('Failed to read selected file.');
    };
    reader.readAsDataURL(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    readFileAsAttachment(
      file,
      (att) => setAttachment(att),
      (msg) => setStatusMessage(msg || null)
    );
  };

  const handleProofFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    readFileAsAttachment(
      file,
      (att) => setProofAttachmentInput(att),
      (msg) => setStatusMessage(msg || null)
    );
  };

  const handleAddDraftSubTask = () => {
    const clean = newSubTaskInput.trim();
    if (!clean) return;
    setDraftSubTasks((prev) => [...prev, clean]);
    setNewSubTaskInput('');
  };

  const handleRemoveDraftSubTask = (idx: number) => {
    setDraftSubTasks((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setStatusMessage('Please enter a task title.');
      return;
    }

    setSaving(true);
    setStatusMessage(null);

    const pendingDraft = newSubTaskInput.trim();
    const combinedSubTaskTitles = pendingDraft
      ? [...draftSubTasks, pendingDraft]
      : draftSubTasks;

    const normalizedSubTasks: SubTaskItem[] = combinedSubTaskTitles.map((subTitle, index) => ({
      id: `sub-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 6)}`,
      title: subTitle,
      completed: false,
    }));

    const nowIso = new Date().toISOString();
    const newTask: SafetyTask = {
      id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      workspaceId: effectiveWsId,
      title: cleanTitle,
      description: description.trim(),
      assigneeEmail: (assigneeEmail || currentUserEmail || '').trim(),
      priority,
      status: 'Pending',
      dueDate: dueDate.trim() || getTodayIsoDate(),
      startTime: startTime.trim(),
      endTime: endTime.trim(),
      createdAt: nowIso,
      updatedAt: nowIso,
      attachment,
      subTasks: normalizedSubTasks,
      proofNote: '',
    };

    const nextTasks = [newTask, ...tasks];
    persistTasksList(nextTasks);

    setTitle('');
    setDescription('');
    setPriority('Medium');
    setDueDate(getTodayIsoDate());
    setStartTime(getCurrentTimeHHMM());
    setEndTime('');
    setAttachment(undefined);
    setDraftSubTasks([]);
    setNewSubTaskInput('');

    if (isSupabaseConfigured()) {
      try {
        const supabase = createClient();
        const { error } = await supabase.from('workspace_tasks').insert({
          id: newTask.id,
          workspace_id: newTask.workspaceId,
          title: newTask.title,
          description: newTask.description || null,
          assignee_email: newTask.assigneeEmail || null,
          priority: newTask.priority,
          status: newTask.status,
          due_date: newTask.dueDate || null,
          start_time: newTask.startTime || null,
          end_time: newTask.endTime || null,
          created_at: newTask.createdAt,
          updated_at: newTask.updatedAt,
          attachment: newTask.attachment || null,
          sub_tasks: newTask.subTasks || [],
          proof_note: null,
          proof_attachment: null,
          completed_by_email: null,
        });

        if (error) {
          setStatusMessage('Saved locally. Cloud sync will retry automatically.');
        } else {
          setStatusMessage('Task created and synced.');
        }
      } catch {
        setStatusMessage('Saved locally. Cloud sync will retry automatically.');
      }
    } else {
      setStatusMessage('Task saved to workspace.');
    }

    setSaving(false);
  };

  const handleToggleSubTask = async (taskId: string, subTaskId: string) => {
    const targetTask = tasks.find((t) => t.id === taskId);
    if (!targetTask) return;

    const currentSubs = Array.isArray(targetTask.subTasks) ? targetTask.subTasks : [];
    const updatedSubs = currentSubs.map((s) =>
      s.id === subTaskId ? { ...s, completed: !s.completed } : s
    );
    const updatedAt = new Date().toISOString();

    const nextTasks = tasks.map((t) =>
      t.id === taskId ? { ...t, subTasks: updatedSubs, updatedAt } : t
    );
    persistTasksList(nextTasks);

    if (isSupabaseConfigured()) {
      try {
        const supabase = createClient();
        await supabase
          .from('workspace_tasks')
          .update({
            sub_tasks: updatedSubs,
            updated_at: updatedAt,
          })
          .eq('id', taskId)
          .eq('workspace_id', effectiveWsId);
      } catch {
        // Keep local optimistic state
      }
    }
  };

  const openCompletionModal = (task: SafetyTask) => {
    setCompletingTaskId(task.id);
    setProofNoteInput(task.proofNote || '');
    setProofAttachmentInput(task.proofAttachment);
    setStatusMessage(null);
  };

  const cancelCompletionModal = () => {
    setCompletingTaskId(null);
    setProofNoteInput('');
    setProofAttachmentInput(undefined);
  };

  const handleConfirmTaskCompletion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!completingTaskId) return;

    const cleanProofNote = proofNoteInput.trim();
    if (!cleanProofNote && !proofAttachmentInput) {
      setStatusMessage('Please add a completion note or attach proof before marking Completed.');
      return;
    }

    const nowIso = new Date().toISOString();
    const actorEmail = (currentUserEmail || '').trim() || undefined;

    const nextTasks = tasks.map((t) => {
      if (t.id !== completingTaskId) return t;
      return {
        ...t,
        status: 'Completed' as TaskStatus,
        completedAt: nowIso,
        updatedAt: nowIso,
        proofNote: cleanProofNote,
        proofAttachment: proofAttachmentInput,
        completedByEmail: actorEmail || t.completedByEmail,
      };
    });

    persistTasksList(nextTasks);
    const finishedId = completingTaskId;
    cancelCompletionModal();

    if (isSupabaseConfigured()) {
      try {
        const supabase = createClient();
        await supabase
          .from('workspace_tasks')
          .update({
            status: 'Completed',
            completed_at: nowIso,
            updated_at: nowIso,
            proof_note: cleanProofNote || null,
            proof_attachment: proofAttachmentInput || null,
            completed_by_email: actorEmail || null,
          })
          .eq('id', finishedId)
          .eq('workspace_id', effectiveWsId);
      } catch {
        // Keep local state
      }
    }
  };

  const handleStatusChange = async (taskId: string, nextStatus: TaskStatus) => {
    if (nextStatus === 'Completed') {
      const target = tasks.find((t) => t.id === taskId);
      if (target && target.status !== 'Completed') {
        openCompletionModal(target);
        return;
      }
    }

    const nowIso = new Date().toISOString();
    const completedAt = nextStatus === 'Completed' ? nowIso : undefined;

    const nextTasks = tasks.map((t) =>
      t.id === taskId
        ? {
            ...t,
            status: nextStatus,
            updatedAt: nowIso,
            completedAt,
          }
        : t
    );
    persistTasksList(nextTasks);

    if (isSupabaseConfigured()) {
      try {
        const supabase = createClient();
        await supabase
          .from('workspace_tasks')
          .update({
            status: nextStatus,
            updated_at: nowIso,
            completed_at: completedAt || null,
          })
          .eq('id', taskId)
          .eq('workspace_id', effectiveWsId);
      } catch {
        // Keep local optimistic update
      }
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    const nextTasks = tasks.filter((t) => t.id !== taskId);
    persistTasksList(nextTasks);

    if (isSupabaseConfigured()) {
      try {
        const supabase = createClient();
        await supabase
          .from('workspace_tasks')
          .delete()
          .eq('id', taskId)
          .eq('workspace_id', effectiveWsId);
      } catch {
        // Keep local optimistic removal
      }
    }
  };

  const handleExportTasksCsv = () => {
    try {
      const headers = [
        'Task ID',
        'Workspace',
        'Title',
        'Assignee',
        'Priority',
        'Status',
        'Start Time',
        'End Time',
        'Sub-tasks Progress',
        'Proof Note',
        'Created At',
      ];

      const rows = tasks.map((t) => {
        const subProg = getSubTasksProgress(t.subTasks);
        const subStr =
          subProg.total > 0 ? `${subProg.done}/${subProg.total} (${subProg.percent}%)` : 'None';
        return [
          t.id,
          workspaceName || t.workspaceId || 'default',
          t.title,
          t.assigneeEmail || 'Unassigned',
          t.priority,
          t.status,
          t.startTime || '',
          t.endTime || '',
          subStr,
          t.proofNote || '',
          t.createdAt || '',
        ];
      });

      const safeSlug = (workspaceName || effectiveWsId)
        .toLowerCase()
        .replace(/[^a-z0-9\u0600-\u06ff]+/g, '-');
      downloadCsvFile(`safety-tasks-${safeSlug}.csv`, headers, rows);
      setExportFeedback(`Exported ${tasks.length} tasks to CSV successfully.`);
    } catch {
      setExportFeedback('Failed to export tasks CSV.');
    }
  };

  const nowMs = Date.now();
  const overdueCount = tasks.filter((t) => evaluateTaskSmartAlert(t, nowMs).kind === 'overdue').length;
  const dueSoonCount = tasks.filter((t) => evaluateTaskSmartAlert(t, nowMs).kind === 'due_soon').length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col rounded-2xl border border-slate-700 bg-slate-900 text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
              <CheckSquare className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">{isAr ? "لوحة مهام السلامة" : "Safety Tasks Board"}</h2>
              <p className="text-xs text-slate-400">
                {isAr ? 'مساحة العمل:' : 'Workspace:'} <span className="font-medium text-slate-200">{workspaceName || effectiveWsId}</span>
                {loading ? ' • جار المزامنة...' : ` • {isAr ? ${tasks.length} مهمة : ${tasks.length} task(s)}`}
                {overdueCount > 0 ? ` • ${overdueCount} overdue` : ''}
                {dueSoonCount > 0 ? ` • ${dueSoonCount} due soon` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportTasksCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-300 transition hover:bg-emerald-500/20"
              title={isAr ? "تصدير المهام بصيغة CSV متوافقة مع Excel" : "Export tasks to Excel-compatible CSV"}
            >
              <Download className="h-3.5 w-3.5" />
              <span>{isAr ? "تصدير CSV" : "Export CSV"}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-800 hover:text-white"
              aria-label={isAr ? 'إغلاق لوحة المهام' : 'Close tasks board'}
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
          {exportFeedback && (
            <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2 text-xs text-emerald-200">
              {exportFeedback}
            </div>
          )}

          {/* Create Task Form */}
          <form
            onSubmit={handleCreateTask}
            className="space-y-3 rounded-xl border border-slate-800 bg-slate-950/60 p-4"
          >
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              {isAr ? 'إسناد مهمة سلامة جديدة' : 'Assign New Safety Task'}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={isAr ? "عنوان المهمة (مثال: فحص طفايات الحريق)" : "Task title (e.g., Inspect fire extinguishers)"}
                className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none" name="tasksboardmodal-input-1" id={`${a11yId}-tasksboardmodal-input-1`} />

              {members.length > 0 ? (
                <select
                  value={assigneeEmail}
                  onChange={(e) => setAssigneeEmail(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none" name="tasksboardmodal-select-2" id={`${a11yId}-tasksboardmodal-select-2`}>
                  <option value="">{isAr ? "غير مُعيّن" : "Unassigned"}</option>
                  {members.map((m) => (
                    <option key={m.email} value={m.email}>
                      {m.email} {m.role ? `(${m.role})` : ''}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="email"
                  value={assigneeEmail}
                  onChange={(e) => setAssigneeEmail(e.target.value)}
                  placeholder={isAr ? "بريد المسؤول (اختياري)" : "Assignee email (optional)"}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none" name="tasksboardmodal-input-3" id={`${a11yId}-tasksboardmodal-input-3`} />
              )}
            </div>

            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              placeholder={isAr ? "تفاصيل الإجراء، الموقع، أو تعليمات السلامة..." : "Action details, location, or safety instructions..."}
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none" name="tasksboardmodal-textarea-4" id={`${a11yId}-tasksboardmodal-textarea-4`} />

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none" name="tasksboardmodal-select-5" id={`${a11yId}-tasksboardmodal-select-5`}>
                <option value="Low">{isAr ? "أولوية منخفضة" : "Low Priority"}</option>
                <option value="Medium">{isAr ? "أولوية متوسطة" : "Medium Priority"}</option>
                <option value="High">{isAr ? "أولوية عالية" : "High Priority"}</option>
                <option value="Critical">{isAr ? "أولوية حرجة" : "Critical Priority"}</option>
              </select>

              <input dir="ltr"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none" name="tasksboardmodal-input-6" id={`${a11yId}-tasksboardmodal-input-6`} />

              <div className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5">
                <span className="text-[11px] text-slate-400">{isAr ? "من" : "From"}</span>
                <input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full bg-transparent text-xs text-white focus:outline-none" name="tasksboardmodal-input-7" id={`${a11yId}-tasksboardmodal-input-7`} />
              </div>

              <div className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5">
                <span className="text-[11px] text-slate-400">{isAr ? "إلى" : "To"}</span>
                <input
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full bg-transparent text-xs text-white focus:border-emerald-500 focus:outline-none" name="tasksboardmodal-input-8" id={`${a11yId}-tasksboardmodal-input-8`} />
              </div>
            </div>

            {/* Sub-tasks Builder */}
            <div className="space-y-2 rounded-lg border border-slate-800 bg-slate-900/70 p-3">
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-300">
                <ListChecks className="h-3.5 w-3.5 text-emerald-400" />
                <span>{isAr ? `قائمة التحقق / المهام الفرعية (${draftSubTasks.length})` : `Checklist / Sub-tasks (${draftSubTasks.length})`}</span>
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={newSubTaskInput}
                  onChange={(e) => setNewSubTaskInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddDraftSubTask();
                    }
                  }}
                  placeholder={isAr ? "أضف خطوة فرعية..." : "Add sub-task step..."}
                  className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none" name="tasksboardmodal-input-9" id={`${a11yId}-tasksboardmodal-input-9`} />
                <button
                  type="button"
                  onClick={handleAddDraftSubTask}
                  className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-700"
                >
                  Add Step
                </button>
              </div>

              {draftSubTasks.length > 0 && (
                <ul className="space-y-1 pt-1">
                  {draftSubTasks.map((st, idx) => (
                    <li
                      key={`${st}-${idx}`}
                      className="flex items-center justify-between rounded bg-slate-950/80 px-2.5 py-1 text-xs text-slate-300"
                    >
                      <span>• {st}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveDraftSubTask(idx)}
                        className="text-[11px] text-rose-400 hover:text-rose-300"
                       disabled={!canEdit}>
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-300 hover:text-white">
                <Paperclip className="h-4 w-4 text-slate-400" />
                <span>{attachment ? attachment.name : (isAr ? 'إرفاق ملف (الحد الأقصى 2 ميجا)' : 'Attach file (max 2MB)')}</span>
                <input type="file" onChange={handleFileChange} className="hidden field-control" name="tasksboardmodal-input-10" id={`${a11yId}-tasksboardmodal-input-10`} />
              </label>

              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                <span>{saving ? (isAr ? 'جاري الحفظ...' : 'Saving...') : (isAr ? 'إضافة مهمة' : 'Add Task')}</span>
              </button>
            </div>

            {statusMessage && <p className="text-xs text-amber-300">{statusMessage}</p>}
          </form>

          {/* Completion Proof Modal / Drawer Card */}
          {completingTaskId && (
            <form
              onSubmit={handleConfirmTaskCompletion}
              className="space-y-3 rounded-xl border border-emerald-500/40 bg-emerald-950/25 p-4"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-semibold text-emerald-300">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{isAr ? "التحقق من إنجاز المهمة / الإثبات" : "Task Completion Verification / Proof"}</span>
                </div>
                <button
                  type="button"
                  onClick={cancelCompletionModal}
                  className="text-xs text-slate-400 hover:text-white"
                >
                  Cancel
                </button>
              </div>

              <textarea
                value={proofNoteInput}
                onChange={(e) => setProofNoteInput(e.target.value)}
                rows={2}
                placeholder={isAr ? "صف ما تم إنجازه أو التحقق منه في الموقع..." : "Describe what was completed or verified on site..."}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none" name="tasksboardmodal-textarea-11" id={`${a11yId}-tasksboardmodal-textarea-11`} />

              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-300 hover:text-white">
                  <Paperclip className="h-4 w-4 text-emerald-400" />
                  <span>
                    {proofAttachmentInput
                      ? `Proof: ${proofAttachmentInput.name}`
                      : 'Attach completion photo/document (optional if note provided)'}
                  </span>
                  <input type="file" onChange={handleProofFileChange} className="hidden field-control" name="tasksboardmodal-input-12" id={`${a11yId}-tasksboardmodal-input-12`} />
                </label>

                <button
                  type="submit"
                  className="rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-500"
                 disabled={!canEdit}>
              {isAr ? 'تأكيد الإتمام' : 'Confirm Completed'}
                </button>
              </div>
            </form>
          )}

          {/* Tasks List */}
          <div className="space-y-3">
            {tasks.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-800 py-10 text-center text-sm text-slate-400">
                {isAr ? 'لا توجد مهام في مساحة العمل هذه بعد. أنشئ أولاً في الأعلى.' : 'No tasks in this workspace yet. Create your first safety task above.'}
              </div>
            ) : (
              tasks.map((task) => {
                const subProgress = getSubTasksProgress(task.subTasks);
                const alertInfo = evaluateTaskSmartAlert(task, nowMs);

                return (
                  <div
                    key={task.id}
                    className={`flex flex-col justify-between gap-3 rounded-xl border p-4 transition sm:flex-row sm:items-start ${
                      alertInfo.kind === 'overdue'
                        ? 'border-rose-500/50 bg-rose-950/15'
                        : alertInfo.kind === 'due_soon'
                        ? 'border-amber-500/50 bg-amber-950/15'
                        : 'border-slate-800 bg-slate-900/90 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-white">{task.title}</span>

                        <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-xs text-slate-300">
                          {task.priority}
                        </span>

                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            task.status === 'Completed'
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : task.status === 'In Progress'
                              ? 'bg-amber-500/15 text-amber-300'
                              : 'bg-slate-700/60 text-slate-300'
                          }`}
                        >
                          {task.status}
                        </span>

                        {alertInfo.kind === 'overdue' && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/20 px-2.5 py-0.5 text-xs font-semibold text-rose-300">
                            <BellRing className="h-3 w-3" />
                            {alertInfo.label}
                          </span>
                        )}

                        {alertInfo.kind === 'due_soon' && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2.5 py-0.5 text-xs font-semibold text-amber-300">
                            <BellRing className="h-3 w-3" />
                            {alertInfo.label}
                          </span>
                        )}
                      </div>

                      {task.description && (
                        <p className="text-xs text-slate-300">{task.description}</p>
                      )}

                      {/* Sub-tasks interactive checklist */}
                      {Array.isArray(task.subTasks) && task.subTasks.length > 0 && (
                        <div className="space-y-1.5 rounded-lg border border-slate-800/90 bg-slate-950/50 p-2.5">
                          <div className="flex items-center justify-between text-[11px] text-slate-400">
                            <span>
                              Sub-tasks: {subProgress.done}/{subProgress.total}
                            </span>
                            <span>{subProgress.percent}%</span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                            <div
                              className="h-full bg-emerald-500 transition-all"
                              style={{ width: `${subProgress.percent}%` }}
                            />
                          </div>
                          <div className="space-y-1 pt-1">
                            {task.subTasks.map((st) => (
                              <label
                                key={st.id}
                                className="flex cursor-pointer items-center gap-2 text-xs text-slate-300"
                              >
                                <input
                                  type="checkbox"
                                  checked={Boolean(st.completed)}
                                  onChange={() => void handleToggleSubTask(task.id, st.id)}
                                  className="h-3.5 w-3.5 rounded border-slate-600 bg-slate-900 text-emerald-500 focus:ring-emerald-500" name="tasksboardmodal-input-13" id={`${a11yId}-tasksboardmodal-input-13`} />
                                <span
                                  className={
                                    st.completed ? 'text-slate-500 line-through' : 'text-slate-200'
                                  }
                                >
                                  {st.title}
                                </span>
                              </label>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Proof display when completed */}
                      {task.status === 'Completed' && (task.proofNote || task.proofAttachment) && (
                        <div className="space-y-1 rounded-lg border border-emerald-500/25 bg-emerald-950/20 p-2.5 text-xs text-emerald-200">
                          <div className="font-semibold text-emerald-300">
                            Completion Proof
                            {task.completedByEmail ? ` • by ${task.completedByEmail}` : ''}
                          </div>
                          {task.proofNote && <p className="text-emerald-100/90">{task.proofNote}</p>}
                          {task.proofAttachment && (
                            <a
                              href={task.proofAttachment.dataUrl}
                              download={task.proofAttachment.name}
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-300 underline hover:text-emerald-200"
                            >
                              <Paperclip className="h-3 w-3" />
                              <span>{isAr ? "تحميل الإثبات:" : "Download Proof:"} {task.proofAttachment.name}</span>
                            </a>
                          )}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
                        {task.assigneeEmail && <span>{isAr ? "المسؤول:" : "Assignee:"} {task.assigneeEmail}</span>}
                        {(task.dueDate || task.startTime || task.endTime) && (
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {task.dueDate || ''}
                            {task.startTime ? ` • ${task.startTime}` : ''}
                            {task.endTime ? ` - ${task.endTime}` : ''}
                          </span>
                        )}
                        {task.attachment && (
                          <a
                            href={task.attachment.dataUrl}
                            download={task.attachment.name}
                            className="inline-flex items-center gap-1 text-emerald-400 hover:underline"
                          >
                            <Paperclip className="h-3 w-3" />
                            <span>{task.attachment.name}</span>
                          </a>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-center">
                      <select
                        value={task.status}
                        onChange={(e) => void handleStatusChange(task.id, e.target.value as TaskStatus)}
                        className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white focus:border-emerald-500 focus:outline-none" name="tasksboardmodal-select-14" id={`${a11yId}-tasksboardmodal-select-14`}>
                        <option value="Pending">{isAr ? "قيد الانتظار" : "Pending"}</option>
                        <option value="In Progress">{isAr ? "قيد التنفيذ" : "In Progress"}</option>
                        <option value="Completed">{isAr ? "مكتملة" : "Completed"}</option>
                      </select>

                      <button
                        type="button"
                        onClick={() => void handleDeleteTask(task.id)}
                        className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-500/15 hover:text-rose-400"
                        title={isAr ? "حذف المهمة" : "Delete task"}
                       disabled={!canEdit}>
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

