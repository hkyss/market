/**
 * Source of truth for interface copy. A new language adds a sibling file with
 * the same shape; product content is translated in the admin instead.
 */
export const en = {
  common: {
    themeSystem: "Appearance: follows your system",
    themeLight: "Appearance: light",
    themeDark: "Appearance: dark",
    brand: "Resonant",
    tagline: "Instruments and audio equipment, chosen carefully.",
    search: "Search",
    searchPlaceholder: "Search guitars, amps, cables…",
    cart: "Cart",
    favorites: "Favorites",
    compare: "Compare",
    account: "Account",
    signIn: "Sign in",
    signOut: "Sign out",
    menu: "Menu",
    close: "Close",
    loading: "Loading",
    save: "Save",
    cancel: "Cancel",
    remove: "Remove",
    apply: "Apply",
    clear: "Clear",
    all: "All",
    from: "From",
    to: "To",
    optional: "Optional",
    required: "Required"
  },
  nav: {
    catalog: "Catalog",
    categories: "Categories",
    allProducts: "All products",
    promotions: "Promotions",
    journal: "Journal",
    faq: "FAQ",
    contact: "Contact"
  },
  home: {
    heroTitle: "Gear that earns its place",
    heroBody:
      "A tight catalogue of instruments, amplification and studio equipment. Every item is specified, measured and in stock before it is listed.",
    browseCatalog: "Browse the catalog",
    featured: "Selected this season",
    newArrivals: "New arrivals",
    fromTheJournal: "From the journal",
    shopByCategory: "Shop by category"
  },
  saved: {
    favoritesEmpty: "Nothing saved yet",
    favoritesEmptyBody:
      "Anything you mark with a heart is kept here, and follows you once you sign in.",
    compareEmpty: "Nothing to compare",
    compareEmptyBody: "Add two or more products and their differences appear side by side.",
    compareHint: "Up to {count} products at a time; rows that match on every product are hidden.",
    compareIdentical: "These products match on every comparable specification.",
    addToFavorites: "Save",
    addToCompare: "Compare"
  },
  catalog: {
    title: "Catalog",
    filters: "Filters",
    sort: "Sort",
    sortRelevance: "Relevance",
    sortPriceAsc: "Price, low to high",
    sortPriceDesc: "Price, high to low",
    sortNewest: "Newest",
    sortName: "Name",
    resultCount: { one: "{count} product", other: "{count} products" },
    searchResults: "Results for “{query}”",
    noResults: "Nothing matches these filters",
    noResultsBody: "Try removing a filter or widening the price range.",
    clearFilters: "Clear all filters",
    inStock: "In stock",
    // A template rather than a function: labels cross into client components,
    // and a function cannot be serialised over that boundary.
    lowStock: "Only {count} left",
    lastOne: "Last one",
    outOfStock: "Out of stock",
    priceRange: "Price",
    brand: "Brand",
    availability: "Availability",
    quickView: "Quick view",
    quickViewDescription: "Price, availability and key specifications, without leaving the list.",
    fullDetails: "Full details"
  },
  search: {
    searching: "Searching…",
    noResults: "Nothing matches that",
    showAll: "Show all {count} results"
  },
  product: {
    boughtTogether: "Often bought together",
    similar: "Similar instruments",
    recentlyViewed: "Recently viewed",
    addToCart: "Add to cart",
    addedToCart: "Added to cart",
    options: "Choose an option",
    notifyMe: "Notify me when available",
    watchPrice: "Tell me if the price drops",
    askQuestion: "Ask about this product",
    specifications: "Specifications",
    description: "Description",
    reviews: "Reviews",
    relatedProducts: "You may also like",
    sku: "SKU",
    quantity: "Quantity",
    verifiedPurchase: "Verified purchase",
    writeReview: "Write a review",
    reviewPhotos: "Photographs",
    reviewPhotosHint: "Up to four; they appear once the review is approved.",
    noReviews: "No reviews yet",
    reviewPending: "Thank you — your review is queued for moderation.",
    reviewSignIn: "Reviews are written from an account.",
    rating: "Rating",
    shippingFrom: "Shipping from"
  },
  cart: {
    title: "Your cart",
    empty: "Your cart is empty",
    emptyBody: "Everything you add will be kept here, on any device.",
    subtotal: "Subtotal",
    discount: "Discount",
    shipping: "Shipping",
    total: "Total",
    checkout: "Checkout",
    continueShopping: "Continue shopping",
    promoCode: "Promo code",
    applyPromoCode: "Apply code",
    redeemPoints: "Redeem points",
    pointsAvailable: "{count} points available"
  },
  checkout: {
    title: "Checkout",
    contact: "Contact",
    delivery: "Delivery",
    payment: "Payment",
    review: "Review",
    placeOrder: "Place order",
    orderPlaced: "Order placed",
    orderNumber: "Order {number}",
    thankYou: "Thank you. A confirmation is on its way to {email}."
  },
  account: {
    title: "Account",
    overview: "Overview",
    orders: "Orders",
    addresses: "Addresses",
    loyalty: "Loyalty",
    profile: "Profile",
    pointsBalance: "Points balance",
    tier: "Tier",
    noOrders: "No orders yet",
    orderHistory: "Order history",
    reorder: "Reorder"
  },
  forms: {
    name: "Name",
    email: "Email",
    phone: "Phone",
    message: "Message",
    send: "Send",
    sent: "Thank you — we will be in touch.",
    failed: "Something went wrong. Please try again."
  },
  tradeIn: {
    title: "Trade-in",
    intro:
      "Tell us what you have and its honest condition. We reply with a figure you can put towards anything in the catalog, or take as a transfer.",
    instrument: "Instrument or equipment",
    condition: "Condition",
    conditions: {
      mint: "Mint — as it left the factory",
      good: "Good — light marks, plays perfectly",
      playable: "Playable — visible wear, works",
      project: "Project — needs work"
    }
  },
  offline: {
    title: "No connection",
    body: "The page could not be reached. Your cart and account are safe — they live on the server, not in this tab.",
    retry: "Try again"
  },
  push: {
    enable: "Notify me about my orders",
    enabled: "Order notifications on",
    blocked: "Notifications are blocked in this browser's settings.",
    unsupported: "This browser cannot show notifications."
  },
  support: {
    open: "Chat with us",
    title: "Support",
    online: "We are online",
    offline: "Away — we reply by email",
    placeholder: "Write a message",
    send: "Send",
    close: "Close chat",
    staffTyping: "Support is typing…",
    shopperTyping: "The shopper is typing…",
    empty: "Ask us anything about an instrument, an order or a delivery.",
    noConversations: "No conversations yet",
    pickConversation: "Pick a conversation",
    guest: "Guest"
  },
  admin: {
    images: "Images",
    noImages: "No images yet",
    addImage: "Add image",
    uploading: "Uploading…",
    conversations: "Conversations",
    newOrder: "New order",
    newEnquiry: "New enquiry",
    newReview: "Review awaiting moderation",
    newMessage: "New message from a shopper",
    dashboard: "Dashboard",
    catalog: "Catalog",
    products: "Products",
    categories: "Categories",
    attributes: "Attributes",
    orders: "Orders",
    customers: "Customers",
    promotions: "Promotions",
    shipping: "Shipping",
    content: "Content",
    submissions: "Submissions",
    reviews: "Reviews",
    settings: "Settings"
  }
} as const;

export type Dictionary = typeof en;
