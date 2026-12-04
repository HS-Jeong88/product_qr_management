"use client";

import Image from "next/image";
import Link from "next/link";
import { use } from "react";
import { useEffect, useState } from "react";
import { ANONYMOUS, loadTossPayments } from "@tosspayments/tosspayments-sdk";
import { getSupabaseClient, type Product } from "@/lib/supabase";

async function handleTossPayment(product: Product, quantity: number) {
  const clientKey = process.env.NEXT_PUBLIC_TOSS_CLIENT_KEY;
  if (!clientKey) throw new Error("토스페이먼츠 클라이언트 키가 설정되지 않았습니다.");

  const tossPayments = await loadTossPayments(clientKey);
  const payment = tossPayments.payment({ customerKey: ANONYMOUS });
  const origin = window.location.origin;

  await payment.requestPayment({
    method: "CARD",
    amount: { currency: "KRW", value: product.price * quantity },
    orderId: `order_${crypto.randomUUID()}`,
    orderName: `${product.title} (${quantity}개)`,
    successUrl: `${origin}/buy/success?productId=${encodeURIComponent(product.id)}&quantity=${quantity}`,
    failUrl: `${origin}/buy/fail?productId=${encodeURIComponent(product.id)}`,
  });
}

export default function BuyProductClient({ params }: { params: Promise<{ productId: string }> }) {
  const { productId } = use(params);
  const [product, setProduct] = useState<Product | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    let active = true;
    Promise.resolve()
      .then(() => getSupabaseClient()
        .from("products")
        .select("id, seller_id, title, price, stock, image_url, created_at")
        .eq("id", productId)
        .maybeSingle())
      .then(({ data, error }) => {
        if (!active) return;
        if (error) {
          console.error("상품 조회 실패:", error);
          setErrorMessage("상품 정보를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.");
        } else if (!data) {
          setErrorMessage("요청하신 상품을 찾을 수 없습니다.");
        } else {
          setProduct(data as Product);
        }
      })
      .catch((error: unknown) => {
        if (!active) return;
        console.error("상품 조회 실패:", error);
        setErrorMessage(error instanceof Error ? error.message : "상품 정보를 불러오지 못했습니다.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [productId]);

  async function startPayment() {
    if (!product || product.stock <= 0) return;
    setBusy(true);
    setErrorMessage("");
    try {
      await handleTossPayment(product, quantity);
    } catch (error) {
      console.error("결제창 실행 실패:", error);
      setErrorMessage(error instanceof Error ? error.message : "결제창을 열지 못했습니다. 다시 시도해 주세요.");
      setBusy(false);
    }
  }

  if (loading) {
    return <main className="buyer-shell"><div className="buyer-status">상품을 불러오는 중이에요...</div></main>;
  }

  if (!product) {
    return (
      <main className="buyer-shell">
        <div className="buyer-status buyer-not-found">
          <span className="empty-icon">!</span>
          <h1>상품을 찾을 수 없어요</h1>
          <p>{errorMessage || "삭제되었거나 주소가 잘못되었을 수 있어요."}</p>
          <Link className="secondary-button" href="/">qrshop 홈으로</Link>
        </div>
      </main>
    );
  }

  const soldOut = product.stock === 0;

  return (
    <main className="buyer-shell">
      <Link className="buyer-brand" href="/"><span className="brand-mark">q</span><span>qrshop</span></Link>
      <article className="buyer-product-card">
        <div className="buyer-image">
          {product.image_url ? <Image src={product.image_url} alt={product.title} fill priority sizes="(max-width: 520px) 100vw, 480px" unoptimized className="product-image" /> : <span className="image-placeholder">상품 이미지</span>}
        </div>
        <div className="buyer-product-info">
          <p className="eyebrow">JUST FOR YOU</p>
          <h1>{product.title}</h1>
          <p className="buyer-price">{product.price.toLocaleString("ko-KR")}<span>원</span></p>

          <div className="buyer-stock-row">
            <span>판매 상태</span>
            <strong className={soldOut ? "sold-out-text" : ""}>{soldOut ? "품절" : `재고 ${product.stock}개`}</strong>
          </div>

          {!soldOut && (
            <div className="quantity-row">
              <span>수량</span>
              <div className="quantity-control">
                <button type="button" aria-label="수량 줄이기" disabled={quantity <= 1} onClick={() => setQuantity((value) => Math.max(1, value - 1))}>−</button>
                <span aria-live="polite">{quantity}</span>
                <button type="button" aria-label="수량 늘리기" disabled={quantity >= product.stock} onClick={() => setQuantity((value) => Math.min(product.stock, value + 1))}>＋</button>
              </div>
            </div>
          )}

          {errorMessage && <p className="form-error buyer-error" role="alert">{errorMessage}</p>}
          {soldOut ? (
            <div className="sold-out-notice">품절된 상품입니다</div>
          ) : (
            <>
              <div className="total-row"><span>총 결제 금액</span><strong>{(product.price * quantity).toLocaleString("ko-KR")}원</strong></div>
              <button className="primary-button buyer-pay-button" type="button" disabled={busy} onClick={startPayment}>
                {busy ? "결제창을 여는 중..." : "안전하게 결제하기"} {!busy && <span aria-hidden="true">→</span>}
              </button>
              <p className="payment-caption">토스페이먼츠로 안전하게 결제해요.</p>
            </>
          )}
        </div>
      </article>
      <footer className="buyer-footer">QR로 연결되는 간편한 구매, qrshop</footer>
    </main>
  );
}
