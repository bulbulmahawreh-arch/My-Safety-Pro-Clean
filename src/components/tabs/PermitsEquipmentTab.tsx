const lastQrNonceRef = useRef<number>(qrOpenNonce ?? 0);

useEffect(() => {
  const currentNonce = qrOpenNonce ?? 0;
  if (currentNonce > 0 && currentNonce !== lastQrNonceRef.current) {
    lastQrNonceRef.current = currentNonce;
    openQrScanner();
  }
}, [qrOpenNonce, openQrScanner]);