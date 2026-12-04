"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ChangeEvent, DragEvent, FormEvent, useEffect, useRef, useState } from "react";
import { getSupabaseClient } from "@/lib/supabase";

export default function NewProductPage() {
  const router = useRouter();
  const [sellerId, setSellerId] = useState("");
  const [title, setTitle] = useState("");
  const [price, setPrice] = useState("");
  const [stock, setStock] = useState("");
  const [image, setImage] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const previewUrlRef = useRef<string | null>(null);

  useEffect(() => {
    Promise.resolve()
      .then(() => getSupabaseClient().auth.getSession())
      .then(({ data, error }) => {
        if (error) throw error;
        if (!data.session) router.replace("/login");
        else setSellerId(data.session.user.id);
      })
      .catch((error: unknown) => {
        console.error("로그인 상태 확인 실패:", error);
        setErrorMessage(error instanceof Error ? error.message : "로그인 상태를 확인하지 못했습니다.");
      });
  }, [router]);

  useEffect(() => () => {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
  }, []);

  function setImageFile(file: File | null) {
    if (!file) return;

    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setErrorMessage("PNG, JPG 또는 WEBP 이미지 파일만 등록할 수 있습니다.");
      return;
    }

    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    const nextPreviewUrl = URL.createObjectURL(file);
    previewUrlRef.current = nextPreviewUrl;
    setImage(file);
    setPreviewUrl(nextPreviewUrl);
    setErrorMessage("");
  }

  function handleImageChange(event: ChangeEvent<HTMLInputElement>) {
    setImageFile(event.target.files?.[0] ?? null);
    event.currentTarget.value = "";
  }

  function handleDragOver(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
    setIsDragging(true);
  }

  function handleDragLeave(event: DragEvent<HTMLLabelElement>) {
    const target = event.relatedTarget;
    if (target instanceof Node && event.currentTarget.contains(target)) return;
    setIsDragging(false);
  }

  function handleDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setIsDragging(false);
    setImageFile(event.dataTransfer.files[0] ?? null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage("");
    setBusy(true);

    try {
      const numericPrice = Number(price);
      const numericStock = Number(stock);
      if (!sellerId) throw new Error("로그인 정보를 확인하는 중입니다. 잠시 후 다시 시도해 주세요.");
      if (!Number.isSafeInteger(numericPrice) || numericPrice < 0) throw new Error("가격은 0 이상의 정수로 입력해 주세요.");
      if (!Number.isSafeInteger(numericStock) || numericStock < 0) throw new Error("재고는 0 이상의 정수로 입력해 주세요.");

      const supabase = getSupabaseClient();
      let imageUrl: string | null = null;

      if (image) {
        const path = `${sellerId}/${crypto.randomUUID()}`;
        const { error: uploadError } = await supabase.storage
          .from("product-images")
          .upload(path, image, { contentType: image.type, upsert: false });
        if (uploadError) throw uploadError;

        const { data } = supabase.storage.from("product-images").getPublicUrl(path);
        imageUrl = data.publicUrl;
      }

      const { error } = await supabase.from("products").insert({
        seller_id: sellerId,
        title: title.trim(),
        price: numericPrice,
        stock: numericStock,
        image_url: imageUrl,
      });
      if (error) throw error;

      router.push("/dashboard");
      router.refresh();
    } catch (error) {
      console.error("상품 등록 실패:", error);
      setErrorMessage(error instanceof Error ? error.message : "상품을 등록하지 못했습니다. 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="form-page-shell">
      <header className="dashboard-header">
        <Link className="brand" href="/"><span className="brand-mark">q</span><span>qrshop</span></Link>
        <Link className="text-button" href="/dashboard">← 상품 목록</Link>
      </header>
      <section className="form-page-content">
        <p className="eyebrow">ADD A PRODUCT</p>
        <h1>새 상품 등록</h1>
        <p className="dashboard-subtitle">등록을 마치면 상품 구매용 QR 코드가 자동으로 만들어져요.</p>

        <form className="product-form" onSubmit={handleSubmit}>
          <label className="field-label" htmlFor="title">상품명</label>
          <input id="title" className="text-input" value={title} onChange={(event) => setTitle(event.target.value)} maxLength={100} required placeholder="예: 핸드메이드 머그컵" />

          <div className="form-two-columns">
            <div>
              <label className="field-label" htmlFor="price">판매 가격</label>
              <div className="input-with-suffix"><input id="price" className="text-input" type="number" min="0" step="1" value={price} onChange={(event) => setPrice(event.target.value)} required placeholder="0" /><span>원</span></div>
            </div>
            <div>
              <label className="field-label" htmlFor="stock">초기 재고</label>
              <div className="input-with-suffix"><input id="stock" className="text-input" type="number" min="0" step="1" value={stock} onChange={(event) => setStock(event.target.value)} required placeholder="0" /><span>개</span></div>
            </div>
          </div>

          <label className="field-label" htmlFor="image">상품 이미지 <span className="optional-label">선택</span></label>
          <label
            className={`image-upload${isDragging ? " is-dragging" : ""}${previewUrl ? " has-image" : ""}`}
            htmlFor="image"
            onDragEnter={handleDragOver}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            {previewUrl ? (
              <>
                <Image src={previewUrl} alt="상품 이미지 미리보기" width={500} height={300} unoptimized />
                <span className="image-replace-hint">새 이미지를 놓거나 클릭해 변경</span>
              </>
            ) : (
              <>
                <span className="upload-icon">↑</span>
                <span>이미지를 선택하거나 여기에 놓아주세요</span>
                <small>PNG, JPG 또는 WEBP</small>
              </>
            )}
          </label>
          <input id="image" className="visually-hidden" type="file" accept="image/png,image/jpeg,image/webp" onChange={handleImageChange} />

          {errorMessage && <p className="form-error" role="alert">{errorMessage}</p>}
          <button className="primary-button auth-submit" type="submit" disabled={busy || !sellerId}>
            {busy ? "상품 등록 중..." : "상품 등록하기"} {!busy && <span aria-hidden="true">→</span>}
          </button>
        </form>
      </section>
    </main>
  );
}
