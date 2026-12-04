"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";

type PaymentStatus = "loading" | "success" | "error";

function PaymentSuccessContent() {
  const searchParams = useSearchParams();
  const [status, setStatus] = useState<PaymentStatus>("loading");
  const [message, setMessage] = useState("결제를 승인하고 있어요...");
  const productId = searchParams.get("productId");

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(async () => {
      const paymentKey = searchParams.get("paymentKey");
      const orderId = searchParams.get("orderId");
      const amount = Number(searchParams.get("amount"));
      const quantity = Number(searchParams.get("quantity"));

      if (!paymentKey || !orderId || !productId || !Number.isSafeInteger(amount) || !Number.isSafeInteger(quantity) || quantity <= 0) {
        setStatus("error");
        setMessage("결제 정보가 올바르지 않습니다.");
        return;
      }

      try {
        const response = await fetch("/api/payment/complete", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ paymentKey, orderId, amount, productId, quantity }),
          signal: controller.signal,
        });
        const data = await response.json() as { error?: string };
        if (!response.ok) throw new Error(data.error || "결제 승인에 실패했습니다.");
        setStatus("success");
        setMessage("결제가 완료되었어요. 주문해 주셔서 감사합니다!");
      } catch (error) {
        if (controller.signal.aborted) return;
        console.error("결제 승인 요청 실패:", error);
        setStatus("error");
        setMessage(error instanceof Error ? error.message : "결제 승인 중 문제가 발생했습니다.");
      }
    });

    return () => controller.abort();
  }, [productId, searchParams]);

  return (
    <main className="buyer-shell">
      <div className="result-card">
        <span className={`result-icon${status === "error" ? " failure-icon" : ""}`}>
          {status === "loading" ? "…" : status === "success" ? "✓" : "!"}
        </span>
        <p className="eyebrow">{status === "success" ? "PAYMENT COMPLETE" : status === "error" ? "PAYMENT ERROR" : "PLEASE WAIT"}</p>
        <h1>{status === "loading" ? "결제를 확인하고 있어요" : status === "success" ? "구매가 완료됐어요" : "결제를 완료하지 못했어요"}</h1>
        <p className="result-message">{message}</p>
        {status !== "loading" && productId && (
          <Link className="primary-button result-button" href={`/buy/${encodeURIComponent(productId)}`}>상품 페이지로 돌아가기 <span aria-hidden="true">→</span></Link>
        )}
        {status !== "loading" && !productId && <Link className="primary-button result-button" href="/">qrshop 홈으로</Link>}
      </div>
    </main>
  );
}

export default function PaymentSuccessPage() {
  return (
    <Suspense fallback={<main className="buyer-shell"><div className="buyer-status">결제 정보를 확인하는 중이에요...</div></main>}>
      <PaymentSuccessContent />
    </Suspense>
  );
}
