import { Suspense } from "react";
import BuyProductClient from "./BuyProductClient";

export default function BuyProductPage({
  params,
}: {
  params: Promise<{ productId: string }>;
}) {
  return (
    <Suspense fallback={<main className="buyer-shell"><div className="buyer-status">상품을 불러오는 중이에요...</div></main>}>
      <BuyProductClient params={params} />
    </Suspense>
  );
}
