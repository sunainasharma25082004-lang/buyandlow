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
