{/* شريط التنقل السفلي الثابت لليد الواحدة */}
      <nav
        aria-label="التنقل السفلي"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 px-1.5 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] backdrop-blur"
      >
        <div
          className="grid gap-1"
          style={{ gridTemplateColumns: 'repeat(5, minmax(0, 1fr))' }}
        >
          {navItems.slice(0, 5).map((item) => {
            const isActive = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={item.onClick}
                className={`flex h-12 w-full min-w-0 items-center justify-center overflow-hidden rounded-xl px-1 font-sans text-[11px] font-semibold leading-none tracking-normal whitespace-nowrap transition ${
                  isActive
                    ? 'bg-orange-50/80 text-orange-600'
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <span className="block w-full truncate text-center">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>