// Live data for the prototype: reads the public API through the lab proxy (serve.py, /api/*)
// and rebuilds window.DISC in the snapshot's shape. If the API is not reachable in time, the
// 2026-12-17 snapshot in data.js stays. Then app.js starts.
(function () {
  const API = '/api';
  const Q = 'locale=ko&region=KR';
  const DAY = 86400000;
  const get = (path) => fetch(`${API}${path}${path.includes('?') ? '&' : '?'}${Q}`, { cache: 'no-store' })
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`${r.status} ${path}`))));

  // Same reason rules as the snapshot: rerelease, sale opened within 14 days, day-precision date.
  function reasonOf(c) {
    if (c.sale_kind === 'RERELEASE') return 'rerelease';
    if (c.availability === 'preorder' && c.sale_opened_at && Date.now() - Date.parse(c.sale_opened_at) < 14 * DAY) return 'preorder';
    if (c.release_date_precision === 'day') return 'dated';
    return null;
  }

  function product(card, detail, offers) {
    card = (detail && detail.card) || card;
    const images = (detail && detail.images && detail.images.length ? detail.images : [card.image]).filter(Boolean).map((i) => i.url);
    return {
      id: card.product_id, name: card.name, type: card.product_type,
      topics: (card.topics || []).map((t) => ({ kind: t.kind, name: t.name, id: t.topic_id })),
      images: images.length ? images : ['assets/placeholder-product.svg'],
      release: card.release_date, prec: card.release_date_precision,
      saleKind: card.sale_kind, avail: card.availability, opened: card.sale_opened_at, closes: card.sale_closes_at || null,
      desc: (detail && detail.description) || '', likes: card.like_count || 0, reason: reasonOf(card),
      offers: ((offers && offers.items) || []).map((o) => ({ store: o.store_name, amount: o.price && o.price.amount_minor, cur: o.price && o.price.currency, avail: o.availability, url: o.url })),
      related: [],
      specs: ((detail && detail.specs) || []).filter((s) => s.section === 'main').map((s) => ({ k: s.key, l: s.label, v: s.value })),
      live: true, full: !!detail,
    };
  }

  async function detailOf(id, card) {
    const [detail, offers] = await Promise.all([get(`/v3/products/${id}`), get(`/v3/products/${id}/offers`).catch(() => null)]);
    return product(card, detail, offers);
  }
  // Fill a product's detail when its page is opened (app.js re-renders on the next hashchange).
  window.addEventListener('hashchange', () => {
    const m = location.hash.match(/^#\/p\/([0-9a-f-]{36})/); const D = window.DISC;
    const p = m && D.products[m[1]];
    if (!p || !p.live || p.full) return;
    p.full = true;
    detailOf(p.id, null).then((full) => { if (full) { Object.assign(p, full, { full: true }); if (location.hash.includes(p.id)) window.dispatchEvent(new HashChangeEvent('hashchange')); } }).catch(() => {});
  });

  async function pool(items, limit, fn) {
    const out = new Array(items.length); let next = 0;
    await Promise.all(Array.from({ length: limit }, async () => {
      while (next < items.length) { const i = next++; out[i] = await fn(items[i]).catch(() => null); }
    }));
    return out;
  }

  async function load() {
    const explore = await get('/v3/explore');
    const shelves = (explore.items || []).filter((s) => (s.items || []).some((i) => i.type === 'product'));
    const cards = new Map();
    const ids = (key) => {
      const s = shelves.find((x) => x.key === key);
      return s ? s.items.filter((i) => i.type === 'product').map((i) => { cards.set(i.card.product_id, i.card); return i.card.product_id; }) : [];
    };
    const uniq = (a) => [...new Set(a)];
    // Recommendation order for "최근 소식으로 발견": fresh preorders, reissues, capsules, then what is trending.
    const discover = uniq([...ids('preorder_open'), ...ids('reissue_news'), ...ids('capsule_new'), ...ids('trending')]).slice(0, 30);
    const nextMonth = uniq(ids('release_next_month'));
    const popular = uniq(ids('trending')).slice(0, 6);
    const recShelves = ['trending', 'reissue_news', 'in_stock_now'].map((key) => {
      const s = shelves.find((x) => x.key === key);
      return s && { key, title: s.title, ids: uniq(ids(key)) };
    }).filter(Boolean);
    const all = uniq([...discover, ...nextMonth, ...recShelves.flatMap((s) => s.ids)]);
    const D = window.DISC;
    // Every card works from the explore response alone; only the first screen (the showcase picks
    // from the top of the feed) waits for full detail and offers. Others load when opened.
    all.forEach((id) => { D.products[id] = product(cards.get(id), null, null); });
    const first = discover.slice(0, 12);
    const built = await pool(first, 12, (id) => detailOf(id, cards.get(id)));
    built.forEach((p, i) => { if (p) D.products[first[i]] = p; });
    D.discover = discover; D.nextMonth = nextMonth; D.popular = popular; D.shelves = recShelves;
    D.live = new Date().toISOString();
  }

  const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 10000));
  Promise.race([load(), timeout])
    .catch((error) => { console.warn('Live API unavailable; using the 2026-12-17 snapshot.', error.message); })
    .finally(() => { const s = document.createElement('script'); s.src = 'app.js?v=36'; document.body.appendChild(s); });
})();
