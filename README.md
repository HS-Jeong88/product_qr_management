# 📄 [프로젝트명] QR 즉시 구매 웹 서비스 개발 템플릿 (토스페이먼츠 버전)

## 1. 서비스 개요 및 핵심 플로우

- **목적**: 판매자가 상품(사진, 가격, 수량)을 등록하면 고유 QR 코드가 자동 생성되고, 구매자가 휴대폰 카메라로 QR을 스캔해 별도 앱 설치나 로그인 없이 즉시 결제하는 웹 서비스
- **전체 흐름**:
  1. `[판매자]` 회원가입/로그인 → 상품 정보(사진, 상품명, 가격, 수량) 입력 및 등록
  2. `[시스템]` DB 저장 및 구매 전용 URL(`/buy/[productId]`) 기반 QR 코드 자동 생성
  3. `[구매자]` 휴대폰 카메라로 QR 스캔 → 모바일 상품 페이지 접속 → 수량 선택 후 토스페이먼츠 결제창 호출
  4. `[시스템]` 결제 성공 리다이렉트(`/buy/success`) → 서버 API 결제 승인 및 금액 교차 검증 → DB 재고(`stock`) 자동 차감

---

## 2. 추천 기술 스택 및 초기 세팅

- **Framework**: Next.js (App Router, TypeScript)
- **Styling**: Tailwind CSS (모바일 반응형 UI)
- **Backend / DB / Storage / Auth**: Supabase (무료 티어)
- **QR 생성**: `qrcode.react`
- **결제 연동 (테스트 모드)**: 토스페이먼츠 SDK (`@tosspayments/tosspayments-sdk`)

### 초기 설치 명령어

```bash
npx create-next-app@latest qr-shop --typescript --tailwind --app
cd qr-shop
npm install @supabase/supabase-js qrcode.react @tosspayments/tosspayments-sdk
```

### 환경 변수 (`.env.local`) 템플릿

```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key

# 토스페이먼츠 개발자센터 API 개별 연동 키 (테스트용)
NEXT_PUBLIC_TOSS_CLIENT_KEY=your_toss_test_client_key
TOSS_SECRET_KEY=your_toss_test_secret_key
```

---

## 3. 데이터베이스(DB) 스키마 & 보안 정책 (Supabase SQL)

Supabase SQL Editor에 그대로 복사해 실행하면 테이블, 동시성 재고 차감 함수, RLS 보안 정책이 한 번에 생성됩니다.

```sql
-- 1. 상품 테이블
CREATE TABLE products (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  seller_id UUID REFERENCES auth.users(id) NOT NULL,
  title TEXT NOT NULL,
  price INTEGER NOT NULL CHECK (price >= 0),
  stock INTEGER NOT NULL CHECK (stock >= 0),
  image_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. 주문 내역 테이블 (payment_id에 토스페이먼츠 orderId 저장)
CREATE TABLE orders (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  product_id UUID REFERENCES products(id) NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  total_price INTEGER NOT NULL,
  payment_id TEXT UNIQUE NOT NULL,
  status TEXT DEFAULT 'PAID',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. 동시 결제 시 재고 마이너스 방지용 안전한 재고 차감 함수 (RPC)
CREATE OR REPLACE FUNCTION decrement_stock(p_id UUID, qty INTEGER)
RETURNS BOOLEAN AS $$
DECLARE
  updated_rows INTEGER;
BEGIN
  UPDATE products
  SET stock = stock - qty
  WHERE id = p_id AND stock >= qty;

  GET DIAGNOSTICS updated_rows = ROW_COUNT;
  RETURN updated_rows > 0;
END;
$$ LANGUAGE plpgsql;

-- 4. RLS(Row Level Security) 보안 정책
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view products"
ON products FOR SELECT
USING (true);

CREATE POLICY "Sellers can insert their own products"
ON products FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = seller_id);

CREATE POLICY "Sellers can update their own products"
ON products FOR UPDATE
TO authenticated
USING (auth.uid() = seller_id)
WITH CHECK (auth.uid() = seller_id);

CREATE POLICY "Sellers can delete their own products"
ON products FOR DELETE
TO authenticated
USING (auth.uid() = seller_id);

CREATE POLICY "Sellers can view orders for their own products"
ON orders FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM products
    WHERE products.id = orders.product_id
      AND products.seller_id = auth.uid()
  )
);

-- 5. Storage (product-images 버킷) 보안 정책
CREATE POLICY "Public read access for product images"
ON storage.objects FOR SELECT
USING (bucket_id = 'product-images');

CREATE POLICY "Authenticated users can upload product images"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'product-images'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

CREATE POLICY "Users can delete their own product images"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'product-images'
  AND (storage.foldername(name))[1] = auth.uid()::text
);
```

---

## 4. 디렉토리 및 화면(페이지) 구조

