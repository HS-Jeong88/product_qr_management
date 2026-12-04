import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

interface PaymentRequestBody {
  paymentKey?: unknown;
  orderId?: unknown;
  amount?: unknown;
  productId?: unknown;
  quantity?: unknown;
}

export async function POST(request: Request) {
  let body: PaymentRequestBody;
  try {
    body = (await request.json()) as PaymentRequestBody;
  } catch {
    return NextResponse.json(
      { error: "요청 본문이 올바른 JSON 형식이 아닙니다." },
      { status: 400 },
    );
  }

  const { paymentKey, orderId, amount, productId, quantity } = body;
  if (
    typeof paymentKey !== "string" ||
    !paymentKey ||
    typeof orderId !== "string" ||
    !orderId ||
    typeof productId !== "string" ||
    !productId ||
    typeof amount !== "number" ||
    !Number.isSafeInteger(amount) ||
    amount < 0 ||
    typeof quantity !== "number" ||
    !Number.isSafeInteger(quantity) ||
    quantity <= 0
  ) {
    return NextResponse.json({ error: "결제 요청 정보가 올바르지 않습니다." }, { status: 400 });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const tossSecretKey = process.env.TOSS_SECRET_KEY;
  if (!supabaseUrl || !serviceRoleKey || !tossSecretKey) {
    console.error("결제 API의 서버 환경변수가 설정되지 않았습니다.");
    return NextResponse.json({ error: "결제 서버 설정을 확인해 주세요." }, { status: 500 });
  }

  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  try {
    const { data: existingOrder, error: existingOrderError } = await supabaseAdmin
      .from("orders")
      .select("id")
      .eq("payment_id", orderId)
      .maybeSingle();

    if (existingOrderError) {
      console.error("기존 주문 확인 실패:", existingOrderError);
      return NextResponse.json({ error: "주문 상태를 확인하지 못했습니다." }, { status: 500 });
    }
    if (existingOrder) return NextResponse.json({ success: true });

    const { data: product, error: productError } = await supabaseAdmin
      .from("products")
      .select("price, stock")
      .eq("id", productId)
      .maybeSingle();

    if (productError) {
      console.error("결제 상품 조회 실패:", productError);
      return NextResponse.json({ error: "상품 정보를 확인하지 못했습니다." }, { status: 500 });
    }
    if (!product) return NextResponse.json({ error: "상품을 찾을 수 없습니다." }, { status: 404 });

    const expectedAmount = product.price * quantity;
    if (!Number.isSafeInteger(expectedAmount) || amount !== expectedAmount) {
      return NextResponse.json(
        { error: "결제 금액이 상품 가격과 일치하지 않습니다." },
        { status: 400 },
      );
    }
    if (product.stock < quantity) {
      return NextResponse.json({ error: "재고가 부족합니다." }, { status: 409 });
    }

    const authorization = `Basic ${Buffer.from(`${tossSecretKey}:`).toString("base64")}`;
    const tossResponse = await fetch("https://api.tosspayments.com/v1/payments/confirm", {
      method: "POST",
      headers: { Authorization: authorization, "Content-Type": "application/json" },
      body: JSON.stringify({ paymentKey, orderId, amount: expectedAmount }),
    });
    const tossData = (await tossResponse.json()) as {
      status?: string;
      totalAmount?: number;
      message?: string;
    };

    if (!tossResponse.ok || tossData.status !== "DONE" || tossData.totalAmount !== expectedAmount) {
      console.error("토스페이먼츠 결제 승인 검증 실패:", tossData);
      return NextResponse.json(
        { error: tossData.message || "결제 승인 검증에 실패했습니다." },
        { status: 400 },
      );
    }

    const { data: stockUpdated, error: stockError } = await supabaseAdmin.rpc("decrement_stock", {
      p_id: productId,
      qty: quantity,
    });

    if (stockError || !stockUpdated) {
      if (stockError) console.error("재고 차감 RPC 실패:", stockError);
      const cancelResponse = await fetch(
        `https://api.tosspayments.com/v1/payments/${encodeURIComponent(paymentKey)}/cancel`,
        {
          method: "POST",
          headers: { Authorization: authorization, "Content-Type": "application/json" },
          body: JSON.stringify({ cancelReason: "재고 소진으로 인한 자동 취소" }),
        },
      );
      if (!cancelResponse.ok) {
        const cancelError = await cancelResponse.text();
        console.error("재고 부족 결제 자동 취소 실패:", cancelError);
        return NextResponse.json(
          { error: "재고가 부족하며 결제 자동 취소에도 실패했습니다. 고객센터에 문의해 주세요." },
          { status: 502 },
        );
      }
      return NextResponse.json(
        { error: "재고가 소진되어 결제가 취소되었습니다." },
        { status: 409 },
      );
    }

    const { error: insertError } = await supabaseAdmin.from("orders").insert({
      product_id: productId,
      quantity,
      total_price: expectedAmount,
      payment_id: orderId,
      status: "PAID",
    });

    if (insertError) {
      console.error("승인된 결제 주문 기록 실패:", insertError);
      return NextResponse.json(
        { error: "결제는 승인됐지만 주문 기록에 실패했습니다. 고객센터에 문의해 주세요." },
        { status: 500 },
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("결제 처리 오류:", error);
    return NextResponse.json({ error: "결제 처리 중 서버 오류가 발생했습니다." }, { status: 500 });
  }
}
