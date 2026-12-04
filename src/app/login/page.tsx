"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { getSupabaseClient } from "@/lib/supabase";

export default function LoginPage() {
  const router = useRouter();
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    Promise.resolve()
      .then(() => getSupabaseClient().auth.getSession())
      .then(({ data, error }) => {
        if (error) throw error;
        if (data.session) router.replace("/dashboard");
      })
      .catch((error: unknown) => {
        console.error("로그인 상태 확인 실패:", error);
        setErrorMessage(error instanceof Error ? error.message : "로그인 상태를 확인하지 못했습니다.");
      });
  }, [router]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setErrorMessage("");
    setNotice("");

    try {
      const supabase = getSupabaseClient();
      const result = isSignUp
        ? await supabase.auth.signUp({ email, password })
        : await supabase.auth.signInWithPassword({ email, password });

      if (result.error) throw result.error;

      if (isSignUp && !result.data.session) {
        setNotice("가입 확인 메일을 보냈어요. 메일 인증 후 로그인해 주세요.");
        return;
      }

      router.replace("/dashboard");
      router.refresh();
    } catch (error) {
      console.error("인증 처리 실패:", error);
      setErrorMessage(error instanceof Error ? error.message : "인증에 실패했습니다. 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-shell">
      <Link className="brand" href="/"><span className="brand-mark">q</span><span>qrshop</span></Link>
      <section className="auth-card">
        <p className="eyebrow">SELLER ACCOUNT</p>
        <h1>{isSignUp ? "새로운 시작을 함께해요." : "다시 만나 반가워요."}</h1>
        <p className="auth-description">상품과 QR 코드를 한곳에서 관리해 보세요.</p>

        <form className="form-stack" onSubmit={handleSubmit}>
          <label className="field-label" htmlFor="email">이메일</label>
          <input
            id="email"
            className="text-input"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="hello@example.com"
          />
          <label className="field-label" htmlFor="password">비밀번호</label>
          <input
            id="password"
            className="text-input"
            type="password"
            autoComplete={isSignUp ? "new-password" : "current-password"}
            minLength={6}
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="6자 이상 입력해 주세요"
          />
          {errorMessage && <p className="form-error" role="alert">{errorMessage}</p>}
          {notice && <p className="form-notice" role="status">{notice}</p>}
          <button className="primary-button auth-submit" type="submit" disabled={busy}>
            {busy ? "처리 중..." : isSignUp ? "이메일로 가입하기" : "로그인"}
            {!busy && <span aria-hidden="true">→</span>}
          </button>
        </form>

        <p className="auth-switch">
          {isSignUp ? "이미 계정이 있나요?" : "처음 방문하셨나요?"}{" "}
          <button type="button" onClick={() => { setIsSignUp(!isSignUp); setErrorMessage(""); setNotice(""); }}>
            {isSignUp ? "로그인" : "무료로 가입하기"}
          </button>
        </p>
      </section>
      <Link className="back-home" href="/">← 메인으로 돌아가기</Link>
    </main>
  );
}