```text
src/
 ├── app/
 │    ├── page.tsx                  # 메인 랜딩 및 로그인 버튼
 │    ├── login/page.tsx            # 판매자 로그인/회원가입 (Supabase Auth)
 │    ├── dashboard/
 │    │    ├── page.tsx             # 내 등록 상품 목록 & QR 코드 보기/다운로드
 │    │    └── new/page.tsx         # 상품 등록 폼 (사진 업로드 + 가격 + 수량)
 │    ├── buy/
 │    │    ├── [productId]/page.tsx # [구매자용] QR 스캔 시 열리는 모바일 결제 페이지
 │    │    ├── success/page.tsx     # 토스페이먼츠 결제 인증 성공 후 서버 승인 요청 페이지
 │    │    └── fail/page.tsx        # 결제 실패/취소 안내 페이지
 │    └── api/
 │         └── payment/complete/route.ts # 토스페이먼츠 승인 검증 및 재고 차감 서버 API
 ├── components/
 │    └── ProductQR.tsx             # QR 코드 생성 및 다운로드 컴포넌트
 └── lib/
      └── supabase.ts               # Supabase 클라이언트 설정
```

---

## 5. 핵심 기능 구현 코드 템플릿

### ① QR 코드 자동 생성 컴포넌트 (`src/components/ProductQR.tsx`)

```tsx
"use client";
import { QRCodeCanvas } from "qrcode.react";
import { useEffect, useRef, useState } from "react";

export default function ProductQR({ productId, title }: { productId: string; title: string }) {
  const qrRef = useRef<HTMLDivElement>(null);
  const [buyUrl, setBuyUrl] = useState("");

  useEffect(() => {
    setBuyUrl(`${window.location.origin}/buy/${productId}`);
  }, [productId]);

  const downloadQR = () => {
    const canvas = qrRef.current?.querySelector("canvas");
    if (!canvas) return;
    const url = canvas.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = url;
    a.download = `QR_${title}.png`;
    a.click();
  };

  if (!buyUrl) return null;

  return (
    <div className="flex flex-col items-center p-4 border rounded-xl bg-white">
      <div ref={qrRef}>
        <QRCodeCanvas value={buyUrl} size={180} includeMargin />
      </div>
      <p className="mt-2 text-xs text-gray-500 break-all">{buyUrl}</p>
      <button
        onClick={downloadQR}
        className="mt-3 px-4 py-2 text-sm bg-black text-white rounded-lg"
      >
        QR 이미지 저장
      </button>
    </div>
  );
}
```

### ② 모바일 구매 및 토스페이먼츠 결제창 호출 (`src/app/buy/[productId]/page.tsx` 핵심 로직)

```tsx
"use client";
import { loadTossPayments, ANONYMOUS } from "@tosspayments/tosspayments-sdk";

export async function handleTossPayment(
  product: { id: string; title: string; price: number },
  quantity: number,
) {
  const clientKey = process.env.NEXT_PUBLIC_TOSS_CLIENT_KEY!;
  const tossPayments = await loadTossPayments(clientKey);

  // 비로그인 구매자이므로 ANONYMOUS 설정
  const payment = tossPayments.payment({ customerKey: ANONYMOUS });

  const orderId = `order_${crypto.randomUUID()}`;
  const totalAmount = product.price * quantity;
  const origin = window.location.origin;

  await payment.requestPayment({
    method: "CARD", // 카드 및 간편결제 통합창 호출
    amount: {
      currency: "KRW",
      value: totalAmount,
    },
    orderId,
    orderName: `${product.title} (${quantity}개)`,
    // 승인 처리에 필요한 productId와 quantity를 쿼리스트링으로 함께 전달
    successUrl: `${origin}/buy/success?productId=${product.id}&quantity=${quantity}`,
    failUrl: `${origin}/buy/fail?productId=${product.id}`,
  });
}
```

### ③ 결제 성공 리다이렉트 처리 (`src/app/buy/success/page.tsx`)

```tsx
"use client";
import { useEffect, useState, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";

function SuccessContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
  const [message, setMessage] = useState("결제를 승인하고 있습니다...");

  useEffect(() => {
    const paymentKey = searchParams.get("paymentKey");
    const orderId = searchParams.get("orderId");
    const amount = searchParams.get("amount");
    const productId = searchParams.get("productId");
    const quantity = searchParams.get("quantity");

    if (!paymentKey || !orderId || !amount || !productId || !quantity) {
      setStatus("error");
      setMessage("잘못된 결제 접근입니다.");
      return;
    }

    fetch("/api/payment/complete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        paymentKey,
        orderId,
        amount: Number(amount),
        productId,
        quantity: Number(quantity),
      }),
    })
      .then(async (res) => {
        const data = await res.json();
        if (res.ok) {
          setStatus("success");
          setMessage("구매가 완료되었습니다!");
        } else {
          setStatus("error");
          setMessage(data.error || "결제 승인에 실패했습니다.");
        }
      })
      .catch(() => {
        setStatus("error");
        setMessage("네트워크 오류가 발생했습니다.");
      });
  }, [searchParams]);

  return (
    <div className="max-w-md mx-auto p-6 text-center mt-20">
      <h1 className="text-xl font-bold mb-4">
        {status === "loading" && "⏳ 결제 처리 중"}
        {status === "success" && "✅ 결제 완료"}
        {status === "error" && "❌ 결제 실패"}
      </h1>
      <p className="text-gray-600 mb-6">{message}</p>
      {status !== "loading" && (
        <button
          onClick={() => router.push(`/buy/${searchParams.get("productId")}`)}
          className="px-6 py-3 bg-black text-white rounded-xl w-full"
        >
          상품 페이지로 돌아가기
        </button>
      )}
    </div>
  );
}

export default function PaymentSuccessPage() {
  return (
    <Suspense fallback={<div className="p-6 text-center">로딩 중...</div>}>
      <SuccessContent />
    </Suspense>
  );
}
```

