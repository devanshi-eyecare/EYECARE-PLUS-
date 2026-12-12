(function (root) {
  'use strict';

  /**
   * Shopify Headless Storefront API Configuration & Live Inventory/Cart Service.
   * All inventory and product checks use `cache: 'no-store'` with zero client-side
   * inventory caching so Shopify quantityAvailable/availableForSale updates reflect immediately.
   */
  const SHOPIFY_CONFIG = {
    domain: 'uf9zeu-a6.myshopify.com',
    storefrontAccessToken: '9a2972aa70df3d04b6bfdb7825f7ccf5d',
    apiVersion: '2026-10',
    endpoint: 'https://uf9zeu-a6.myshopify.com/api/2026-10/graphql.json',
    whatsappNumber: '918160978349'
  };

  const CART_ID_KEY = 'ec_shopify_cart_id';
  const LOCAL_CART_KEY = 'luxury_cart';

  let liveCatalogPromise = null;
  let lastLiveIndex = null; // In-memory for current fetch only; invalidated before every explicit sync
  let liveCheckoutUrl = '';

  async function gqlFetch(query, variables) {
    const res = await fetch(SHOPIFY_CONFIG.endpoint, {
      method: 'POST',
      cache: 'no-store',
      headers: {
        'Content-Type': 'application/json',
        'X-Shopify-Storefront-Access-Token': SHOPIFY_CONFIG.storefrontAccessToken
      },
      body: JSON.stringify({ query, variables: variables || {} })
    });
    if (!res.ok) {
      throw new Error(`Shopify Storefront HTTP ${res.status}`);
    }
    const json = await res.json();
    if (json.errors && json.errors.length) {
      throw new Error(json.errors.map(e => e.message).join('; '));
    }
    return json.data;
  }

  function isRayBanMetaProduct(p) {
    if (!p) return false;
    const vendor = String(p.vendor || p.brand || '').toLowerCase();
    if (vendor.includes('oakley')) return false;
    const tags = Array.isArray(p.tags) ? p.tags.map(t => String(t).trim().toLowerCase()) : [];
    const title = String(p.title || '').toLowerCase();
    const cat = String(p.category || '').toLowerCase();
    const pType = String(p.productType || '').toLowerCase();
    if (/ray-?ban/i.test(vendor) && vendor.includes('meta')) return true;
    if (p.brandSlug === 'ai-glasses') return true;
    if (tags.includes('ai glasses') || tags.includes('ray-ban meta') || tags.includes('rayban meta')) return true;
    if (pType === 'smart glasses' || cat === 'ai glasses') return true;
    if (/\bmeta\b/i.test(title) && (/ray-?ban/i.test(vendor) || /ray-?ban/i.test(title) || /^0?rw\d/i.test(p.modelCode || ''))) return true;
    if (/\bmeta\b/i.test(cat) && !vendor.includes('oakley')) return true;
    return false;
  }

  function stripImageLimiters(url) {
    if (!url || typeof url !== 'string') return '';
    let u = url.trim();
    if (!u) return '';
    if (u.startsWith('//')) u = 'https:' + u;
    try {
      const parsed = new URL(u);
      parsed.searchParams.delete('width');
      parsed.searchParams.delete('w');
      parsed.searchParams.delete('height');
      parsed.searchParams.delete('h');
      parsed.searchParams.delete('format');
      parsed.pathname = parsed.pathname
        .replace(/_[0-9]+x[0-9]*(\.[a-z0-9]+)$/i, '$1')
        .replace(/_(small|medium|compact|large|grande|pico|thumb)(\.[a-z0-9]+)$/i, '$2');
      return parsed.toString();
    } catch (_) {
      return u;
    }
  }

  function formatInr(amount) {
    const num = Number(amount);
    if (!Number.isFinite(num)) return '₹0';
    return '₹' + Math.round(num).toLocaleString('en-IN');
  }

  function normalizeShopifyNode(node) {
    const variantEdges = (node.variants && node.variants.edges) || [];
    const variants = variantEdges.map(e => e.node);
    const primaryVariant = variants[0] || null;
    const tags = Array.isArray(node.tags) ? node.tags : [];
    const hasInquireTag = tags.some(t => String(t).trim().toLowerCase() === 'inquire-now');
    const isMeta = isRayBanMetaProduct({
      vendor: node.vendor,
      title: node.title,
      tags,
      category: node.productType
    });

    const priceAmt = primaryVariant && primaryVariant.price
      ? Number(primaryVariant.price.amount)
      : Number(node.priceRange && node.priceRange.minVariantPrice ? node.priceRange.minVariantPrice.amount : 0);

    const images = ((node.images && node.images.edges) || []).map(e => stripImageLimiters(e.node.url)).filter(Boolean);
    const sumVariantQty = variants.some(v => typeof v.quantityAvailable === 'number')
      ? variants.reduce((s, v) => s + (Number(v.quantityAvailable) || 0), 0)
      : null;
    const qtyAvail = primaryVariant && typeof primaryVariant.quantityAvailable === 'number'
      ? primaryVariant.quantityAvailable
      : (typeof node.totalInventory === 'number' ? node.totalInventory : sumVariantQty);

    const sku = (primaryVariant && primaryVariant.sku) || node.handle || '';

    return {
      shopifyId: node.id,
      shopifyHandle: node.handle,
      variantId: primaryVariant ? primaryVariant.id : null,
      sku,
      modelCode: sku.split('-')[0] || '',
      title: node.title,
      brand: isMeta ? 'Ray-Ban | Meta' : (node.vendor || 'EYE CARE'),
      brandSlug: isMeta ? 'ai-glasses' : String(node.vendor || 'eyewear').toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      category: isMeta ? 'AI Glasses' : (node.productType || 'Eyewear'),
      subCategory: isMeta ? 'Ray-Ban Meta' : undefined,
      description: node.description || '',
      price: Math.round(priceAmt),
      formattedPrice: formatInr(priceAmt),
      mainImage: images[0] || '',
      hoverImage: images[1] || images[0] || '',
      images,
      tags,
      collections: ((node.collections && node.collections.edges) || []).map(e => e.node),
      availableForSale: typeof (primaryVariant && primaryVariant.availableForSale) === 'boolean'
        ? primaryVariant.availableForSale
        : Boolean(node.availableForSale),
      quantityAvailable: qtyAvail,
      hasInquireTag,
      variants: variants.map(v => ({
        id: v.id,
        shopifyVariantId: v.id,
        title: v.title,
        sku: v.sku || sku,
        price: v.price ? Math.round(Number(v.price.amount)) : Math.round(priceAmt),
        formattedPrice: v.price ? formatInr(v.price.amount) : formatInr(priceAmt),
        availableForSale: Boolean(v.availableForSale),
        quantityAvailable: typeof v.quantityAvailable === 'number' ? v.quantityAvailable : null,
        image: v.image ? v.image.url : (images[0] || '')
      }))
    };
  }

  function buildLookupIndex(shopifyProducts) {
    const bySku = new Map();
    const byHandle = new Map();
    const byTitle = new Map();
    shopifyProducts.forEach(sp => {
      if (sp.sku) bySku.set(String(sp.sku).trim().toUpperCase(), sp);
      if (sp.shopifyHandle) byHandle.set(String(sp.shopifyHandle).trim().toLowerCase(), sp);
      if (sp.title) byTitle.set(String(sp.title).trim().toLowerCase(), sp);
      if (Array.isArray(sp.variants)) {
        sp.variants.forEach(v => {
          if (v.sku) bySku.set(String(v.sku).trim().toUpperCase(), { ...sp, variantId: v.shopifyVariantId, sku: v.sku, availableForSale: v.availableForSale, quantityAvailable: v.quantityAvailable, price: v.price, formattedPrice: v.formattedPrice });
        });
      }
    });
    return { items: shopifyProducts, bySku, byHandle, byTitle };
  }

  const PRODUCTS_QUERY = `query LiveCatalog($cursor: String) {
    products(first: 250, after: $cursor) {
      pageInfo { hasNextPage endCursor }
      edges {
        node {
          id
          title
          handle
          description
          vendor
          productType
          tags
          availableForSale
          totalInventory
          priceRange { minVariantPrice { amount currencyCode } }
          images(first: 4) { edges { node { url } } }
          collections(first: 6) { edges { node { id title handle } } }
          variants(first: 10) {
            edges {
              node {
                id
                title
                sku
                availableForSale
                quantityAvailable
                price { amount currencyCode }
                image { url }
              }
            }
          }
        }
      }
    }
  }`;

  const AI_GLASSES_QUERY = `query LiveAiGlasses($cursor: String) {
    products(first: 100, after: $cursor, query: "tag:'AI Glasses' OR tag:'Ray-Ban Meta' OR product_type:'Smart Glasses'") {
      pageInfo { hasNextPage endCursor }
      edges {
        node {
          id
          title
          handle
          description
          vendor
          productType
          tags
          availableForSale
          totalInventory
          priceRange { minVariantPrice { amount currencyCode } }
          images(first: 6) { edges { node { url } } }
          collections(first: 6) { edges { node { id title handle } } }
          variants(first: 10) {
            edges {
              node {
                id
                title
                sku
                availableForSale
                quantityAvailable
                price { amount currencyCode }
                image { url }
              }
            }
          }
        }
      }
    }
  }`;

  /**
   * Fetches all active Ray-Ban Meta AI Glasses directly from Shopify using tag/product_type query (paginated at first: 100).
   */
  async function fetchLiveAiGlasses(forceFresh = true) {
    const items = [];
    let cursor = null;
    do {
      const data = await gqlFetch(AI_GLASSES_QUERY, { cursor });
      const conn = data && data.products;
      if (!conn) break;
      for (const edge of conn.edges || []) {
        const normalized = normalizeShopifyNode(edge.node);
        normalized.brand = 'Ray-Ban | Meta';
        normalized.brandSlug = 'ai-glasses';
        normalized.category = 'AI Glasses';
        normalized.subCategory = 'Ray-Ban Meta';
        normalized._shopifySynced = true;
        items.push(normalized);
      }
      cursor = conn.pageInfo && conn.pageInfo.hasNextPage ? conn.pageInfo.endCursor : null;
    } while (cursor);
    return items;
  }

  /**
   * Always fetches live inventory & availability directly from Shopify without stale caching.
   */
  async function fetchLiveCatalog(forceFresh = true) {
    if (!forceFresh && liveCatalogPromise) return liveCatalogPromise;
    liveCatalogPromise = (async () => {
      const all = [];
      let cursor = null;
      do {
        const data = await gqlFetch(PRODUCTS_QUERY, { cursor });
        const conn = data && data.products;
        if (!conn) break;
        for (const edge of conn.edges || []) {
          all.push(normalizeShopifyNode(edge.node));
        }
        cursor = conn.pageInfo && conn.pageInfo.hasNextPage ? conn.pageInfo.endCursor : null;
      } while (cursor);
      const index = buildLookupIndex(all);
      lastLiveIndex = index;
      return index;
    })();
    try {
      return await liveCatalogPromise;
    } catch (err) {
      liveCatalogPromise = null;
      throw err;
    }
  }

  /**
   * Uncached single-product availability check by Shopify handle, SKU, or title.
   */
  async function fetchLiveProductStatus(product) {
    if (!product) return null;
    const handle = product.shopifyHandle || extractHandleSlug(product.handle);
    const sku = getProductSku(product);

    const SINGLE_BY_HANDLE = `query ProductStatusByHandle($handle: String!) {
      product(handle: $handle) {
        id title handle vendor productType tags availableForSale totalInventory
        priceRange { minVariantPrice { amount currencyCode } }
        images(first: 2) { edges { node { url } } }
        variants(first: 10) {
          edges {
            node { id title sku availableForSale quantityAvailable price { amount currencyCode } }
          }
        }
      }
    }`;

    const SEARCH_BY_QUERY = `query ProductStatusBySearch($q: String!) {
      products(first: 5, query: $q) {
        edges {
          node {
            id title handle vendor productType tags availableForSale totalInventory
            priceRange { minVariantPrice { amount currencyCode } }
            images(first: 2) { edges { node { url } } }
            variants(first: 10) {
              edges {
                node { id title sku availableForSale quantityAvailable price { amount currencyCode } }
              }
            }
          }
        }
      }
    }`;

    let normalized = null;
    if (handle) {
      try {
        const res = await gqlFetch(SINGLE_BY_HANDLE, { handle });
        if (res && res.product) normalized = normalizeShopifyNode(res.product);
      } catch (_) {}
    }

    if (!normalized) {
      const searchQueries = [];
      if (sku) searchQueries.push(`sku:${sku}`);
      if (product.title) searchQueries.push(`title:"${String(product.title).replace(/"/g, '')}"`);

      for (const q of searchQueries) {
        try {
          const res = await gqlFetch(SEARCH_BY_QUERY, { q });
          const edges = res && res.products && res.products.edges ? res.products.edges : [];
          if (edges.length > 0) {
            const exactSkuEdge = edges.find(e =>
              ((e.node.variants && e.node.variants.edges) || []).some(
                v => v.node.sku && String(v.node.sku).trim().toUpperCase() === sku.toUpperCase()
              )
            );
            normalized = normalizeShopifyNode((exactSkuEdge || edges[0]).node);
            break;
          }
        } catch (_) {}
      }
    }

    if (normalized && Array.isArray(normalized.variants) && normalized.variants.length > 1) {
      const targetSku = String(sku || '').trim().toUpperCase();
      const targetVid = String(product.shopifyVariantId || product.variantId || '').trim();
      const targetColor = String(product.primaryColor || product.color || product.colorVariant || '').trim().toLowerCase();
      const matchedVar =
        normalized.variants.find(v => targetVid && v.shopifyVariantId === targetVid) ||
        normalized.variants.find(v => targetSku && String(v.sku || '').trim().toUpperCase() === targetSku) ||
        normalized.variants.find(v => targetColor && String(v.title || '').trim().toLowerCase() === targetColor);
      if (matchedVar) {
        normalized.variantId = matchedVar.shopifyVariantId;
        normalized.sku = matchedVar.sku || normalized.sku;
        normalized.availableForSale = matchedVar.availableForSale;
        normalized.quantityAvailable = matchedVar.quantityAvailable;
        if (Number.isFinite(matchedVar.price) && matchedVar.price > 0) {
          normalized.price = matchedVar.price;
          normalized.formattedPrice = matchedVar.formattedPrice;
        }
      }
    }
    return normalized;
  }

  function extractHandleSlug(rawHandle) {
    if (!rawHandle || typeof rawHandle !== 'string') return '';
    const cleaned = rawHandle.split('?')[0].trim();
    if (cleaned.includes('/products/')) {
      return cleaned.split('/products/').pop().replace(/\/+$/, '').toLowerCase();
    }
    return /^[a-z0-9-]+$/i.test(cleaned) ? cleaned.toLowerCase() : '';
  }

  function getProductSku(p) {
    if (!p) return '';
    if (p.sku) return String(p.sku).trim();
    if (p.modelCode && p.id !== undefined) return `${p.modelCode}-${p.id}`;
    if (p.modelCode) return String(p.modelCode).trim();
    return p.id !== undefined ? `EC-${p.id}` : 'EYEWEAR';
  }

  function matchLiveShopifyProduct(localProd, index) {
    if (!localProd || !index) return null;
    const sku = getProductSku(localProd).toUpperCase();
    if (sku && index.bySku.has(sku)) return index.bySku.get(sku);
    const modelSku = localProd.modelCode ? String(localProd.modelCode).trim().toUpperCase() : '';
    if (modelSku && index.bySku.has(modelSku)) return index.bySku.get(modelSku);
    const handle = extractHandleSlug(localProd.shopifyHandle || localProd.handle);
    if (handle && index.byHandle.has(handle)) return index.byHandle.get(handle);
    const titleKey = String(localProd.title || '').trim().toLowerCase();
    if (titleKey && index.byTitle.has(titleKey)) return index.byTitle.get(titleKey);
    return null;
  }

  function mergeLiveIntoProduct(target, live) {
    if (!target || !live) return target;
    target.shopifyId = live.shopifyId;
    target.shopifyHandle = live.shopifyHandle;
    target.variantId = live.variantId || target.variantId;
    if (live.sku) target.sku = live.sku;
    target.availableForSale = live.availableForSale;
    target.quantityAvailable = live.quantityAvailable;
    target.tags = live.tags || [];
    target.hasInquireTag = Boolean(live.hasInquireTag);
    if (Array.isArray(live.collections) && live.collections.length) {
      target.collections = live.collections;
    }
    if (Number.isFinite(live.price) && live.price > 0) {
      target.price = live.price;
      target.formattedPrice = live.formattedPrice;
    }
    if (Array.isArray(live.variants) && live.variants.length) {
      target._shopifyVariants = live.variants;
      if (Array.isArray(target.variants)) {
        target.variants.forEach(sv => {
          const svSku = String(sv.sku || '').trim().toUpperCase();
          const svColor = String(sv.color || '').trim().toLowerCase();
          const hit = live.variants.find(lv =>
            (svSku && String(lv.sku || '').trim().toUpperCase() === svSku) ||
            (svColor && String(lv.title || '').trim().toLowerCase() === svColor)
          ) || (lastLiveIndex && svSku && lastLiveIndex.bySku.get(svSku));
          if (hit) {
            sv.shopifyVariantId = hit.shopifyVariantId || hit.variantId || sv.shopifyVariantId;
            sv.availableForSale = hit.availableForSale;
            sv.quantityAvailable = hit.quantityAvailable;
            const ok = hit.availableForSale === true && (typeof hit.quantityAvailable !== 'number' || hit.quantityAvailable >= 1);
            sv.inStock = ok;
            sv.isInquire = !ok;
          }
        });
      }
    }
    target._shopifySynced = true;
    const syncedState = getAvailabilityState(target);
    target.inStock = syncedState.canAddToCart;
    target.isInquire = syncedState.isInquire;
    target.stockStatus = syncedState.canAddToCart ? 'In stock' : 'Inquire Now';
    target.stock = target.stockStatus;
    return target;
  }

  let autoResyncInstalled = false;
  function enableAutoResync(getVisibleListFn) {
    root.__ecGetVisibleProducts = getVisibleListFn;
    if (autoResyncInstalled) return;
    autoResyncInstalled = true;
    const trigger = () => {
      if (document.hidden) return;
      if (typeof root.__ecGetVisibleProducts === 'function') {
        syncVisibleCards(root.__ecGetVisibleProducts());
      }
    };
    document.addEventListener('visibilitychange', trigger);
    root.addEventListener('focus', trigger);
  }

  function isBalmainProduct(product) {
    if (!product) return false;
    const brandStr = `${product.brand || ''} ${product.brandName || ''} ${product.brandSlug || ''} ${product.vendor || ''}`;
    if (/\bbalmain\b/i.test(brandStr)) return true;
    const id = product.id;
    if (typeof id === 'number' && id >= 2000 && id < 3000) return true;
    if (typeof id === 'string' && /^balmain-/i.test(id)) return true;
    return false;
  }

  /**
   * Computes Add to Cart vs Inquire Now state per Shopify live rules:
   * - Balmain catalog items always show Inquire Now (no Add to Cart).
   * - If `availableForSale === true` AND `quantityAvailable >= 1` AND NOT tagged `inquire-now`: Add to Cart.
   * - If `quantityAvailable <= 0` OR `availableForSale === false` OR tagged `inquire-now`: Inquire Now (WhatsApp).
   */
  function getAvailabilityState(product) {
    if (!product) {
      return { canAddToCart: false, isInquire: true, availableForSale: false, quantityAvailable: 0, whatsappUrl: buildWhatsAppUrl('Eyewear Frame', '') };
    }
    const title = String(product.title || 'Luxury Eyewear Frame').trim();
    const sku = getProductSku(product);
    const variantColor = String(product.selectedVariantColor || product.primaryColor || product.color || product.colorVariant || '').trim();
    const tags = Array.isArray(product.tags) ? product.tags.map(t => String(t).trim().toLowerCase()) : [];
    const isSynced = Boolean(product._shopifySynced);
    const hasInquireTag = Boolean(product.hasInquireTag) || tags.includes('inquire-now') || isBalmainProduct(product);

    let availableForSale;
    let quantityAvailable;

    if (isSynced || typeof product.availableForSale === 'boolean' || typeof product.quantityAvailable === 'number') {
      availableForSale = typeof product.availableForSale === 'boolean' ? product.availableForSale : true;
      quantityAvailable = typeof product.quantityAvailable === 'number' ? product.quantityAvailable : (availableForSale ? 1 : 0);
    } else {
      // Pre-sync fallback based on local catalog fields while awaiting/if Shopify endpoint is unreachable
      const rawStock = (product.rawColumns && (product.rawColumns['product-stock'] || product.rawColumns.stock)) || '';
      const stockText = `${product.stockStatus || ''} ${product.stock || ''} ${rawStock}`.toLowerCase();
      const localInquire = Boolean(product.isInquire || stockText.includes('inquire') || stockText.includes('sold'));
      availableForSale = !localInquire;
      quantityAvailable = localInquire ? 0 : 10;
    }

    // When live Shopify Storefront responds (_shopifySynced), Shopify availableForSale & quantityAvailable > 0 strictly override local fallback status
    const canAddToCart = isSynced
      ? (availableForSale === true && quantityAvailable >= 1)
      : (availableForSale === true && quantityAvailable >= 1 && !hasInquireTag && !isBalmainProduct(product));

    return {
      canAddToCart,
      isInquire: !canAddToCart,
      availableForSale,
      quantityAvailable,
      hasInquireTag,
      sku,
      title,
      variantColor,
      whatsappUrl: buildWhatsAppUrl(title, variantColor)
    };
  }

  /**
   * Orders catalog items so available (Add to Cart) pieces appear first and Inquire Now pieces afterwards.
   */
  function sortAvailableFirst(list) {
    if (!Array.isArray(list)) return [];
    return list
      .map((item, idx) => ({ item, idx, rank: getAvailabilityState(item).canAddToCart ? 0 : 1 }))
      .sort((a, b) => (a.rank - b.rank) || (a.idx - b.idx))
      .map(entry => entry.item);
  }

  function buildWhatsAppUrl(title, variantColor) {
    const cleanTitle = String(title || 'Luxury Frame').replace(/\s+/g, ' ').trim();
    const cleanColor = String(variantColor || '').replace(/\s+/g, ' ').trim();
    const hasVariant = cleanColor && !/^(default title|n\/a|standard|classic)$/i.test(cleanColor) && !cleanTitle.toLowerCase().includes(cleanColor.toLowerCase());
    const detail = hasVariant ? `${cleanTitle} (${cleanColor})` : cleanTitle;
    const message = `Hi EYE CARE, I would like to inquire about ${detail}`;
    return `https://wa.me/${SHOPIFY_CONFIG.whatsappNumber}?text=${encodeURIComponent(message)}`;
  }

  function closeAllCardInquiryMenus(exceptId) {
    document.querySelectorAll('.card-inquire-options').forEach(el => {
      if (!exceptId || el.getAttribute('data-product-id') !== String(exceptId)) {
        el.classList.add('hidden');
      }
    });
  }

  function toggleCardInquiryMenu(event, productId) {
    if (event) {
      event.preventDefault();
      event.stopPropagation();
    }
    const idStr = String(productId);
    closeAllCardInquiryMenus(idStr);
    const target = document.querySelector(`.card-inquire-options[data-product-id="${idStr}"]`);
    if (target) {
      target.classList.toggle('hidden');
    }
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.card-inquire-wrap')) {
        closeAllCardInquiryMenus();
      }
    });
  }

  /**
   * Renders the compact card action control inside `.card-stock-badge`
   * matching existing card grid proportions cleanly on desktop & mobile.
   */
  function renderCardActionHtml(product, opts) {
    const state = getAvailabilityState(product);
    const idArg = JSON.stringify(product.id);
    const idStr = String(product.id);
    const compact = opts && opts.compact;
    const baseCls = compact
      ? 'text-[9px] font-black uppercase px-2 py-0.5 rounded-full transition-colors whitespace-nowrap inline-flex items-center justify-center'
      : 'text-[9px] font-black uppercase px-2.5 py-0.5 rounded-full transition-colors whitespace-nowrap inline-flex items-center justify-center';

    if (state.isInquire) {
      return `<div class="relative inline-flex items-center card-inquire-wrap" data-product-id="${idStr}"><button type="button" onclick="ShopifyStorefront.toggleCardInquiryMenu(event, ${idArg})" data-action="inquire-now" data-product-id="${idStr}" class="${baseCls} bg-amber-50 text-amber-900 border border-amber-300 shadow-xs hover:bg-amber-100 cursor-pointer">Inquire Now</button><div class="card-inquire-options hidden absolute right-0 bottom-full mb-1.5 z-40 flex items-center gap-1 bg-white border border-slate-200 rounded-xl shadow-xl p-1.5 whitespace-nowrap" data-product-id="${idStr}"><a href="tel:+918160978349" onclick="event.stopPropagation();" class="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-900 border border-sky-200 text-[9px] font-black uppercase tracking-wider">Call Now</a><a href="${state.whatsappUrl}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation();" class="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 text-[9px] font-black uppercase tracking-wider">WhatsApp</a></div></div>`;
    }
    return `<button type="button" onclick="ShopifyStorefront.handleCardAddToCart(event, ${idArg})" data-action="add-to-cart" data-product-id="${idStr}" class="${baseCls} bg-slate-950 text-white border border-slate-950 hover:bg-slate-800 cursor-pointer shadow-xs">Add to Cart</button>`;
  }

  function findProductByIdAnywhere(pid) {
    const collections = [
      root.STORE_PRODUCTS,
      root.ALL_PRODUCTS,
      root.RAYBAN_PRODUCTS,
      root.AI_GLASSES_PRODUCTS,
      root.TOMFORD_PRODUCTS,
      root.BALMAIN_PRODUCTS,
      root.POLICE_PRODUCTS,
      root.PHILIPP_PLEIN_PRODUCTS,
      root.ARMANI_EXCHANGE_PRODUCTS,
      root.ARNETTE_PRODUCTS,
      lastLiveIndex && lastLiveIndex.items
    ].filter(Array.isArray);
    for (const arr of collections) {
      const hit = arr.find(p => String(p.id) === String(pid) || String(p.shopifyId) === String(pid));
      if (hit) return hit;
    }
    return null;
  }

  /**
   * Synchronizes rendered product cards on the page against fresh uncached Shopify Storefront data.
   */
  async function syncVisibleCards(productsList) {
    let index;
    try {
      index = await fetchLiveCatalog(true);
    } catch (_) {
      return; // Graceful fallback if Shopify Storefront endpoint is unavailable/404
    }
    const list = Array.isArray(productsList) ? productsList : [];
    const byId = new Map(list.map(p => [String(p.id), p]));

    const cardEntries = [];
    document.querySelectorAll('.card-stock-badge[data-product-id], [data-shopify-card-id]').forEach(el => {
      const pid = el.getAttribute('data-product-id') || el.getAttribute('data-shopify-card-id');
      const prod = byId.get(String(pid)) || findProductByIdAnywhere(pid);
      if (!prod) return;
      const live = matchLiveShopifyProduct(prod, index);
      if (live) {
        mergeLiveIntoProduct(prod, live);
      }
      el.innerHTML = renderCardActionHtml(prod);
      const cardEl = el.closest('.balmain-card, .police-card, .plein-card, .ax-card, .arnette-card');
      if (cardEl && cardEl.parentElement) {
        cardEntries.push({ cardEl, parent: cardEl.parentElement, rank: getAvailabilityState(prod).canAddToCart ? 0 : 1 });
      }
    });

    // Ensure available (Add to Cart) cards stay before Inquire Now cards even after live Shopify updates
    if (cardEntries.length > 1) {
      const parent = cardEntries[0].parent;
      const allSameParent = cardEntries.every(e => e.parent === parent);
      if (allSameParent) {
        let seenInq = false;
        let outOfOrder = false;
        for (const e of cardEntries) {
          if (e.rank === 1) seenInq = true;
          else if (seenInq) { outOfOrder = true; break; }
        }
        if (outOfOrder) {
          const ordered = [
            ...cardEntries.filter(e => e.rank === 0),
            ...cardEntries.filter(e => e.rank === 1)
          ];
          ordered.forEach(e => parent.appendChild(e.cardEl));
        }
      }
    }
  }

  /**
   * Synchronizes a single Product Detail Page (#addToBagBtn & #inquireNowBtn) live against Shopify.
   */
  async function syncProductDetailActions(product, onUpdated) {
    if (!product) return null;
    applyDetailButtonsState(product);
    try {
      const live = await fetchLiveProductStatus(product);
      if (live) {
        mergeLiveIntoProduct(product, live);
        applyDetailButtonsState(product);
        if (typeof onUpdated === 'function') onUpdated(product, live);
        return live;
      }
    } catch (_) {
      // Keep fallback UI state cleanly if endpoint is temporarily unreachable
    }
    return null;
  }

  function applyDetailButtonsState(product) {
    const state = getAvailabilityState(product);
    const addBtn = document.getElementById('addToBagBtn');
    const addLabel = document.getElementById('addBtnLabel');
    const inquireBtn = document.getElementById('inquireNowBtn');
    const stockEl = document.getElementById('stockStatusBadge');
    const inquirySlotsContainer = document.getElementById('inquirySlotsContainer');
    const waSlot = document.getElementById('inquiryWhatsappSlot');
    const callSlot = document.getElementById('inquiryCallSlot');
    const consultationBtn = document.getElementById('privateConsultationBtn');
    const modalWaSlot = document.getElementById('modalWhatsappSlot');
    const modalCallSlot = document.getElementById('modalCallSlot');
    const dispatchNote = document.getElementById('dispatchTimingNote');

    if (stockEl) {
      if (state.isInquire) {
        stockEl.innerHTML = `<span class="text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-950 border border-amber-300">Inquire Now</span>`;
      } else if (typeof state.quantityAvailable === 'number' && state.quantityAvailable <= 3) {
        stockEl.innerHTML = `<span class="text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300">Only ${state.quantityAvailable} Left</span>`;
      } else {
        stockEl.innerHTML = `<span class="text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">In Stock</span>`;
      }
    }

    if (addBtn && inquireBtn) {
      if (state.canAddToCart) {
        addBtn.classList.remove('hidden');
        if (addLabel) addLabel.textContent = 'Add to Cart';
        inquireBtn.classList.add('hidden');
        inquireBtn.setAttribute('aria-expanded', 'false');
        if (inquirySlotsContainer) inquirySlotsContainer.classList.add('hidden');
      } else {
        addBtn.classList.add('hidden');
        if (inquireBtn.tagName === 'A') inquireBtn.href = state.whatsappUrl;
        inquireBtn.classList.remove('hidden');
        inquireBtn.setAttribute('aria-expanded', 'false');
        if (inquirySlotsContainer) {
          const isParamOpen = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('inquire') === '1';
          if (isParamOpen) {
            inquirySlotsContainer.classList.remove('hidden');
            inquireBtn.setAttribute('aria-expanded', 'true');
          } else {
            inquirySlotsContainer.classList.add('hidden');
          }
        }
      }
    } else if (addBtn) {
      // Compatibility fallback if dedicated #inquireNowBtn isn't present
      if (state.canAddToCart) {
        addBtn.classList.remove('hidden');
        if (addLabel) addLabel.textContent = 'Add to Cart';
      } else {
        addBtn.classList.add('hidden');
      }
    }

    if (dispatchNote) {
      if (state.canAddToCart) {
        dispatchNote.classList.remove('hidden');
      } else {
        dispatchNote.classList.add('hidden');
      }
    }

    if (waSlot) {
      waSlot.href = state.whatsappUrl;
      waSlot.target = '_blank';
      waSlot.rel = 'noopener noreferrer';
      waSlot.removeAttribute('onclick');
    }

    if (callSlot) {
      callSlot.href = 'tel:+918160978349';
      callSlot.removeAttribute('onclick');
    }

    if (consultationBtn) {
      consultationBtn.href = state.whatsappUrl;
      consultationBtn.target = '_blank';
      consultationBtn.rel = 'noopener noreferrer';
    }

    if (modalWaSlot) {
      modalWaSlot.href = state.whatsappUrl;
      modalWaSlot.target = '_blank';
      modalWaSlot.rel = 'noopener noreferrer';
      modalWaSlot.removeAttribute('onclick');
    }

    if (modalCallSlot) {
      modalCallSlot.href = 'tel:+918160978349';
      modalCallSlot.removeAttribute('onclick');
    }
  }

  /* ================== SHOPIFY STOREFRONT CART API ================== */

  const CART_FRAGMENT = `
    id
    checkoutUrl
    totalQuantity
    lines(first: 50) {
      edges {
        node {
          id
          quantity
          merchandise {
            ... on ProductVariant {
              id
              title
              sku
              price { amount currencyCode }
              image { url }
              product { title handle }
            }
          }
        }
      }
    }
  `;

  async function cartCreate(lines) {
    const mutation = `mutation cartCreate($input: CartInput!) {
      cartCreate(input: $input) {
        cart { ${CART_FRAGMENT} }
        userErrors { field message }
      }
    }`;
    const data = await gqlFetch(mutation, { input: { lines } });
    const res = data && data.cartCreate;
    if (res && res.userErrors && res.userErrors.length) {
      throw new Error(res.userErrors.map(e => e.message).join('; '));
    }
    const cart = res && res.cart;
    if (cart) persistCartMeta(cart);
    return cart;
  }

  async function cartLinesAdd(cartId, lines) {
    const mutation = `mutation cartLinesAdd($cartId: ID!, $lines: [CartLineInput!]!) {
      cartLinesAdd(cartId: $cartId, lines: $lines) {
        cart { ${CART_FRAGMENT} }
        userErrors { field message }
      }
    }`;
    const data = await gqlFetch(mutation, { cartId, lines });
    const res = data && data.cartLinesAdd;
    if (res && res.userErrors && res.userErrors.length) {
      throw new Error(res.userErrors.map(e => e.message).join('; '));
    }
    const cart = res && res.cart;
    if (cart) persistCartMeta(cart);
    return cart;
  }

  function persistCartMeta(cart) {
    if (!cart || !cart.id) return;
    try { localStorage.setItem(CART_ID_KEY, cart.id); } catch (_) {}
    if (cart.checkoutUrl) liveCheckoutUrl = cart.checkoutUrl;
  }

  function syncLocalBag(product, variantId) {
    let bag = [];
    try { bag = JSON.parse(localStorage.getItem(LOCAL_CART_KEY) || '[]'); } catch (_) {}
    const existing = bag.find(i => String(i.id) === String(product.id));
    if (existing) {
      existing.qty = (existing.qty || 1) + 1;
      if (variantId) existing.variantId = variantId;
    } else {
      bag.push({
        id: product.id,
        variantId: variantId || product.variantId || null,
        sku: getProductSku(product),
        title: product.title,
        price: product.price || 0,
        formattedPrice: product.formattedPrice || formatInr(product.price || 0),
        image: product.mainImage || (product.images && product.images[0]) || '',
        category: product.category || 'Eyewear',
        qty: 1
      });
    }
    try { localStorage.setItem(LOCAL_CART_KEY, JSON.stringify(bag)); } catch (_) {}
    return bag;
  }

  async function addToCart(product) {
    if (!product) return { ok: false };
    const state = getAvailabilityState(product);
    if (state.isInquire) {
      root.open(state.whatsappUrl, '_blank', 'noopener,noreferrer');
      return { ok: false, redirectedToWhatsApp: true };
    }

    // Attempt live Shopify Storefront Cart API if variantId exists or can be resolved live
    let variantId = product.variantId;
    if (!variantId) {
      try {
        const live = await fetchLiveProductStatus(product);
        if (live) {
          mergeLiveIntoProduct(product, live);
          const refreshedState = getAvailabilityState(product);
          if (refreshedState.isInquire) {
            root.open(refreshedState.whatsappUrl, '_blank', 'noopener,noreferrer');
            return { ok: false, redirectedToWhatsApp: true };
          }
          variantId = product.variantId;
        }
      } catch (_) {}
    }

    syncLocalBag(product, variantId);

    if (variantId && String(variantId).startsWith('gid://shopify/ProductVariant/')) {
      const line = [{ merchandiseId: variantId, quantity: 1 }];
      let cartId = '';
      try { cartId = localStorage.getItem(CART_ID_KEY) || ''; } catch (_) {}
      try {
        let cart = cartId ? await cartLinesAdd(cartId, line) : await cartCreate(line);
        if (!cart) cart = await cartCreate(line);
        return { ok: true, cart, checkoutUrl: cart ? cart.checkoutUrl : liveCheckoutUrl };
      } catch (_) {
        // Retry once with fresh cartCreate in case existing cartId expired
        try {
          const freshCart = await cartCreate(line);
          return { ok: true, cart: freshCart, checkoutUrl: freshCart ? freshCart.checkoutUrl : liveCheckoutUrl };
        } catch (err) {
          return { ok: true, localOnly: true, error: err.message };
        }
      }
    }
    return { ok: true, localOnly: true };
  }

  async function handleCardAddToCart(ev, productId) {
    if (ev) {
      ev.preventDefault();
      ev.stopPropagation();
    }
    const prod = findProductByIdAnywhere(productId);
    if (!prod) return;
    const btn = ev && ev.currentTarget ? ev.currentTarget : null;
    const origText = btn ? btn.textContent : 'Add to Cart';
    if (btn) {
      btn.textContent = 'Adding...';
      btn.disabled = true;
    }
    try {
      const result = await addToCart(prod);
      if (result && result.ok) {
        if (typeof root.updateCartBadge === 'function') root.updateCartBadge();
        if (typeof root.updateCartUI === 'function') root.updateCartUI();
        if (typeof root.toggleCart === 'function') root.toggleCart(true);
        if (btn) {
          btn.textContent = 'Added';
          setTimeout(() => { btn.textContent = origText; }, 1200);
        }
      } else if (btn) {
        btn.textContent = origText;
      }
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  async function proceedToCheckout() {
    if (liveCheckoutUrl) {
      root.location.href = liveCheckoutUrl;
      return;
    }
    let bag = [];
    try { bag = JSON.parse(localStorage.getItem(LOCAL_CART_KEY) || '[]'); } catch (_) {}
    if (!bag.length) {
      alert('Your shopping bag is currently empty.');
      return;
    }

    const lines = [];
    for (const item of bag) {
      let vid = item.variantId;
      if (!vid) {
        const prod = findProductByIdAnywhere(item.id);
        if (prod) {
          try {
            const live = await fetchLiveProductStatus(prod);
            if (live && live.variantId) vid = live.variantId;
          } catch (_) {}
        }
      }
      if (vid && String(vid).startsWith('gid://shopify/ProductVariant/')) {
        lines.push({ merchandiseId: vid, quantity: item.qty || 1 });
      }
    }

    if (lines.length > 0) {
      try {
        const cart = await cartCreate(lines);
        if (cart && cart.checkoutUrl) {
          root.location.href = cart.checkoutUrl;
          return;
        }
      } catch (_) {}
    }

    const first = bag[0];
    root.open(buildWhatsAppUrl(first.title, first.color || first.variantColor || ''), '_blank', 'noopener,noreferrer');
  }

  function togglePdpInquiryChannels(forceOpen) {
    const slots = document.getElementById('inquirySlotsContainer');
    const inquireBtn = document.getElementById('inquireNowBtn');
    if (!slots) return;
    const isHidden = slots.classList.contains('hidden');
    const shouldOpen = typeof forceOpen === 'boolean' ? forceOpen : isHidden;
    slots.classList.toggle('hidden', !shouldOpen);
    if (inquireBtn) inquireBtn.setAttribute('aria-expanded', shouldOpen ? 'true' : 'false');
  }

  root.SHOPIFY_CONFIG = SHOPIFY_CONFIG;
  root.ShopifyStorefront = {
    config: SHOPIFY_CONFIG,
    gqlFetch,
    fetchLiveCatalog,
    fetchLiveAiGlasses,
    fetchLiveProductStatus,
    isRayBanMetaProduct,
    getAvailabilityState,
    sortAvailableFirst,
    buildWhatsAppUrl,
    toggleCardInquiryMenu,
    togglePdpInquiryChannels,
    renderCardActionHtml,
    syncVisibleCards,
    enableAutoResync,
    syncProductDetailActions,
    applyDetailButtonsState,
    cartCreate,
    cartLinesAdd,
    addToCart,
    handleCardAddToCart,
    proceedToCheckout,
    matchLiveShopifyProduct,
    mergeLiveIntoProduct
  };
})(typeof window !== 'undefined' ? window : globalThis);
