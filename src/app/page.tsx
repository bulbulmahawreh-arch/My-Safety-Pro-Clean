const [qrOpenNonce, setQrOpenNonce] = useState<number>(0);

const openEquipmentSection = (section: 'vehicles' | 'permits' | 'qr') => {
  setActiveTab('permits_equipment');
  if (section === 'qr') {
    setQrOpenNonce((prev) => prev + 1);
  }
};