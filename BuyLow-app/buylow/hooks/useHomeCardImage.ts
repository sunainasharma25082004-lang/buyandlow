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