### ④ 서버 결제 검증 및 재고 차감 API (`src/app/api/payment/complete/route.ts`)

```ts
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
);

export async function POST(req: Request) {
  try {
    const { paymentKey, orderId, amount, productId, quantity } = await req.json();

    if (!paymentKey || !orderId || !productId || !quantity || quantity <= 0) {
      return NextResponse.json({ error: "잘못된 요청 파라미터입니다." }, { status: 400 });
    }

    // 1. 멱등성 체크 (중복 승인 요청 방어)
    const { data: existingOrder } = await supabaseAdmin
      .from("orders")
      .select("id")
      .eq("payment_id", orderId)
      .maybeSingle();

    if (existingOrder) {
      return NextResponse.json({ success: true });
    }

    // 2. DB 실제 상품 가격 및 재고 조회
    const { data: product, error: productError } = await supabaseAdmin
      .from("products")
      .select("price, stock")
      .eq("id", productId)
      .single();

    if (productError || !product) {
      return NextResponse.json({ error: "상품을 찾을 수 없습니다." }, { status: 404 });
    }

    // 3. 결제 금액 교차 검증
    const expectedAmount = product.price * quantity;
    if (Number(amount) !== expectedAmount) {
      return NextResponse.json({ error: "결제 금액이 일치하지 않습니다." }, { status: 400 });
    }

    if (product.stock < quantity) {
      return NextResponse.json({ error: "재고가 부족합니다." }, { status: 400 });
    }

    // 4. 토스페이먼츠 최종 결제 승인 API 호출
    const encryptedSecretKey = Buffer.from(`${process.env.TOSS_SECRET_KEY}:`).toString("base64");
    const tossResponse = await fetch("https://api.tosspayments.com/v1/payments/confirm", {
      method: "POST",
      headers: {
        Authorization: `Basic ${encryptedSecretKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        paymentKey,
        orderId,
        amount: expectedAmount,
      }),
    });

    const tossData = await tossResponse.json();

    if (!tossResponse.ok || tossData.status !== "DONE" || tossData.totalAmount !== expectedAmount) {
      return NextResponse.json(
        { error: tossData.message || "토스페이먼츠 결제 승인 실패" },
        { status: 400 },
      );
    }

    // 5. DB 재고 차감 (Atomic RPC)
    const { data: isStockUpdated, error: stockError } = await supabaseAdmin.rpc("decrement_stock", {
      p_id: productId,
      qty: quantity,
    });

    // 6. 동시 결제로 재고 소진 시 자동 망취소(환불)
    if (stockError || !isStockUpdated) {
      await fetch(`https://api.tosspayments.com/v1/payments/${paymentKey}/cancel`, {
        method: "POST",
        headers: {
          Authorization: `Basic ${encryptedSecretKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ cancelReason: "재고 소진으로 인한 자동 취소" }),
      });

      return NextResponse.json(
        { error: "재고가 소진되어 결제가 취소되었습니다." },
        { status: 409 },
      );
    }

    // 7. 주문 내역 기록
    await supabaseAdmin.from("orders").insert({
      product_id: productId,
      quantity,
      total_price: expectedAmount,
      payment_id: orderId,
      status: "PAID",
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("결제 처리 오류:", error);
    return NextResponse.json({ error: "서버 오류가 발생했습니다." }, { status: 500 });
  }
}
```

---

## 6. 개발 및 테스트 체크리스트

- [ ] **Supabase 설정**: 프로젝트 생성 → `products` 이미지 저장용 Public Storage 버킷(`product-images`) 생성 및 SQL(테이블, RPC, RLS) 실행
- [ ] **토스페이먼츠 개발자센터 설정**: 회원가입 후 `[개발자센터] → [API 키]`에서 **API 개별 연동 키**의 테스트용 `클라이언트 키`와 `시크릿 키` 발급
- [ ] **환경 변수(`.env.local`) 설정**: Supabase URL/Key 및 토스페이먼츠 테스트 키 입력
- [ ] **Vercel 배포 및 모바일 테스트**: GitHub 연동 후 Vercel 무료 배포 → 생성된 QR을 스마트폰 기본 카메라로 스캔해 실제 모바일 화면에서 토스페이먼츠 테스트 결제 및 재고 차감 확인
