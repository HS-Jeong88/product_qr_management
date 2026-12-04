-- 1. 상품 테이블
CREATE TABLE IF NOT EXISTS public.products (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  seller_id UUID REFERENCES auth.users(id) NOT NULL,
  title TEXT NOT NULL,
  price INTEGER NOT NULL CHECK (price >= 0),
  stock INTEGER NOT NULL CHECK (stock >= 0),
  image_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. 주문 내역 테이블 (payment_id에 토스페이먼츠 orderId 저장)
CREATE TABLE IF NOT EXISTS public.orders (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  product_id UUID REFERENCES public.products(id) NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  total_price INTEGER NOT NULL,
  payment_id TEXT UNIQUE NOT NULL,
  status TEXT DEFAULT 'PAID',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. 재고 차감 함수 (RPC)
CREATE OR REPLACE FUNCTION public.decrement_stock(p_id UUID, qty INTEGER)
RETURNS BOOLEAN AS $$
DECLARE
  updated_rows INTEGER;
BEGIN
  UPDATE public.products
  SET stock = stock - qty
  WHERE id = p_id AND stock >= qty;

  GET DIAGNOSTICS updated_rows = ROW_COUNT;
  RETURN updated_rows > 0;
END;
$$ LANGUAGE plpgsql;

-- 4. RLS 보안 정책
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view products"
ON public.products FOR SELECT
USING (true);

CREATE POLICY "Sellers can insert their own products"
ON public.products FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = seller_id);

CREATE POLICY "Sellers can update their own products"
ON public.products FOR UPDATE
TO authenticated
USING (auth.uid() = seller_id)
WITH CHECK (auth.uid() = seller_id);

CREATE POLICY "Sellers can delete their own products"
ON public.products FOR DELETE
TO authenticated
USING (auth.uid() = seller_id);

CREATE POLICY "Sellers can view orders for their own products"
ON public.orders FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.products
    WHERE products.id = orders.product_id
      AND products.seller_id = auth.uid()
  )
);

-- 5. API 역할별 테이블 권한 (RLS 정책과 별개로 필요)
GRANT SELECT ON public.products TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.products TO authenticated;
GRANT SELECT ON public.orders TO authenticated;
GRANT ALL ON public.products, public.orders TO service_role;
GRANT EXECUTE ON FUNCTION public.decrement_stock(UUID, INTEGER) TO service_role;

-- 6. API 스키마 캐시 갱신
NOTIFY pgrst, 'reload schema';
