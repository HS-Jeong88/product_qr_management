"use client";

import Link from "next/link";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";

function PaymentFailContent() {
  const searchParams = useSearchParams();
  const message = searchParams.get("message");
  const code = searchParams.get("code");
  const productId = searchParams.get("productId");

  return (
    <main className="buyer-shell">
      <div className="result-card">
        <span className="result-icon failure-icon">!</span>
        <p className="eyebrow">PAYMENT NOT COMPLETED</p>
        <h1>결제가 완료되지 않았어요</h1>
        <p className="result-message">{message || "결제가 취소되었거나 처리 중 문제가 발생했습니다."}</p>
        {code && <p className="result-code">오류 코드: {code}</p>}
        {productId ? (
          <Link className="primary-button result-button" href={`/buy/${encodeURIComponent(productId)}`}>상품 페이지로 돌아가기 <span aria-hidden="true">→</span></Link>
        ) : (
          <Link className="primary-button result-button" href="/">홈으로 돌아가기 <span aria-hidden="true">→</span></Link>
        )}
      </div>
    </main>
  );
}

export default function PaymentFailPage() {
  return (
    <Suspense fallback={<main className="buyer-shell"><div className="buyer-status">결제 결과를 확인하는 중이에요...</div></main>}>
      <PaymentFailContent />
    </Suspense>
  );
}
