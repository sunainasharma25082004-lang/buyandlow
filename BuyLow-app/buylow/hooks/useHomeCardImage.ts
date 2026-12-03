import { useEffect, useState } from 'react';
import { getProducts } from '../services/api';

const cache = new Map<string, Promise<string>>();

const fetchKeywordImage = (keyword: string) => {
  if (!cache.has(keyword)) {
    cache.set(
      keyword,
      getProducts({ keyword, limit: 1, sort: 'Popular' })
        .then((res) => res.products?.[0]?.image || '')
        .catch(() => {
          cache.delete(keyword);
          return '';
        }),
    );
  }
  return cache.get(keyword)!;
};

export default function useHomeCardImage(card: { image: string; keyword: string }) {
  const [image, setImage] = useState(card.image);

  useEffect(() => {
    if (card.image) {
      setImage(card.image);
      return;
    }
    let active = true;
    fetchKeywordImage(card.keyword).then((url) => {
      if (active) setImage(url);
    });
    return () => {
      active = false;
    };
  }, [card.image, card.keyword]);

  return image;
}

const priceCache = new Map<string, Promise<number | null>>();

const fetchKeywordMinPrice = (keyword: string) => {
  if (!priceCache.has(keyword)) {
    priceCache.set(
      keyword,
      getProducts({ keyword, limit: 1, sort: 'Price: Low to High' })
        .then((res) => {
          const price = Number(res.products?.[0]?.price);
          return Number.isFinite(price) && price > 0 ? price : null;
        })
        .catch(() => {
          priceCache.delete(keyword);
          return null;
        }),
    );
  }
  return priceCache.get(keyword)!;
};

// Lowest real price among catalog products matching `keyword`, or null.
export function useKeywordMinPrice(keyword: string) {
  const [price, setPrice] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    fetchKeywordMinPrice(keyword).then((p) => {
      if (active) setPrice(p);
    });
    return () => {
      active = false;
    };
  }, [keyword]);

  return price;
}

const discountCache = new Map<string, Promise<number | null>>();

const fetchKeywordMaxDiscount = (keyword: string) => {
  if (!discountCache.has(keyword)) {
    discountCache.set(
      keyword,
      getProducts({ keyword, limit: 100 })
        .then((res) => {
          let max = 0;
          for (const p of res.products || []) {
            const price = Number(p.price);
            const old = Number(p.oldPrice);
            if (price > 0 && old > price) max = Math.max(max, Math.floor(((old - price) / old) * 100));
          }
          return max > 0 ? max : null;
        })
        .catch(() => {
          discountCache.delete(keyword);
          return null;
        }),
    );
  }
  return discountCache.get(keyword)!;
};

// Highest real discount % (from oldPrice vs price) among products matching `keyword`, or null.
export function useKeywordMaxDiscount(keyword: string) {
  const [discount, setDiscount] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    fetchKeywordMaxDiscount(keyword).then((d) => {
      if (active) setDiscount(d);
    });
    return () => {
      active = false;
    };
  }, [keyword]);

  return discount;
}

type CategoryPreview = { images: string[]; total: number };
const categoryCache = new Map<string, Promise<CategoryPreview>>();

const fetchCategoryPreview = (category: string, count: number) => {
  const key = `${category}|${count}`;
  if (!categoryCache.has(key)) {
    categoryCache.set(
      key,
      getProducts({ category, limit: count, sort: 'Popular' })
        .then((res) => ({
          images: (res.products || []).map((p) => p.image).filter(Boolean),
          total: Number(res.total) || (res.products || []).length,
        }))
        .catch(() => {
          categoryCache.delete(key);
          return { images: [], total: 0 };
        }),
    );
  }
  return categoryCache.get(key)!;
};

// First `count` popular product images in `category` plus its real product total.
export function useCategoryPreview(category: string, count = 4) {
  const [preview, setPreview] = useState<CategoryPreview>({ images: [], total: 0 });

  useEffect(() => {
    let active = true;
    fetchCategoryPreview(category, count).then((p) => {
      if (active) setPreview(p);
    });
    return () => {
      active = false;
    };
  }, [category, count]);

  return preview;
}

const totalCache = new Map<string, Promise<number | null>>();

// Real total product count in the catalog (optionally for one category), or null.
export function useCatalogTotal(category?: string) {
  const [total, setTotal] = useState<number | null>(null);

  useEffect(() => {
    const key = category || '*';
    if (!totalCache.has(key)) {
      totalCache.set(
        key,
        getProducts({ category, limit: 1 })
          .then((res) => (Number(res.total) > 0 ? Number(res.total) : null))
          .catch(() => {
            totalCache.delete(key);
            return null;
          }),
      );
    }
    let active = true;
    totalCache.get(key)!.then((t) => {
      if (active) setTotal(t);
    });
    return () => {
      active = false;
    };
  }, [category]);

  return total;
}
