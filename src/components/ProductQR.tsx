"use client";

import { QRCodeCanvas } from "qrcode.react";
import { useEffect, useRef, useState } from "react";

export default function ProductQR({ productId, title }: { productId: string; title: string }) {
  const qrRef = useRef<HTMLDivElement>(null);
  const [buyUrl, setBuyUrl] = useState("");

  useEffect(() => {
    // Keep the origin out of server rendering to avoid hydration mismatches.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setBuyUrl(`${window.location.origin}/buy/${productId}`);
  }, [productId]);

  function downloadQR() {
    const canvas = qrRef.current?.querySelector("canvas");
    if (!canvas) return;

    const link = document.createElement("a");
    link.href = canvas.toDataURL("image/png");
    link.download = `QR_${title.replace(/[\\/:*?"<>|]/g, "_")}.png`;
    link.click();
  }

  return (
    <div className="qr-panel">
      <div className="qr-preview" ref={qrRef}>
        {buyUrl ? <QRCodeCanvas value={buyUrl} size={112} includeMargin /> : <div className="qr-loading" />}
      </div>
      <div className="qr-actions">
        <span>상품 QR 코드</span>
        {buyUrl && <a className="qr-url" href={buyUrl} target="_blank" rel="noreferrer">구매 페이지 열기 ↗</a>}
        <button className="secondary-button qr-download" type="button" onClick={downloadQR} disabled={!buyUrl}>
          QR 이미지 저장 <span aria-hidden="true">↓</span>
        </button>
      </div>
    </div>
  );
}
