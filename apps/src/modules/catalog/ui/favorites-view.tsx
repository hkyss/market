"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { ProductCard as ProductCardModel } from "../domain/product";
import { ProductCard } from "./product-card";
import { Button, EmptyState, Skeleton } from "@/ui";
import { savedProductsAction } from "../application/saved-queries";
import { useSaved } from "@/modules/saved/ui";

export interface FavoritesViewProps {
  locale: string;
  labels: {
    empty: string;
    emptyBody: string;
    browse: string;
    inStock: string;
    outOfStock: string;
    favorite: string;
    compare: string;
  };
}

export function FavoritesView({ locale, labels }: FavoritesViewProps) {
  const saved = useSaved();
  const ids = saved.ids.favorites;
  const [products, setProducts] = useState<ProductCardModel[]>();

  useEffect(() => {
    let cancelled = false;
    void savedProductsAction(ids).then((result) => {
      if (!cancelled) setProducts(result);
    });
    return () => {
      cancelled = true;
    };
  }, [ids]);

  if (products === undefined && ids.length > 0) {
    return (
      <div className="grid grid-cols-2 gap-x-5 gap-y-10 md:grid-cols-3 lg:grid-cols-4">
        {ids.map((id) => (
          <Skeleton key={id} className="aspect-4/3" />
        ))}
      </div>
    );
  }

  if (!products || products.length === 0) {
    return (
      <EmptyState
        title={labels.empty}
        description={labels.emptyBody}
        action={
          <Button asChild>
            <Link href="/catalog">{labels.browse}</Link>
          </Button>
        }
      />
    );
  }

  return (
    <div className="grid grid-cols-2 gap-x-5 gap-y-10 md:grid-cols-3 lg:grid-cols-4">
      {products.map((product) => (
        <ProductCard
          key={product.id}
          product={product}
          locale={locale}
          labels={{
            inStock: labels.inStock,
            outOfStock: labels.outOfStock,
            favorite: labels.favorite,
            compare: labels.compare
          }}
        />
      ))}
    </div>
  );
}
