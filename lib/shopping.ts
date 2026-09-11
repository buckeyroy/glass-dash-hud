export type ShopLink = {
  label: string;
  href: string;
  hint?: string;
};

export const AMAZON_HOME = "https://www.amazon.com";

export function amazonSearchUrl(query: string): string {
  const q = query.trim();
  return q
    ? `https://www.amazon.com/s?k=${encodeURIComponent(q)}`
    : AMAZON_HOME;
}

export const SHOP_QUICK_ACTIONS: ShopLink[] = [
  { label: "Today's Deals", href: "https://www.amazon.com/gp/goldbox", hint: "Lightning deals" },
  { label: "Prime", href: "https://www.amazon.com/prime", hint: "Benefits & signup" },
  { label: "Your Orders", href: "https://www.amazon.com/gp/css/order-history", hint: "Track & return" },
  { label: "Cart", href: "https://www.amazon.com/gp/cart/view.html", hint: "Checkout" },
  { label: "Best Sellers", href: "https://www.amazon.com/gp/bestsellers", hint: "Top ranked" },
  { label: "Prime Video", href: "https://www.primevideo.com", hint: "Included streaming" },
];

export const SHOP_DEPARTMENTS: ShopLink[] = [
  { label: "Electronics", href: "https://www.amazon.com/electronics" },
  { label: "Home & Kitchen", href: "https://www.amazon.com/home-garden" },
  { label: "Books", href: "https://www.amazon.com/books" },
  { label: "Fashion", href: "https://www.amazon.com/fashion" },
  { label: "Grocery", href: "https://www.amazon.com/groceries" },
  { label: "Toys & Games", href: "https://www.amazon.com/toys" },
];
