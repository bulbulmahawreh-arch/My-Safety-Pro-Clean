<div className="mb-2 md:hidden">
          <MobileNavMenu
            workspaceLabel={activeWorkspaceLabel}
            onOpenPermit={() => openEquipmentSection('permits')}
            onOpenReports={() => setActiveTab('risk_analysis')}
            onOpenShiftHandover={openSafetyHazardComposer}
            onOpenQr={() => openEquipmentSection('qr')}
          />
        </div>