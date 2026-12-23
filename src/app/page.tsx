<header className="min-w-0 max-w-full overflow-hidden rounded-2xl border border-cyan-200 bg-white p-4 shadow-sm">
            <div className="flex flex-col gap-3 border-b border-cyan-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <div className="shrink-0 rounded-xl p-1">
                  <BrandLogo compact />
                </div>
                <div className="min-w-0 flex-1">
                  <h1 className="truncate text-lg font-bold text-cyan-950 sm:text-xl">
                    {isAr ? 'منصة السلامة والصحة المهنية' : 'Safety & HSE Platform'}
                  </h1>
                  <p className="truncate text-xs text-cyan-700">
                    {isAr
                      ? 'تنسيق سماوي متوازن موحد — متابعة المخاطر والعيادة والتصاريح والتدريب'
                      : 'Unified light-cyan HSE workspace'}
                  </p>
                </div>
              </div>

              {workspaces.length > 0 && (
                <select
                  value={activeWorkspaceId ?? ''}
                  onChange={(e) => setActiveWorkspaceId(e.target.value || null)}
                  className="max-w-full shrink-0 rounded-xl border border-cyan-300 bg-cyan-50 px-3 py-2 text-xs font-medium text-cyan-950"
                >
                  <option value="">{isAr ? 'الكل / غير محدد' : 'All / Unassigned'}</option>
                  {workspaces.map((ws) => (
                    <option key={ws.id} value={ws.id}>
                      {ws.name}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <nav className="mt-3 flex min-w-0 max-w-full flex-nowrap items-center gap-2 overflow-x-auto scroll-px-2 px-2 pb-1">
              {navItems.map((item) => {
                const selected = activeTab === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setActiveTab(item.key)}
                    className={`inline-flex min-h-[2.5rem] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                      selected
                        ? 'bg-[#0369a1] text-white shadow-sm shadow-cyan-200'
                        : 'border border-[#6ba8c2] bg-[#d6ebf5] text-[#0b2e3d] hover:bg-[#bfe0ef]'
                    }`}
                  >
                    {(() => {
                      const IconComp = (item as any).icon;
                      return IconComp ? <IconComp className="h-5 w-5 shrink-0" /> : null;
                    })()}
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </header>