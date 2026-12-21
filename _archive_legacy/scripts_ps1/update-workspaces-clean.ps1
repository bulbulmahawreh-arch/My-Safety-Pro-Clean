$ErrorActionPreference = "Stop"
$svcPath = Join-Path (Get-Location) "src\services\safetyStorageService.ts"
$content = [System.IO.File]::ReadAllText($svcPath)

$startMarker = "export async function loadUserWorkspaces"
$endMarker   = "function isUuidWorkspaceId"

$sIdx = $content.IndexOf($startMarker)
$eIdx = $content.IndexOf($endMarker)
if ($sIdx -lt 0 -or $eIdx -lt 0 -or $eIdx -le $sIdx) {
  throw "تعذر تحديد حدود الدالتين بدقة."
}

$cleanBlock = @'
function readLocalWorkspaces(): WorkspaceItem[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem('msp_local_workspaces_v1');
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalWorkspace(item: WorkspaceItem): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const current = readLocalWorkspaces().filter((w) => w.id !== item.id);
    current.push(item);
    window.localStorage.setItem('msp_local_workspaces_v1', JSON.stringify(current));
  } catch {}
}

export async function loadUserWorkspaces(): Promise<WorkspaceItem[]> {
  const localList = readLocalWorkspaces();
  if (!isSupabaseConfigured()) return localList;

  try {
    const supabase = createClient();
    const { data: userData } = await supabase.auth.getUser();
    const user = userData?.user;
    if (!user) return localList;

    const { data, error } = await supabase
      .from('workspace_members')
      .select('role, workspaces ( id, name, slug )')
      .eq('user_id', user.id);

    if (error || !data) return localList;

    const mapped = data
      .map((row: any) => {
        const ws = Array.isArray(row.workspaces) ? row.workspaces[0] : row.workspaces;
        if (!ws?.id) return null;
        return {
          id: ws.id,
          name: ws.name,
          slug: ws.slug ?? null,
          role: row.role ?? 'member',
        } as WorkspaceItem;
      })
      .filter((item): item is WorkspaceItem => Boolean(item));

    const existingIds = new Set(mapped.map((w) => w.id));
    for (const lw of localList) {
      if (lw && lw.id && !existingIds.has(lw.id)) {
        mapped.push(lw);
        existingIds.add(lw.id);
      }
    }
    return mapped;
  } catch {
    return localList;
  }
}

export async function createWorkspace(name: string): Promise<WorkspaceItem | null> {
  const cleanName = name.trim();
  if (!cleanName) return null;

  const slug = ${cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'workspace'}-;

  if (isSupabaseConfigured()) {
    try {
      const supabase = createClient();
      const { data: userData } = await supabase.auth.getUser();
      const user = userData?.user;

      if (user) {
        const { data: wsData, error: wsError } = await supabase
          .from('workspaces')
          .insert({ name: cleanName, slug, owner_id: user.id })
          .select('id, name, slug')
          .single();

        if (!wsError && wsData) {
          await supabase.from('workspace_members').insert({
            workspace_id: wsData.id,
            user_id: user.id,
            role: 'owner',
          });

          const created: WorkspaceItem = {
            id: wsData.id,
            name: wsData.name,
            slug: wsData.slug ?? null,
            role: 'owner',
          };
          saveLocalWorkspace(created);
          return created;
        }
      }
    } catch {}
  }

  const localCreated: WorkspaceItem = {
    id: local-,
    name: cleanName,
    slug,
    role: 'owner',
  };
  saveLocalWorkspace(localCreated);
  return localCreated;
}

'@

$newContent = $content.Substring(0, $sIdx) + $cleanBlock + $content.Substring($eIdx)
$utf8Bom = New-Object System.Text.UTF8Encoding $true
[System.IO.File]::WriteAllText($svcPath, $newContent, $utf8Bom)
Write-Host "CLEAN_WORKSPACES_UPDATED_OK"
