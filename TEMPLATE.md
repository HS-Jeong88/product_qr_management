@AGENTS.md 와 @README.md 파일을 반드시 먼저 읽고, 문서에 정의된 아키텍처, 보안 규칙, DB 스키마, 토스페이먼츠 SDK V2 연동 방식을 정확히 준수하여 아직 구현되지 않은 나머지 파일들을 모두 작성해줘.

[생성 및 구현할 파일 목록]

1. `src/lib/supabase.ts`
   - 브라우저용 Supabase 클라이언트(`createBrowserClient` 또는 `createClient`) 설정
   - TypeScript용 `Product`, `Order` 인터페이스 타입 정의 포함

2. `src/app/page.tsx` (메인 랜딩 페이지)
   - 서비스 소개(QR 즉시 구매 웹 서비스) 및 깔끔한 모바일 친화적 UI
   - 로그인 상태에 따라 `/login` 또는 `/dashboard`로 이동하는 CTA 버튼

3. `src/app/login/page.tsx` (판매자 인증 페이지)
   - Supabase Auth 이메일/비밀번호 기반 로그인 및 회원가입 토글 UI
   - 인증 성공 시 `/dashboard`로 리다이렉트

4. `src/app/dashboard/page.tsx` (판매자 대시보드)
   - 비로그인 접근 시 `/login`으로 리다이렉트
   - 현재 로그인한 판매자(`seller_id`)가 등록한 상품 목록(이미지, 상품명, 가격, 남은 재고) 조회
   - 각 상품 카드에 `ProductQR` 컴포넌트를 렌더링하여 QR 보기 및 다운로드 지원
   - `+ 새 상품 등록`(`/dashboard/new`) 이동 버튼 및 로그아웃 버튼

5. `src/app/dashboard/new/page.tsx` (상품 등록 폼)
   - 비로그인 접근 시 `/login`으로 리다이렉트
   - 상품명(`title`), 가격(`price`), 초기 재고(`stock`), 상품 이미지 파일 입력 폼
   - 이미지 업로드 시 `AGENTS.md` 규칙대로 `product-images` 버킷의 `${user.id}/${crypto.randomUUID()}` 경로에 업로드 후 Public URL 획득
   - `products` 테이블에 저장 완료 후 `/dashboard`로 이동

6. `src/app/buy/[productId]/page.tsx` (구매자용 모바일 결제 페이지)
   - 비로그인 누구나 접근 가능하며 `max-w-md mx-auto` 모바일 퍼스트 레이아웃 적용
   - `productId`로 상품 정보 조회 (존재하지 않는 상품 처리 포함)
   - 구매 수량 선택(`1` ~ `product.stock` 범위 제한) 및 실시간 총 결제 금액 표시
   - 재고가 `0`일 경우 "품절된 상품입니다" 표시 및 결제 버튼 비활성화
   - 결제하기 버튼 클릭 시 템플릿의 `handleTossPayment` 로직을 호출해 토스페이먼츠 결제창 실행

7. `src/app/buy/fail/page.tsx` (결제 실패 안내 페이지)
   - 토스페이먼츠 `failUrl` 리다이렉트 시 전달되는 `message`, `code`, `productId` 쿼리스트링 처리 (`<Suspense>`로 감싸기)
   - 실패 사유 안내 및 원래 상품 페이지(`/buy/[productId]`)로 다시 돌아가는 버튼 제공

[작업 완료 후 검증]

- 모든 파일 작성 후 `npm run lint`와 `npm run build`를 실행해 TypeScript 타입 에러나 Next.js 빌드 오류(특히 `useSearchParams` Suspense 누락 등)가 없는지 스스로 검증하고 수정해줘.
