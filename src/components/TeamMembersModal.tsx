import { useId } from 'react';
'use client';

import React, { useEffect, useState } from 'react';
import { X, Users, UserPlus, Trash2 } from 'lucide-react';
import { createClient, isSupabaseConfigured } from '../lib/supabase';

export type MemberRole = 'Admin' | 'Safety Officer' | 'Member';

export interface WorkspaceMember {
  id: string;
  workspaceId: string;
  email: string;
  fullName?: string;
  role: MemberRole;
  createdAt?: string;
}

interface TeamMembersModalProps {
  isOpen: boolean;
  onClose: () => void;
  workspaceId: string | null | undefined;
  workspaceName?: string;
  canEdit?: boolean;

}

const STORAGE_PREFIX = 'msp_team_members_v1_';

function readLocalMembers(wsId: string): WorkspaceMember[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(STORAGE_PREFIX + wsId);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as WorkspaceMember[]) : [];
  } catch {
    return [];
  }
}

function writeLocalMembers(wsId: string, list: WorkspaceMember[]): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(STORAGE_PREFIX + wsId, JSON.stringify(list));
  } catch {}
}

const isValidWorkspaceUuid = (value?: string | null): boolean =>
  typeof value === 'string' &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value.trim());
export default function TeamMembersModal({
  isOpen,
  onClose,
  workspaceId,
  workspaceName,
}: TeamMembersModalProps) {
  const a11yId = useId();
  const canEdit = true;
  const effectiveWsId = workspaceId || 'default';
  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<MemberRole>('Safety Officer');
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setStatusMsg(null);
    const localList = readLocalMembers(effectiveWsId);
    setMembers(localList);

    if (isSupabaseConfigured() && isValidWorkspaceUuid(workspaceId)) {
      const supabase = createClient();
      supabase
        .from('workspace_members')
        .select('*')
        .eq('workspace_id', workspaceId)
        .then(({ data, error }) => {
          if (!error && Array.isArray(data) && data.length > 0) {
const mapped: WorkspaceMember[] = data.map((row: any) => ({
              id: String(row.id),
              workspaceId: String(row.workspace_id || workspaceId),
              email: String(row.email || ''),
              fullName: row.full_name ? String(row.full_name) : undefined,
              role: (row.role as MemberRole) || 'Member',
              createdAt: row.created_at ? String(row.created_at) : undefined,
            }));
            setMembers(mapped);
            writeLocalMembers(effectiveWsId, mapped);
          }
        })
        .then(undefined, () => {});
    }
  }, [isOpen, effectiveWsId, workspaceId]);

  if (!isOpen) return null;

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) return;

    setSaving(true);
    const newMember: WorkspaceMember = {
      id: 'mem-' + Date.now(),
      workspaceId: effectiveWsId,
      email: cleanEmail,
      fullName: fullName.trim() || undefined,
      role,
      createdAt: new Date().toISOString(),
    };

    const updated = [...members.filter((m) => m.email !== cleanEmail), newMember];
    setMembers(updated);
    writeLocalMembers(effectiveWsId, updated);

    if (isSupabaseConfigured() && isValidWorkspaceUuid(workspaceId)) {
      try {
        const supabase = createClient();
        await supabase.from('workspace_members').insert({
          workspace_id: workspaceId,
          email: cleanEmail,
          full_name: fullName.trim() || null,
          role,
        });
      } catch {}
    }

    setEmail('');
    setFullName('');
    setRole('Safety Officer');
    setSaving(false);
    setStatusMsg('Member added to team.');
  };

  const handleRemoveMember = async (id: string) => {
    const updated = members.filter((m) => m.id !== id);
    setMembers(updated);
    writeLocalMembers(effectiveWsId, updated);

    if (isSupabaseConfigured() && isValidWorkspaceUuid(workspaceId)) {
      try {
        const supabase = createClient();
        await supabase.from('workspace_members').delete().eq('id', id);
      } catch {}
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
      <div className="w-full max-w-lg rounded-2xl border border-slate-700 bg-slate-900 p-6 text-slate-100 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-emerald-400" />
            <div>
              <h2 className="text-base font-bold">Team Members & Roles</h2>
              <p className="text-xs text-slate-400">Workspace: {workspaceName || 'All / Local'}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white" aria-label="إغلاق">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleAddMember} className="mb-4 grid grid-cols-1 gap-2 sm:grid-cols-12">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="member@company.com"
            className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs text-white placeholder-slate-400 focus:border-emerald-500 focus:outline-none sm:col-span-5" name="teammembersmodal-input-1" id={`${a11yId}-teammembersmodal-input-1`} />
          <input
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="الاسم (اختياري)"
            className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs text-white placeholder-slate-400 focus:border-emerald-500 focus:outline-none sm:col-span-3" name="teammembersmodal-input-2" id={`${a11yId}-teammembersmodal-input-2`} />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as MemberRole)}
            className="rounded-xl border border-slate-700 bg-slate-800 px-2 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none sm:col-span-2" name="teammembersmodal-select-3" id={`${a11yId}-teammembersmodal-select-3`}>
            <option value="Admin">مسؤول نظام</option>
            <option value="Safety Officer">مسؤول سلامة</option>
            <option value="Member">عضو</option>
          </select>
          <button
            type="submit"
            disabled={saving}
            className="flex items-center justify-center gap-1 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50 sm:col-span-2"
          >
            <UserPlus className="h-3.5 w-3.5" />
            <span>إضافة</span>
          </button>
        </form>

        {statusMsg && (
          <div className="mb-3 rounded-xl border border-emerald-700/60 bg-emerald-950/40 px-3 py-1.5 text-xs text-emerald-200">
            {statusMsg}
          </div>
        )}

        <div className="max-h-60 space-y-2 overflow-y-auto">
          {members.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-4 text-center text-xs text-slate-400">
              No team members added yet for this workspace.
            </div>
          ) : (
            members.map((m) => (
              <div key={m.id} className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-800/60 px-3 py-2">
                <div>
                  <div className="text-xs font-semibold text-white">{m.email}</div>
                  <div className="text-[11px] text-slate-400">
                    {m.fullName ? m.fullName + ' ? ' : ''}Role: <span className="text-emerald-300">{m.role}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemoveMember(m.id)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-950/50 hover:text-rose-300"
                  title="إزالة العضو"
                 disabled={!canEdit}>
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

