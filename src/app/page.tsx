"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getSupabaseClient } from "@/lib/supabase";

export default function Home() {
  const [destination, setDestination] = useState("/login");
  const [checkingSession, setCheckingSession] = useState(true);

  useEffect(() => {
    Promise.resolve()
      .then(() => getSupabaseClient().auth.getSession())
      .then(({ data, error }) => {
        if (error) throw error;
        if (data.session) setDestination("/dashboard");
      })
      .catch((error: unknown) => {
        console.error("로그인 상태 확인 실패:", error);
      })
      .finally(() => setCheckingSession(false));
  }, []);

  return (
    <main className="landing-shell">
      <header className="site-header">
        <Link className="brand" href="/">
          <span className="brand-mark">q</span>
          <span>qrshop</span>
        </Link>
        <Link className="header-link" href={destination}>
          판매자 시작하기 <span aria-hidden="true">↗</span>
        </Link>
      </header>

      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow"><span className="eyebrow-dot" /> QR 하나로 시작하는 판매</p>
          <h1>
            발견하는 순간,
            <br />
            <span>바로 구매.</span>
          </h1>
          <p className="hero-description">
            상품을 등록하고 QR 코드를 공유해 보세요.
            <br className="desktop-break" />
            고객은 앱 설치나 회원가입 없이 바로 결제할 수 있어요.
          </p>
          <Link className="primary-button hero-button" href={destination}>
            {checkingSession ? "확인 중..." : "무료로 시작하기"}
            <span aria-hidden="true">→</span>
          </Link>
          <p className="hero-note">판매자 계정으로 상품과 QR을 한곳에서 관리해요.</p>
        </div>

        <div className="hero-art" aria-label="QR 코드로 상품을 구매하는 모습">
          <div className="art-orbit orbit-one" />
          <div className="art-orbit orbit-two" />
          <div className="product-card">
            <div className="product-photo">
              <span className="sun-shape" />
              <span className="vase-shape"><i /></span>
              <span className="leaf-shape leaf-one" />
              <span className="leaf-shape leaf-two" />
            </div>
            <div className="product-card-info">
              <div><span className="product-category">OBJECTS · 01</span><strong>Sunday vase</strong></div>
              <strong className="product-price">₩28,000</strong>
            </div>
          </div>
          <div className="floating-qr" aria-hidden="true">
            <svg viewBox="0 0 84 84" role="presentation">
              <path d="M5 5h28v28H5zM11 11v16h16V11zM51 5h28v28H51zM57 11v16h16V11zM5 51h28v28H5zM11 57v16h16V57zM39 5h6v6h-6zM39 17h6v12h-6zM39 35h6v6h-6zM51 39h6v6h-6zM63 39h6v6h-6zM75 39h4v6h-4zM39 51h6v6h-6zM51 51h6v12h-6zM63 51h16v6H63zM39 63h6v16h-6zM63 63h6v6h-6zM75 63h4v16h-4zM57 69h12v4H57z" />
            </svg>
            <span>SCAN TO SHOP</span>
          </div>
          <div className="floating-tag"><span>●</span> 결제 완료</div>
          <div className="art-caption">간편하게 연결되는 새로운 구매 경험</div>
        </div>
      </section>

      <section className="steps-section" aria-label="서비스 이용 방법">
        <div className="steps-heading">
          <p className="eyebrow">HOW IT WORKS</p>
          <h2>복잡한 과정 없이, 세 단계면 충분해요.</h2>
        </div>
        <div className="steps-grid">
          <article className="step-card">
            <span className="step-number">01</span>
            <h3>상품을 등록해요</h3>
            <p>사진, 가격, 재고만 입력하면 판매 준비 끝.</p>
          </article>
          <article className="step-card">
            <span className="step-number">02</span>
            <h3>QR을 공유해요</h3>
            <p>상품마다 만들어지는 QR을 어디서든 나눠요.</p>
          </article>
          <article className="step-card">
            <span className="step-number">03</span>
            <h3>바로 결제해요</h3>
            <p>고객은 상품 페이지에서 간편하게 결제해요.</p>
          </article>
        </div>
      </section>

      <footer className="site-footer">
        <Link className="brand footer-brand" href="/"><span className="brand-mark">q</span><span>qrshop</span></Link>
        <span>작은 가게의 판매를 더 가볍게.</span>
      </footer>
    </main>
  );
}
