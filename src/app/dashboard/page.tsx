"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import ProductQR from "@/components/ProductQR";
import { getSupabaseClient, type Product } from "@/lib/supabase";

export default function DashboardPage() {
  const router = useRouter();
  const [products, setProducts] = useState<Product[]>([]);
  const [sellerEmail, setSellerEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  const loadProducts = useCallback(async () => {
    const supabase = getSupabaseClient();
    const { data: { session }, error: sessionError } = await supabase.auth.getSession();
    if (sessionError) throw sessionError;
    if (!session) {
      router.replace("/login");
      return;
    }

    setSellerEmail(session.user.email ?? "");
    const { data, error } = await supabase
      .from("products")
      .select("id, seller_id, title, price, stock, image_url, created_at")
      .eq("seller_id", session.user.id)
      .order("created_at", { ascending: false });

    if (error) throw error;
    setProducts((data ?? []) as Product[]);
  }, [router]);

  useEffect(() => {
    Promise.resolve()
      .then(loadProducts)
      .catch((error: unknown) => {
        console.error("상품 목록 조회 실패:", error);
        setErrorMessage(error instanceof Error ? error.message : "상품 목록을 불러오지 못했습니다.");
      })
      .finally(() => setLoading(false));
  }, [loadProducts]);

  async function handleSignOut() {
    try {
      const { error } = await getSupabaseClient().auth.signOut();
      if (error) throw error;
      router.replace("/login");
      router.refresh();
    } catch (error) {
      console.error("로그아웃 실패:", error);
      setErrorMessage("로그아웃하지 못했습니다. 다시 시도해 주세요.");
    }
  }

  return (
    <main className="dashboard-shell">
      <header className="dashboard-header">
        <Link className="brand" href="/"><span className="brand-mark">q</span><span>qrshop</span></Link>
        <div className="account-actions">
          <span className="account-email">{sellerEmail}</span>
          <button className="text-button" type="button" onClick={handleSignOut}>로그아웃</button>
        </div>
      </header>

      <section className="dashboard-content">
        <div className="dashboard-title-row">
          <div>
            <p className="eyebrow">YOUR STORE</p>
            <h1>내 상품</h1>
            <p className="dashboard-subtitle">상품 QR을 공유하고 손쉽게 판매를 시작해 보세요.</p>
          </div>
          <Link className="primary-button" href="/dashboard/new"><span aria-hidden="true">＋</span> 새 상품 등록</Link>
        </div>

        {errorMessage && <p className="form-error dashboard-message" role="alert">{errorMessage}</p>}

        {loading ? (
          <div className="empty-state"><span className="loading-dot" /> 상품을 불러오는 중이에요...</div>
        ) : products.length === 0 ? (
          <div className="empty-state">
            <span className="empty-icon">＋</span>
            <h2>첫 상품을 등록해 보세요</h2>
            <p>상품을 등록하면 바로 구매할 수 있는 QR 코드가 만들어져요.</p>
            <Link className="secondary-button" href="/dashboard/new">첫 상품 등록하기 <span aria-hidden="true">→</span></Link>
          </div>
        ) : (
          <div className="product-grid">
            {products.map((product) => (
              <article className="seller-product-card" key={product.id}>
                <div className="seller-product-image">
                  {product.image_url ? (
                    <Image src={product.image_url} alt={product.title} fill sizes="(max-width: 700px) 100vw, 360px" unoptimized className="product-image" />
                  ) : <span className="image-placeholder">이미지 없음</span>}
                </div>
                <div className="seller-product-details">
                  <div className="seller-product-heading">
                    <div><h2>{product.title}</h2><p>{product.price.toLocaleString("ko-KR")}원</p></div>
                    <span className={`stock-pill${product.stock === 0 ? " sold-out" : ""}`}>
                      {product.stock === 0 ? "품절" : `재고 ${product.stock}`}
                    </span>
                  </div>
                  <ProductQR productId={product.id} title={product.title} />
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
