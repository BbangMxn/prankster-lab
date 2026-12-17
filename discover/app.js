// Prankster discover prototype: the owner's plan (발견 / 발매 예정 / 인기, detail, 보관함) on a real API snapshot,
// drawn with the live web's components (docs/DESIGN-CONCEPT.md): logo badge, quiet header, text tabs, glass bottom bar
// or 80px rail, square-red section titles, photo tiles with nothing on the photo, red stickers only for live states.
// Round 2 (docs/v4/research/2026-12-17/web-discover-content.md): IP rail and IP hub, IP bundle cards mixed into the feed
// with per-IP caps, a "why this card" sheet that separates DB facts from the selection rule and takes feedback,
// main specs with a size chart, KRW-estimated store comparison with purchasable first and an affiliate notice.
// Engagement devices follow web-addiction.md: real news only, finite lists with an end, no streaks, timers or rankings.
(() => {
  const D = window.DISC;
  const P = D.products;
  const IPS = window.IPS || [];
  const NOW = new Date('2026-12-17T12:00:00+09:00');
  const $ = (s, el = document) => el.querySelector(s);
  const app = $('#app');

  // ---------- state (this device) ----------
  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem('pk.' + k)) ?? d; } catch { return d; } },
    set(k, v) { localStorage.setItem('pk.' + k, JSON.stringify(v)); },
  };
  const KEYS = ['saved', 'follows', 'member', 'lastVisit', 'hidden', 'mutedIp', 'mutedStore', 'reports', 'myPosts', 'myComments', 'cfav', 'plikes', 'hiddenPosts'];
  const S = {
    saved: store.get('saved', {}), follows: store.get('follows', {}), member: store.get('member', false), lastVisit: store.get('lastVisit', null),
    hidden: store.get('hidden', {}), mutedIp: store.get('mutedIp', {}), mutedStore: store.get('mutedStore', {}), reports: store.get('reports', {}),
    myPosts: store.get('myPosts', []), myComments: store.get('myComments', {}), cfav: store.get('cfav', {}), plikes: store.get('plikes', {}), cview: store.get('cview', 'card'), theme: store.get('theme', 'system'), blurMature: store.get('blurMature', true), hiddenPosts: store.get('hiddenPosts', {}),
    hops: [], ipChar: {}, lib: { ip: '', st: '', ty: '', re: false, sort: 'opened', n: 24, from: null }, sched: { mine: false, open: {} }, csort: 'old', draft: null,
  };
  if (!S.lastVisit) { S.lastVisit = NOW.toISOString(); store.set('lastVisit', S.lastVisit); }

  // ---------- helpers ----------
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const size = (u, s) => (u || '').replace(/\/pictures\/[smlx]\//, `/pictures/${s}/`);
  const jaTag = (s) => (/[぀-ヿ]/.test(s || '') ? ` lang="ja"` : '');
  const d8 = (iso) => new Date(iso);
  const md = (iso) => { const d = d8(iso); return `${d.getMonth() + 1}월 ${d.getDate()}일`; };
  const ym = (s) => { const [y, m] = s.split('-'); return `${+y === NOW.getFullYear() ? '' : y + '년 '}${+m}월`; };
  const daysTo = (s) => Math.ceil((new Date(s + 'T00:00:00+09:00') - NOW) / 864e5);
  const daysSince = (iso) => (iso ? Math.floor((NOW - d8(iso)) / 864e5) : 999);
  const releaseText = (p) => {
    if (!p.release) return '발매일 미정';
    const past = p.prec === 'day' ? daysTo(p.release) < 0 : p.release.slice(0, 7) < '2026-12';
    if (p.prec === 'day') return `${ym(p.release.slice(0, 7))} ${+p.release.slice(8)}일 ${past ? '발매됨' : '발매'}`;
    return past ? `${ym(p.release)} 발매됨` : `${ym(p.release)} 예정 · 날짜 미정`;
  };
  const preorderOpen = (p) => (p.closes ? d8(p.closes) > NOW : String(p.avail || '').toLowerCase() === 'preorder');
  const closesText = (p) => (p.closes && d8(p.closes) > NOW ? `<span>${md(p.closes)} 마감</span>` : '');
  const source = (p) => (p.offers && p.offers[0] ? p.offers[0].store : '');
  const ipOf = (p) => (p.topics || []).find((t) => t.kind === 'IP')?.name || '';
  const workOf = (p) => (p.topics || []).find((t) => t.kind === 'IP' || t.kind === 'WORK')?.name || '';
  const isNew = (p) => p.opened && d8(p.opened) > d8(S.lastVisit);
  // KRW estimate for comparison only (assumed rates, shown on screen). Shipping and duties are not included.
  const RATE = { JPY: 9.3, USD: 1450, KRW: 1 };
  const minor = (o) => o.amount / 10 ** ({ JPY: 0, KRW: 0 }[o.cur] ?? 2);
  const krw = (o) => Math.round((minor(o) * (RATE[o.cur] || 0)) / 1000) * 1000; // an estimate, so rounded (Wadhwa & Zhang 2015)
  const won = (n) => `약 ${n.toLocaleString('ko-KR')}원`;
  const money = (o) => new Intl.NumberFormat('ko-KR', { style: 'currency', currency: o.cur }).format(minor(o));
  const buyable = (o) => ['PREORDER', 'AVAILABLE', 'IN_STOCK', 'BACKORDER'].includes(o.avail);
  // Meta line (meta-line.module.css): red sticker only for live states (예약중, D-n), 재판 as the outlined square, the rest quiet text.
  const sticker = (t) => `<span class="sticker">${t}</span>`;
  const edition = '<span class="edition">재판</span>';
  const dday = (p) => (p.prec === 'day' && daysTo(p.release) >= 0 && daysTo(p.release) <= 30 ? sticker(`D-${daysTo(p.release)}`) : '');
  const reasonBits = (p) => {
    const bits = [];
    if (isNew(p)) bits.push('<span class="new-mark">새 소식</span>');
    if (p.reason === 'preorder') { if (preorderOpen(p)) { bits.push(sticker('예약중')); bits.push(`<span>${p.opened ? md(p.opened) + ' 접수 시작' : '예약 접수 중'}</span>`); } else bits.push(`<span>${p.opened ? md(p.opened) + ' ' : ''}예약 시작</span>`); }
    else if (p.reason === 'rerelease') { bits.push(edition); bits.push(`<span>${releaseText(p)}</span>`); }
    else if (p.reason === 'dated') { bits.push(dday(p) || '<b>발매일 확정</b>'); bits.push(`<span>${releaseText(p)}</span>`); }
    else bits.push(`<span>${releaseText(p)}</span>`);
    return bits.join('');
  };
  // The reason line is a button: it opens "why this card" (facts vs. selection, source, feedback).
  const reasonLine = (p) => `<button class="line why-btn" data-why="${p.id}" aria-label="이 카드가 보이는 이유">${reasonBits(p)}<svg class="i why-i" aria-hidden="true"><use href="assets/icons.svg#info"/></svg></button>`;
  const releaseLine = (p) => `<div class="line">${dday(p)}${preorderOpen(p) ? sticker('예약중') : ''}${p.saleKind === 'RERELEASE' ? edition : ''}<span>${releaseText(p)}</span></div>`;
  const icon = (name, w = 22) => `<svg class="i" width="${w}" height="${w}" aria-hidden="true"><use href="assets/icons.svg#${name}"/></svg>`;

  // ---------- catalogue: snapshot products, IP hub cards, related-only stubs ----------
  const ipById = new Map(IPS.map((x) => [x.id, x]));
  for (const ip of IPS) if (window.REVIEW?.ipIcon?.[ip.id]) ip.img = window.REVIEW.ipIcon[ip.id]; // moderator-picked icon
  const ipByName = new Map(IPS.map((x) => [x.name, x]));
  const extra = new Map();
  for (const ip of IPS) for (const c of ip.products) if (!P[c.id] && !extra.has(c.id)) extra.set(c.id, { ...c, images: [c.img], offers: [], related: [], desc: '', specs: [], thin: true });
  for (const p of Object.values(P)) for (const r of p.related) if (!P[r.id] && !extra.has(r.id)) extra.set(r.id, { id: r.id, name: r.name, images: [r.img], topics: r.topics.map((n) => ({ kind: 'TOPIC', name: n })), release: r.release, prec: r.release && r.release.length > 7 ? 'day' : 'month', offers: [], related: [], desc: '', specs: [], thin: true });
  const get = (id) => P[id] || extra.get(id);
  const savedCount = () => Object.keys(S.saved).length;
  const visible = (p) => p && !S.hidden[p.id] && !S.mutedIp[ipOf(p)] && !(source(p) && S.mutedStore[source(p)]);

  // ---------- pieces ----------
  const heartUse = (on) => `<use href="assets/icons.svg#${on ? 'heart-fill' : 'heart'}"/>`;
  const saveBtn = (id) => `<button class="save-btn" data-save="${id}" aria-pressed="${!!S.saved[id]}" aria-label="저장"><svg class="i" aria-hidden="true">${heartUse(S.saved[id])}</svg></button>`;
  const photo = (p, sz, opt = '') => p.images && p.images[0]
    ? `<span class="photo"><img src="${size(p.images[0], sz)}" alt="" loading="lazy" referrerpolicy="no-referrer" width="500" height="500" data-vt="${p.id}" ${opt}></span>`
    : '<span class="photo"><img src="assets/placeholder-product.svg" alt="사진 준비 중" width="500" height="500"></span>';
  const card = (p, lines) => `
    <article class="card">
      <a href="#/p/${p.id}" data-go="${p.id}">${photo(p, 'l')}</a>
      <div class="name-row"><a href="#/p/${p.id}" data-go="${p.id}"><h3 class="name"${jaTag(p.name)}>${esc(p.name)}</h3></a>${saveBtn(p.id)}</div>
      ${lines}
    </article>`;
  const subLine = (p) => { const w = workOf(p); return `<div class="sub"${jaTag(w)}>${w ? esc(w) : '오리지널'}${source(p) ? ` · ${esc(source(p))}` : ''}</div>`; };
  const discoverCard = (p) => card(p, reasonLine(p) + subLine(p));
  const releaseCard = (p) => card(p, `${releaseLine(p)}<div class="sub"${jaTag(workOf(p))}>${esc(workOf(p))}</div>`);
  const sectionHead = (title, link, href) => `<div class="section-head"><h2>${title}</h2>${link ? `<a class="see-all" href="${href}">${link}</a>` : ''}</div>`;
  const end = (title, line) => `<div class="end"><div class="mascot" aria-hidden="true"><span></span></div><b>${title}</b>${line ? `<span>${line}</span>` : ''}</div>`;
  // IP bundle: one card for "this IP has N new things", a 2×2 mosaic, spanning two columns.
  const bundleCard = (b) => `
    <article class="bundle">
      <a class="mosaic" href="#/ip/${b.ip.id}">${b.items.slice(0, 4).map((p) => `<span class="photo"><img src="${size(p.images[0], 'l')}" alt="" loading="lazy" referrerpolicy="no-referrer" width="500" height="500"></span>`).join('')}</a>
      <a class="bundle-cap" href="#/ip/${b.ip.id}"><span class="ip-avatar"><img src="${size(b.ip.img, 'm')}" alt="" loading="lazy" referrerpolicy="no-referrer" width="40" height="40"></span>
        <span><span class="t">${esc(b.ip.name)}</span><span class="line"><b>${b.label}</b><span>모아 보기</span></span></span>${icon('chevron-right', 18)}</a>
    </article>`;

  const nav = (on) => `
    <nav class="navigation" aria-label="주 메뉴">
      <a class="nav-link" href="#/" ${on === 'x' ? 'aria-current="page"' : ''}><span>${icon('compass')}</span><span class="nav-label">탐색</span></a>
      <a class="nav-link" href="#/c" ${on === 'c' ? 'aria-current="page"' : ''}><span>${icon('chat')}</span><span class="nav-label">커뮤니티</span></a>
      <a class="nav-link" href="#/saved" id="nav-saved" ${on === 's' ? 'aria-current="page"' : ''}><span>${icon('heart')}${savedCount() ? `<b class="nav-count num">${savedCount()}</b>` : ''}</span><span class="nav-label">보관함</span></a>
      <a class="nav-link" href="#/me" ${on === 'm' ? 'aria-current="page"' : ''}><span>${icon('user')}</span><span class="nav-label">마이</span></a>
    </nav>`;
  const header = (tab) => `
    <header class="header" id="hdr">
      <a class="brand" href="#/" aria-label="Prankster 홈"><span class="wordmark-badge"><i class="depth"></i><i class="face"></i></span></a>
      <div class="search"><div class="search-field">${icon('search', 18)}<span>작품, 캐릭터, 피규어 검색</span></div></div>
      <a class="account" href="#/me" aria-label="${S.member ? '프로필' : '로그인'}">${icon('user')}</a>
    </header>
    ${nav(tab === 'saved' ? 's' : tab === 'me' ? 'm' : tab === 'c' ? 'c' : 'x')}
    ${['d', 's', 'p', 'l'].includes(tab) ? `<nav class="tabs" aria-label="탐색"><ul>
      <li><a class="tab" href="#/" ${tab === 'd' ? 'aria-current="page"' : ''}>발견</a></li>
      <li><a class="tab" href="#/schedule" ${tab === 's' ? 'aria-current="page"' : ''}>발매 예정</a></li>
      <li><a class="tab" href="#/popular" ${tab === 'p' ? 'aria-current="page"' : ''}>인기</a></li>
      <li><a class="tab" href="#/library" ${tab === 'l' ? 'aria-current="page"' : ''}>라이브러리</a></li></ul></nav>` : ''}`;
  const page = (tab, body) => header(tab) + `<main class="content"><div>${body}</div></main>`;

  // ---------- selection rules (before any AI): caps, freshness, no duplicates across sections ----------
  const IP_CAP = 2, ORIGINAL_CAP = 4;
  function capped(list) {
    const per = {}, out = [];
    for (const p of list) {
      const k = ipOf(p) || '#original';
      const cap = k === '#original' ? ORIGINAL_CAP : IP_CAP;
      if ((per[k] = (per[k] || 0) + 1) <= cap) out.push(p);
    }
    return out;
  }
  function bundles(exclude) {
    const out = [];
    for (const ip of IPS) {
      if (S.mutedIp[ip.name]) continue;
      const pool = ip.products.map((c) => get(c.id)).filter((p) => p && p.images[0] && !exclude.has(p.id) && visible(p));
      const fresh = pool.filter((p) => daysSince(p.opened) <= 45);
      const nextMonth = pool.filter((p) => (p.release || '').startsWith('2027-01'));
      const pick = fresh.length >= 3 ? { items: fresh, label: `새 예약 ${fresh.length}종` } : nextMonth.length >= 3 ? { items: nextMonth, label: `1월 발매 ${nextMonth.length}종` } : null;
      if (pick) out.push({ ip, ...pick });
    }
    return out.sort((a, b) => b.items.length - a.items.length).slice(0, 4);
  }

  // ---------- screens ----------
  function discover(all) {
    const list = D.discover.map(get).filter(visible);
    const showcase = (p) => (/1\/[3-8]/.test(p.name) ? 3 : 0) + Math.min(p.images.length, 8) / 4 + (p.reason === 'rerelease' ? 1 : 0) + (p.type === 'FIGURE' ? 1 : 0);
    const expo = capped([...list].sort((a, b) => showcase(b) - showcase(a))).slice(0, 3);
    const shownIds = new Set(expo.map((p) => p.id));
    const rest = capped(list.filter((p) => !shownIds.has(p.id)));
    rest.forEach((p) => shownIds.add(p.id));
    const feedItems = all ? rest : rest.slice(0, 8);
    const bs = bundles(shownIds);
    const feed = []; let bi = 0;
    feedItems.forEach((p, i) => { feed.push(discoverCard(p)); if (i % 4 === 3 && bs[bi]) feed.push(bundleCard(bs[bi++])); });
    while (all && bs[bi]) feed.push(bundleCard(bs[bi++]));
    const fresh = list.filter(isNew);
    const followed = S.member ? list.filter((p) => p.topics.some((t) => S.follows[t.name])).slice(0, 2) : [];
    const nextMonth = D.nextMonth.map(get).filter((p) => visible(p) && !shownIds.has(p.id)).sort((a, b) => ((a.prec === 'day' ? a.release : 'z') < (b.prec === 'day' ? b.release : 'z') ? -1 : 1)).slice(0, 10);
    const upcoming = Object.values(P).filter((p) => p.prec === 'day' && daysTo(p.release) >= 0).sort((a, b) => (a.release < b.release ? -1 : 1))[0];
    const rail = [...IPS].sort((a, b) => (S.follows[b.name] ? 1 : 0) - (S.follows[a.name] ? 1 : 0) || b.upcoming - a.upcoming);
    return page('d', `
      ${followed.length ? `<section class="mine"><div class="mine-h">팔로우한 작품의 새 소식</div>${followed.map((p) => `<a href="#/p/${p.id}" data-go="${p.id}">${photo(p, 'm')}<div><div class="t"${jaTag(p.name)}>${esc(p.name)}</div><div class="line">${reasonBits(p)}</div></div></a>`).join('')}</section>` : ''}
      ${fresh.length ? `<p class="since">지난 방문 이후 새 소식 <b class="num">${fresh.length}건</b></p>` : ''}
      <section class="expo" aria-label="대표 전시"><div class="expo-wrap">
        <div><div class="expo-track" id="expo">${expo.map((p, i) => `
          <a class="expo-item" href="#/p/${p.id}" data-go="${p.id}">
            <span class="photo"><img src="${size(p.images[0], i ? 'l' : 'x')}" alt="" referrerpolicy="no-referrer" width="1000" height="1000" ${i ? 'loading="lazy"' : 'fetchpriority="high"'} data-vt="${p.id}"></span>
            <div class="expo-cap"><div class="line">${reasonBits(p)}</div><p class="t"${jaTag(p.name)}>${esc(p.name)}</p>${subLine(p)}</div>
          </a>`).join('')}</div>
          <div class="expo-pager" aria-hidden="true">${expo.map((_, i) => `<i class="${i ? '' : 'on'}"></i>`).join('')}</div></div>
        <div class="expo-news"><h2 class="stitle">지금 볼 만한 이유</h2>${expo.map((p, i) => `<button data-expo="${i}" class="${i ? '' : 'on'}">${photo(p, 'm')}<span><span class="t"${jaTag(p.name)}>${esc(p.name)}</span><span class="line">${reasonBits(p)}</span></span></button>`).join('')}</div>
      </div></section>
      <section class="section ip-section" aria-label="작품으로 보기">${sectionHead('작품으로 보기', '', '')}
        <div class="ip-rail">${rail.map((ip) => `<a class="ip-tile${S.follows[ip.name] ? ' following' : ''}" href="#/ip/${ip.id}"><span class="ip-avatar"><img src="${size(ip.img, 'm')}" alt="" loading="lazy" referrerpolicy="no-referrer" width="72" height="72"></span><span class="n">${esc(ip.name)}</span><span class="c num">발매 예정 ${ip.upcoming}</span></a>`).join('')}</div></section>
      <section class="section">${sectionHead('최근 소식으로 발견', all ? '' : '전체 보기', '#/all')}
        <div class="grid">${feed.join('')}</div></section>
      ${all ? '' : recShelves(shownIds)}
      ${all ? '' : `<section class="section">${sectionHead('다음 달 발매', '일정 보기', '#/schedule')}
        <div class="shelf">${nextMonth.map(releaseCard).join('')}</div></section>
      <section class="section">${sectionHead('수집가 장식장', '커뮤니티 가기', '#/c')}
        ${masonry(allPosts().filter((p) => !S.hiddenPosts[p.id]).slice(0, 4))}</section>`}
      ${end('새 소식을 다 봤어요', upcoming ? `다음 발매 ${md(upcoming.release + 'T00:00:00+09:00')} · D-${daysTo(upcoming.release)}` : '')}
      <p class="note">${D.live ? `실시간 공개 API(${md(D.live)} 불러옴). 추천 선반은 탐색 API 순서 그대로예요.` : '시제품: 2026-12-17 공개 API 스냅숏.'} 지금은 규칙으로 골랐어요(14일 안 예약 시작·재판·날짜 확정, 같은 작품 2장까지, 오리지널 4장까지, 섹션 간 중복 없음). AI가 고르면 이유 줄의 ⓘ에 "AI 선정"과 근거가 함께 나와요.</p>`);
  }

  // Recommendation shelves from the live explore API (trending, reissues, in stock), deduped against what the page already shows.
  function recShelves(shownIds) {
    return (D.shelves || []).map((sh) => {
      const items = sh.ids.map(get).filter((p) => p && visible(p) && !shownIds.has(p.id)).slice(0, 10);
      items.forEach((p) => shownIds.add(p.id));
      return items.length >= 3 ? `<section class="section">${sectionHead(sh.title, '', '')}<div class="shelf">${items.map(releaseCard).join('')}</div></section>` : '';
    }).join('');
  }

  function ipHub(id) {
    const ip = ipById.get(id);
    if (!ip) return page('x', '<div class="empty"><b>작품을 찾을 수 없어요</b></div>');
    const all = ip.products.map((c) => get(c.id)).filter(visible);
    const chars = {};
    for (const p of all) for (const t of p.topics) if (t.kind === 'SUBJECT') chars[t.name] = (chars[t.name] || 0) + 1;
    const charList = Object.entries(chars).filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, 10);
    const sel = S.ipChar[id];
    const ps = sel ? all.filter((p) => p.topics.some((t) => t.name === sel)) : all;
    const news = ps.filter((p) => daysSince(p.opened) <= 45 || (p.saleKind === 'RERELEASE' && (p.release || '') >= '2026-12')).slice(0, 8);
    // Hero rule (web-discover-content.md C1, web-sensitive-images.md).
    const SUGGEST = /水着|ビキニ|バニー|下着|ランジェリー|수영복|비키니|바니|속옷|란제리|swimsuit|bikini|bunny|lingerie/i;
    // A cover must pass the name check and the cover review (review.js; AI/moderator in production). Prefer one with
    // three or more photos; otherwise any that passes. A failing item is never the hero, though it stays in the row.
    const coverOk = (p) => !SUGGEST.test(p.name) && RV.cover[p.id] !== 'no';
    let heroAt = news.findIndex((p) => coverOk(p) && (p.images || []).length >= 3);
    if (heroAt < 0) heroAt = news.findIndex(coverOk);
    if (heroAt > 0) news.unshift(...news.splice(heroAt, 1));
    const newsIds = new Set(news.map((p) => p.id));
    const coming = ps.filter((p) => !newsIds.has(p.id) && (p.release || '') >= '2026-12').sort((a, b) => (a.release < b.release ? -1 : 1)).slice(0, 8);
    const shown = new Set([...newsIds, ...coming.map((p) => p.id)]);
    const rest = ps.filter((p) => !shown.has(p.id));
    const months = {};
    for (const p of coming) (months[p.release.slice(0, 7)] ||= []).push(p);
    const row = (p) => `<div class="row"><a href="#/p/${p.id}" data-go="${p.id}">${photo(p, 'm')}</a><a href="#/p/${p.id}" data-go="${p.id}"><div class="t"${jaTag(p.name)}>${esc(p.name)}</div>${releaseLine(p)}</a>${saveBtn(p.id)}</div>`;
    const following = !!S.follows[ip.name];
    return page('x', `
      <section class="ip-bar">
        <button class="icon-btn" data-back aria-label="뒤로">${icon('arrow-left', 20)}</button>
        <span class="ip-avatar"><img src="${size(ip.img, 'm')}" alt="" referrerpolicy="no-referrer" width="40" height="40"></span>
        <div class="ip-bar-t"><h1>${esc(ip.name)}</h1><p class="num">상품 ${ip.count.toLocaleString('ko-KR')} · 발매 예정 ${ip.upcoming}</p></div>
        <button class="btn ${following ? 'btn-ink' : 'btn-primary'} sm" data-follow="${esc(ip.name)}" aria-pressed="${following}">${following ? `${icon('check', 16)}팔로잉` : `${icon('bell', 16)}팔로우`}</button>
      </section>
      ${news.length ? `<section class="ip-hero ip-news" aria-label="새 소식">
        <a class="ip-hero-main" href="#/p/${news[0].id}" data-go="${news[0].id}">
          <span class="photo"><img src="${size(news[0].images[0], 'x')}" alt="" referrerpolicy="no-referrer" fetchpriority="high" width="1000" height="1000" data-vt="${news[0].id}"></span>
          <span class="ip-hero-cap"><span class="line">${reasonBits({ ...news[0], reason: news[0].reason || (news[0].saleKind === 'RERELEASE' ? 'rerelease' : 'preorder') })}</span><span class="t"${jaTag(news[0].name)}>${esc(news[0].name)}</span></span>
        </a>
        ${news.length > 1 ? `<div class="ip-hero-rest">${news.slice(1, 5).map((p) => `<a href="#/p/${p.id}" data-go="${p.id}">${photo(p, 'l')}<span class="line">${reasonBits({ ...p, reason: p.reason || (p.saleKind === 'RERELEASE' ? 'rerelease' : 'preorder') })}</span><span class="t"${jaTag(p.name)}>${esc(p.name)}</span></a>`).join('')}</div>` : ''}
      </section>` : ''}
      ${charList.length ? `<div class="chips char-chips" role="group" aria-label="캐릭터로 보기"><button class="chip" data-char="" aria-pressed="${!sel}">전체</button>${charList.map(([n, c]) => `<button class="chip" data-char="${esc(n)}" aria-pressed="${sel === n}"><span${jaTag(n)}>${esc(n)}</span><span class="f num">${c}</span></button>`).join('')}</div>` : ''}
      ${news.length > 5 ? `<section class="section ip-news">${sectionHead('새 소식 더 보기')}<div class="shelf">${news.slice(5).map((p) => card(p, reasonLine({ ...p, reason: p.reason || (p.saleKind === 'RERELEASE' ? 'rerelease' : 'preorder') }))).join('')}</div></section>` : ''}
      ${coming.length ? `<section class="section">${sectionHead('다가오는 발매', '전체 일정', '#/schedule')}${Object.entries(months).map(([m, xs]) => `<div class="day-h"><span class="d">${ym(m)}</span><span class="num">${xs.length}개</span></div>${xs.map(row).join('')}`).join('')}</section>` : ''}
      ${rest.length ? `<section class="section">${sectionHead(sel ? `${esc(sel)} 상품 더 보기` : '상품 더 보기', '라이브러리에서 전부', `#/library?ip=${id}`)}<div class="grid">${rest.map(releaseCard).join('')}</div></section>` : ''}
      <section class="section">${sectionHead(`${esc(ip.name)} 장식장`, '채널 가기', `#/c/ch/${id}`)}${(() => { const ps = allPosts().filter((p) => p.ip === id && !S.hiddenPosts[p.id]); return ps.length ? masonry(ps.slice(0, 6)) : `<div class="photos-empty">${icon('cabinet', 28)}<span>이 작품 장식장 글이 아직 없어요.</span><a class="btn btn-secondary" href="#/c/new">첫 장식장 올리기</a></div>`; })()}</section>
      ${end(`${esc(ip.name)}를 다 봤어요`, `시제품은 상품 ${ip.products.length}개까지만 받았어요 · 실제 ${ip.count.toLocaleString('ko-KR')}개`)}`);
  }

  // ---------- 발매 예정 (round 9, web-release-schedule.md) ----------
  // Agenda list, not a month grid: 758 of 836 sample dates are month-only, so a grid would put most items nowhere.
  // Month index on top, "내 보관함" filter, day-known items by day, month-only items as "○월 중" with a cap per month.
  const SCHED_CAP = 6;
  const schedKey = (p) => p.release.slice(0, 7) + (p.prec === 'day' ? p.release.slice(8) : '99');
  function schedule() {
    const T = S.sched;
    const pool = libAll().filter((p) => p.release && (p.prec === 'day' ? daysTo(p.release) >= 0 : p.release.slice(0, 7) >= '2026-12'));
    const mine = pool.filter((p) => S.saved[p.id]);
    const all = (T.mine ? mine : pool).sort((a, b) => (schedKey(a) < schedKey(b) ? -1 : 1));
    const months = {};
    for (const p of all) (months[p.release.slice(0, 7)] ||= []).push(p);
    const closing = (T.mine ? mine : pool).filter((p) => p.closes && d8(p.closes) > NOW && (d8(p.closes) - NOW) / 864e5 <= 7).sort((a, b) => (a.closes < b.closes ? -1 : 1));
    const status = (p) => (preorderOpen(p) ? `<span class="st">예약 중${p.closes && d8(p.closes) > NOW ? ` · ${md(p.closes)} 마감` : ''}</span>` : p.avail === 'sold_out' ? '<span>예약 마감</span>' : '');
    const row = (p) => `<div class="row"><a href="#/p/${p.id}" data-go="${p.id}">${photo(p, 'm')}</a>
      <a href="#/p/${p.id}" data-go="${p.id}"><div class="t"${jaTag(p.name)}>${esc(p.name)}</div><div class="line">${status(p)}${p.saleKind === 'RERELEASE' ? edition : ''}<span${jaTag(workOf(p))}>${esc(workOf(p) || '오리지널')}</span></div></a>${saveBtn(p.id)}</div>`;
    const mkeys = Object.keys(months);
    const head = `<div class="sched-head">
      <div class="seg" role="group" aria-label="보기"><button data-smine="0" aria-pressed="${!T.mine}">전체 <span class="num">${pool.length}</span></button><button data-smine="1" aria-pressed="${!!T.mine}">내 보관함 <span class="num">${mine.length}</span></button></div>
      ${mine.length ? `<button class="btn btn-secondary sm" data-cal>${icon('calendar', 16)}캘린더에 추가</button>` : ''}</div>
      ${mkeys.length ? `<nav class="chips month-index" aria-label="월로 이동">${mkeys.map((m) => `<a class="chip" href="#m-${m}" data-jump="m-${m}"><span>${ym(m)}</span><span class="f num">${months[m].length}</span></a>`).join('')}</nav>` : ''}`;
    const closingBlock = T.mine && closing.length ? `<section class="closing"><h2 class="stitle sm">7일 안에 예약 마감 <span class="num">${closing.length}</span></h2>${closing.slice(0, 3).map(row).join('')}${closing.length > 3 ? `<p class="more-note">나머지 ${closing.length - 3}개는 아래 월별 목록에 있어요</p>` : ''}</section>` : '';
    const body = mkeys.map((m) => {
      const ps = months[m]; const days = {}; const tbd = [];
      for (const p of ps) (p.prec === 'day' ? (days[p.release] ||= []) : tbd).push(p);
      const open = T.open[m];
      return `<section class="month" id="m-${m}"><h2 class="stitle">${ym(m)} <span class="num cnt">${ps.length}개</span></h2>
        ${Object.entries(days).map(([d, xs]) => `<div class="day-h"><span class="d num">${+d.slice(8)}일</span>${daysTo(d) <= 7 ? sticker(`D-${daysTo(d)}`) : `<span class="num">D-${daysTo(d)}</span>`}</div>${xs.map(row).join('')}`).join('')}
        ${tbd.length ? `<div class="day-h"><span class="d">${+m.slice(5)}월 중</span><span>날짜 미정 ${tbd.length}개 · 판매처가 날짜를 알리면 자리를 옮겨요</span></div>${(open ? tbd : tbd.slice(0, SCHED_CAP)).map(row).join('')}
          ${!open && tbd.length > SCHED_CAP ? `<div class="more-row"><button class="btn btn-secondary" data-sopen="${m}">${+m.slice(5)}월 중 ${tbd.length - SCHED_CAP}개 더 보기</button></div>` : ''}` : ''}</section>`;
    }).join('');
    return page('s', `<h1 class="page-title sched-title">발매 예정</h1><p class="page-sub sched-sub">날짜는 판매처가 알린 일본 출고 기준이에요 · <span class="num">${md(D.snapshot)}</span> 확인. 날짜가 정해지지 않은 상품은 달까지만 적어요.</p>${head}${closingBlock}${all.length ? body + end('예정된 발매를 다 봤어요', T.mine ? '보관함에 담은 예약 상품만 보고 있어요' : '날짜가 정해지면 이 목록에서 자리를 옮겨요')
      : `<div class="empty"><div class="mascot" aria-hidden="true"><span></span></div><b>${T.mine ? '보관함에 발매 예정 상품이 없어요' : '예정된 발매가 없어요'}</b>${T.mine ? '<span>상품의 하트를 누르면 여기와 캘린더에 모여요</span>' : ''}</div>`}`);
  }

  function popular() {
    const list = D.popular.map(get).concat(D.discover.map(get)).filter((p, i, a) => visible(p) && a.findIndex((q) => q.id === p.id) === i).slice(0, 12);
    return page('p', `<section class="section" style="margin-top:24px">${sectionHead('요즘 많이 저장하는 피규어')}
      <div class="grid">${list.map(releaseCard).join('')}</div></section>${end('인기 상품을 다 봤어요')}`);
  }


  // ---------- library: every product, browsed by IP / status / kind (owner 2026-12-17 "모든 상품 모아보기 … 라이브러리로") ----------
  // Danawa-style visible filters over a Pinterest-style photo grid; 24 at a time with "더 보기" so the end stays reachable (NN/g 2022).
  const LIB_ST = [['', '모든 상태'], ['preorder', '예약 중'], ['in_stock', '판매 중'], ['sold_out', '품절']];
  const LIB_TY = [['', '모든 종류'], ['FIGURE', '피규어'], ['ACTION_FIGURE', '액션 피규어'], ['ROBOT_TOY', '로봇 완구'], ['PLASTIC_MODEL', '프라모델'], ['etc', '기타']];
  const LIB_MAIN = new Set(['FIGURE', 'ACTION_FIGURE', 'ROBOT_TOY', 'PLASTIC_MODEL']);
  const LIB_SORT = [['opened', '새로 올라온 순'], ['soon', '발매일 가까운 순'], ['late', '발매일 늦은 순'], ['name', '이름순']];
  const libAll = () => { const m = new Map(); for (const p of Object.values(P)) m.set(p.id, p); for (const [id, p] of extra) if (!m.has(id)) m.set(id, p); return [...m.values()].filter(visible); };
  function library(q) {
    const L = S.lib;
    const qip = new URLSearchParams(q || '').get('ip'); if (qip !== null && qip !== L.from) { L.ip = qip; L.from = qip; L.n = 24; }
    const all = libAll();
    const pass = (p, skip) => (skip === 'ip' || !L.ip || ipOf(p) === ipById.get(L.ip)?.name)
      && (skip === 'st' || !L.st || p.avail === L.st)
      && (skip === 'ty' || !L.ty || (L.ty === 'etc' ? !LIB_MAIN.has(p.type) : p.type === L.ty))
      && (!L.re || p.saleKind === 'RERELEASE');
    const count = (skip, f) => all.filter((p) => pass(p, skip) && f(p)).length;
    const key = (p) => (p.release || '9999') + (p.prec === 'day' ? '' : '-99');
    const sorters = { opened: (a, b) => (b.opened || '').localeCompare(a.opened || ''), soon: (a, b) => key(a).localeCompare(key(b)), late: (a, b) => key(b).localeCompare(key(a)), name: (a, b) => a.name.localeCompare(b.name, 'ko') };
    let list = all.filter((p) => pass(p)); if (L.sort === 'soon') list = list.filter((p) => (p.release || '') >= '2026-12');
    list.sort(sorters[L.sort]);
    const shown = list.slice(0, L.n);
    const chip = (attr, v, label, n, on) => `<button class="chip" data-${attr}="${v}" aria-pressed="${on}" ${n === 0 && !on ? 'disabled' : ''}><span>${label}</span>${n != null ? `<span class="f num">${n}</span>` : ''}</button>`;
    const ipChips = `<div class="chips lib-ips" role="group" aria-label="작품">${chip('lip', '', '전체 작품', null, !L.ip)}${IPS.map((ip) => ({ ip, n: count('ip', (p) => ipOf(p) === ip.name) })).filter((x) => x.n).sort((a, b) => b.n - a.n).map(({ ip, n }) => `<button class="chip ip-chip" data-lip="${ip.id}" aria-pressed="${L.ip === ip.id}"><span class="ip-avatar xs"><img src="${size(ip.img, 'm')}" alt="" loading="lazy" referrerpolicy="no-referrer"></span><span>${esc(ip.name)}</span><span class="f num">${n}</span></button>`).join('')}</div>`;
    const active = [L.ip && ipById.get(L.ip)?.name, L.st && LIB_ST.find((x) => x[0] === L.st)[1], L.ty && LIB_TY.find((x) => x[0] === L.ty)[1], L.re && '재판만'].filter(Boolean);
    return page('l', `
      <div class="lib-head"><h1 class="page-title">라이브러리</h1><p class="page-sub num">상품 ${all.length.toLocaleString('ko-KR')}개 · 작품 ${IPS.length}개 <small>(시제품 표본)</small></p></div>
      ${ipChips}
      <div class="lib-filters">
        <div class="chips" role="group" aria-label="판매 상태">${LIB_ST.map(([v, l]) => chip('lst', v, l, v ? count('st', (p) => p.avail === v) : null, L.st === v)).join('')}</div>
        <div class="chips" role="group" aria-label="종류">${LIB_TY.map(([v, l]) => chip('lty', v, l, v ? count('ty', (p) => (v === 'etc' ? !LIB_MAIN.has(p.type) : p.type === v)) : null, L.ty === v)).join('')}${`<button class="chip" data-lre aria-pressed="${!!L.re}"><span>재판만</span></button>`}</div>
      </div>
      <div class="lib-bar"><span class="num"><b>${list.length.toLocaleString('ko-KR')}개</b>${active.length ? ` · ${active.map(esc).join(' · ')} <button class="btn-link" data-lreset>필터 지우기</button>` : ''}</span>
        <label class="lib-sort"><span class="sr-only">정렬</span><select data-lsort>${LIB_SORT.map(([v, l]) => `<option value="${v}" ${L.sort === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>
      ${list.length ? `<div class="grid lib-grid">${shown.map(releaseCard).join('')}</div>
        ${list.length > shown.length ? `<div class="more-row"><button class="btn btn-secondary" data-lmore>더 보기 <span class="num">${shown.length} / ${list.length}</span></button></div>` : end(`${list.length.toLocaleString('ko-KR')}개를 다 봤어요`, L.ip ? `<a href="#/ip/${L.ip}">${esc(ipById.get(L.ip)?.name || '')} 작품 페이지로</a>` : '조건을 바꾸면 다른 상품이 나와요')}`
        : `<div class="empty"><div class="mascot" aria-hidden="true"><span></span></div><b>조건에 맞는 상품이 없어요</b><button class="btn btn-secondary" data-lreset>필터 지우기</button></div>`}`);
  }

  // Size chart: the figure's height against two everyday objects (phone ~15cm, 500ml bottle ~21cm).
  function sizeChart(p) {
    const dim = (p.specs || []).find((s) => s.k === 'dimensions_mm')?.v || '';
    const m = String(dim).match(/(?:높이|全高|높이\s*약)\s*약?\s*([\d.]+)\s*(cm|mm)/) || String(dim).match(/([\d.]+)\s*(cm|mm)/);
    if (!m) return '';
    const cm = m[2] === 'mm' ? +m[1] / 10 : +m[1];
    if (!(cm > 2 && cm < 200)) return '';
    const refs = [{ n: '이 피규어', h: cm, me: true }, { n: '스마트폰', h: 15 }, { n: '500ml 병', h: 21 }];
    const max = Math.max(30, Math.ceil((cm + 3) / 10) * 10), H = 150, W = 300, bw = 56, gap = (W - 40 - bw * 3) / 2;
    const y = (h) => H - (h / max) * H;
    const ticks = []; for (let t = 0; t <= max; t += 10) ticks.push(`<line x1="34" x2="${W}" y1="${y(t) + 10}" y2="${y(t) + 10}" class="tick"/><text x="28" y="${y(t) + 14}" text-anchor="end">${t}</text>`);
    const bars = refs.map((r, i) => { const x = 40 + i * (bw + gap); return `<rect x="${x}" y="${y(r.h) + 10}" width="${bw}" height="${(r.h / max) * H}" rx="6" class="${r.me ? 'me' : 'ref'}"/><text x="${x + bw / 2}" y="${y(r.h) + 4}" text-anchor="middle" class="v">${r.h % 1 ? r.h.toFixed(1) : r.h}cm</text><text x="${x + bw / 2}" y="${H + 28}" text-anchor="middle">${r.n}</text>`; }).join('');
    return `<figure class="size-chart"><svg viewBox="0 0 ${W} ${H + 36}" role="img" aria-label="높이 ${cm}cm, 스마트폰 15cm, 500ml 병 21cm와 비교">${ticks.join('')}${bars}</svg><figcaption>${icon('ruler', 16)}<span>${esc(dim)} · 비교 물건은 대략값</span></figcaption></figure>`;
  }

  function detail(id) {
    const p = get(id);
    if (!p) return page('x', '<div class="empty"><b>상품을 찾을 수 없어요</b></div>');
    if (S.hops[S.hops.length - 1] !== id) S.hops.push(id);
    const imgs = p.images.filter(Boolean);
    const offers = [...(p.offers || [])].map((o) => ({ ...o, krw: krw(o), ok: buyable(o) })).sort((a, b) => (b.ok - a.ok) || (a.krw - b.krw));
    const best = offers.find((o) => o.ok);
    const groups = {};
    for (const r of p.related) (groups[r.kind] ||= []).push(r);
    const pick = (kinds) => { const names = new Set(p.topics.filter((t) => kinds.includes(t.kind)).map((t) => t.name)); return Object.values(P).filter((q) => q.id !== p.id && q.topics.some((t) => names.has(t.name))).slice(0, 3).map((q) => ({ id: q.id })); };
    const sameChar = pick(['SUBJECT']), sameWork = pick(['WORK', 'IP']).filter((r) => !sameChar.some((c) => c.id === r.id));
    if (sameChar.length) groups.SAME_SUBJECT = sameChar;
    if (sameWork.length) groups.SAME_WORK = sameWork;
    const order = ['SAME_SUBJECT', 'SAME_LINE', 'SAME_WORK'];
    const kindName = { SAME_SUBJECT: '같은 캐릭터', SAME_LINE: '같은 시리즈', SAME_WORK: '같은 작품' };
    const nextRel = Object.entries(groups).sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0])).slice(0, 2);
    const AV = { PREORDER: '예약 접수 중', IN_STOCK: '재고 있음', AVAILABLE: '재고 있음', SOLD_OUT: '품절', BACKORDER: '입고 대기' };
    const why = { preorder: `${p.opened ? md(p.opened) + ' ' : ''}예약 접수 시작`, rerelease: '재판이 확정됐어요', dated: '발매일이 확정됐어요' }[p.reason];
    // Main specs: what the field holds, or "정보 없음" for the figure's expected keys (expected-attributes-shown-empty rule).
    const EXPECTED = ['scale', 'dimensions_mm', 'materials', 'finish', 'assembly_required', 'included_items'];
    const specs = (p.specs || []).filter((s) => (s.v !== null && s.v !== '') || EXPECTED.includes(s.k));
    return page('x', `<div class="detail">
      <div class="back-row"><button class="back-link" data-back>${icon('arrow-left', 20)}<span>뒤로</span></button><button class="icon-btn" aria-label="공유">${icon('share', 20)}</button></div>
      <div class="gallery">
        <div class="stage"><div class="track" id="gal">${imgs.length ? imgs.map((u, i) => `<img src="${size(u, 'x')}" alt="" referrerpolicy="no-referrer" width="1000" height="1000" ${i ? 'loading="lazy"' : `data-vt="${p.id}" fetchpriority="high"`}>`).join('') : '<img src="assets/placeholder-product.svg" alt="사진 준비 중">'}</div></div>
        ${imgs.length > 1 ? `<div class="gallery-controls"><span class="num" id="galc">${icon('images', 16)} 1 / ${imgs.length}</span><span>사진을 누르면 크게 봐요</span></div>
        <div class="thumbnails">${imgs.map((u, i) => `<button class="thumbnail" data-thumb="${i}" aria-current="${!i}"><img src="${size(u, 'm')}" alt="" loading="lazy" referrerpolicy="no-referrer"></button>`).join('')}</div>` : ''}
      </div>
      <div class="summary">
        <div class="chips">${p.topics.map((t) => { const hub = t.kind === 'IP' && ipByName.get(t.name); return `<span class="chip${S.follows[t.name] ? ' on' : ''}">${hub ? `<a href="#/ip/${hub.id}"${jaTag(t.name)}>${esc(t.name)}</a>` : `<span${jaTag(t.name)}>${esc(t.name)}</span>`}<button class="f" data-follow="${esc(t.name)}" aria-pressed="${!!S.follows[t.name]}">${S.follows[t.name] ? '팔로잉' : '+ 팔로우'}</button></span>`; }).join('') || '<span class="chip"><span>오리지널</span></span>'}</div>
        <h1 class="title"${jaTag(p.name)}>${esc(p.name)}</h1>
        <div class="release">${releaseLine(p)}${p.release && (p.prec === 'day' ? daysTo(p.release) >= 0 : p.release.slice(0, 7) >= '2026-12') ? `<button class="btn-link cal-link" data-cal1="${p.id}">${icon('calendar', 14)}캘린더</button>` : ''}</div>
        ${why ? `<button class="reason why-btn" data-why="${p.id}">${why} · 출처 ${esc(source(p))} ${icon('info', 16)}</button>` : ''}
        <div class="action-bar">
          <button class="btn btn-secondary" data-save="${p.id}" aria-pressed="${!!S.saved[p.id]}" aria-label="저장"><svg class="i" aria-hidden="true">${heartUse(S.saved[p.id])}</svg><span>저장</span></button>
          <button class="btn btn-primary" data-offers>${best ? `${offers.filter((o) => o.ok).length > 1 ? '최저 ' : ''}<span class="num">${won(best.krw)}</span> · 판매처 ${offers.length}곳` : offers.length ? `판매처 ${offers.length}곳 · 모두 품절` : '판매처 보기'}</button>
        </div>
        ${offers.length ? '<p class="aff">판매처 링크는 제휴 링크예요. 구매하면 Prankster가 수수료를 받을 수 있어요.</p>' : ''}
        ${specs.length ? `<section class="dsec"><h2 class="stitle">핵심 사양</h2>${sizeChart(p)}<dl class="specs">${specs.map((s) => `<div><dt>${esc(s.l)}</dt><dd${s.v == null || s.v === '' ? ' class="none"' : jaTag(s.v)}>${s.v == null || s.v === '' ? '정보 없음' : esc(s.v)}</dd></div>`).join('')}</dl></section>` : ''}
        <section class="dsec"><h2 class="stitle">수집가 사진</h2>${(() => { const ps = allPosts().filter((q) => (q.tags || []).includes(p.id) && !S.hiddenPosts[q.id]); return ps.length ? masonry(ps) : ''; })()}<div class="photos-empty"${allPosts().some((q) => (q.tags || []).includes(p.id)) ? ' hidden' : ''}>${icon('cabinet', 28)}<span>아직 이 피규어의 장식장 사진이 없어요.<br>${S.member ? '첫 사진을 올리면 상세와 작품 페이지에 함께 실려요.' : '회원이 올린 사진이 여기에 모여요.'}</span></div></section>
        <section class="dsec" id="offers"><h2 class="stitle">판매처 비교</h2>${offers.length ? `<p class="aff">원화는 가정 환율(100엔=930원, 1달러=1,450원)로 계산한 참고값이에요. 배송비·관부가세는 빠져 있어요.</p><ul class="offers">${offers.map((o) => `<li class="offer${o.ok ? '' : ' sold'}"><span class="store">${esc(o.store)}<small>${AV[o.avail] || '상태 확인 필요'}</small></span><span class="price num">${won(o.krw)}<small>${money(o)}${o === best && offers.filter((x) => x.ok).length > 1 ? ' · 최저' : ''}</small></span><a class="btn btn-secondary" href="${esc(o.url || '#')}" target="_blank" rel="noopener sponsored">보기 ${icon('external', 16)}</a></li>`).join('')}</ul>` : '<div class="photos-empty">시제품에서는 이 상품의 판매처를 받아 두지 않았어요</div>'}</section>
        ${p.desc ? `<section class="dsec"><h2 class="stitle">상품 설명</h2><p class="description" id="desc">${esc(p.desc)}</p>${p.desc.length > 160 ? '<button class="btn btn-text" data-open-desc>더 보기</button>' : ''}</section>` : ''}
        ${nextRel.length ? `<section class="dsec"><h2 class="stitle">이어 보기</h2>${nextRel.map(([k, rs]) => `<h3 class="related-kind">${kindName[k] || '관련 상품'}</h3><div class="related">${rs.slice(0, 3).map((r) => get(r.id)).filter(Boolean).map((q) => card(q, `<div class="sub"${jaTag(workOf(q))}>${esc(workOf(q))}</div>`)).join('')}</div>`).join('')}
          ${S.hops.length >= 5 ? `<div class="hops"><b>지금까지 ${S.hops.length}개를 이어 봤어요</b><div class="mini">${S.hops.slice(-6).map((h) => `<img src="${size(get(h)?.images[0], 'm')}" alt="" referrerpolicy="no-referrer">`).join('')}</div><a class="btn btn-secondary" href="#/">발견으로 돌아가기</a></div>` : ''}</section>` : ''}
        ${p.thin ? '<p class="note">시제품: 목록 카드로만 받은 상품이라 상세 정보가 적어요.</p>' : ''}
      </div></div>`);
  }

  function saved() {
    const ps = Object.keys(S.saved).sort((a, b) => S.saved[b] - S.saved[a]).map(get).filter(Boolean);
    const next = ps.filter((p) => p.prec === 'day' && daysTo(p.release) >= 0).sort((a, b) => (a.release < b.release ? -1 : 1))[0];
    const coming = ps.filter((p) => p.release && p.release >= '2026-12'), out = ps.filter((p) => !coming.includes(p));
    return page('saved', `
      <h1 class="page-title">보관함</h1><p class="page-sub">${S.member ? '계정 보관함' : '이 기기에 저장돼 있어요. 로그인하면 계정으로 옮겨 드려요.'} · <span class="num">${ps.length}</span>개</p>
      ${savedComing().length ? `<div class="cal-cta"><span>발매 예정 <b class="num">${savedComing().length}</b>개 · 발매일과 예약 마감을 내 캘린더로</span><button class="btn btn-secondary sm" data-cal>${icon('calendar', 16)}캘린더에 추가</button></div>` : ''}
      ${next ? `<a class="countdown" href="#/p/${next.id}" data-go="${next.id}">${photo(next, 'm')}<div><small>다음 발매</small><div class="t"${jaTag(next.name)}>${esc(next.name)}</div></div>${sticker(`D-${daysTo(next.release)}`)}</a>` : ''}
      ${ps.length ? `${coming.length ? `<section class="section">${sectionHead('다가오는 발매', '전체 일정', '#/schedule')}<div class="grid">${coming.map(releaseCard).join('')}</div></section>` : ''}
        ${out.length ? `<section class="section">${sectionHead('발매된 것')}<div class="grid">${out.map(releaseCard).join('')}</div></section>` : ''}`
        : `<div class="empty"><div class="mascot" aria-hidden="true"><span></span></div><b>아직 저장한 피규어가 없어요</b><span>마음에 드는 피규어의 ♡를 누르면 여기에 모여요. 예약이 열리거나 발매일이 정해지면 여기서 먼저 보여 드려요.</span><a class="btn btn-secondary" href="#/">발견 둘러보기</a></div>`}`);
  }

  function me() {
    const fs = Object.keys(S.follows);
    const muted = [...Object.keys(S.mutedIp).map((n) => `작품 ${n}`), ...Object.keys(S.mutedStore).map((n) => `판매처 ${n}`)];
    return page('me', `<h1 class="page-title">${S.member ? '마이' : '로그인 전'}</h1>
      <div class="opt"><span>회원으로 보기<small>시제품 전용: 회원이면 팔로우·계정 보관함·내 새 소식이 켜져요</small></span><button class="switch" role="switch" aria-checked="${S.member}" data-member aria-label="회원으로 보기"></button></div>
      <div class="opt"><span>지난 방문을 3일 전으로<small>시제품 전용: "지난 방문 이후 새 소식"과 새 소식 표시를 확인</small></span><button class="btn btn-secondary" data-lastvisit>적용</button></div>
      <div class="opt"><span>내 커뮤니티<small>내 글 ${S.myPosts.length}개 · 내 댓글 ${Object.values(S.myComments).flat().length}개 · 즐겨찾기 채널 ${Object.keys(S.cfav).length}개. 받은 좋아요 수는 내 글 안에서만 보여요</small></span><a class="btn btn-secondary" href="#/c">커뮤니티</a></div>
      <div class="opt"><span>화면 모드<small>시스템은 기기 설정을 따라가요. 어두운 화면에서도 상품 사진 칸은 밝게 두어 사진 색이 그대로 보여요</small></span><div class="seg" role="group" aria-label="화면 모드">${[['system', '시스템'], ['light', '라이트'], ['dark', '다크']].map(([v, l]) => `<button data-theme-set="${v}" aria-pressed="${S.theme === v}">${l}</button>`).join('')}</div></div>
      <div class="opt"><span>노출 표시 글 흐리게<small>글쓴이가 "노출 있음"으로 표시한 커뮤니티 사진을 흐리게 보여요. 상품 사진은 흐리지 않아요</small></span><button class="switch" role="switch" aria-checked="${S.blurMature}" data-blurmature aria-label="노출 표시 글 흐리게"></button></div>
      <div class="opt"><span>알림<small>답글·멘션은 바로, 좋아요는 하루 한 번(저녁 7시) 모아서 알려 드려요. 밤 10시~아침 8시에는 보내지 않아요</small></span></div>
      <div class="opt"><span>팔로우 중<small>${fs.length ? fs.map(esc).join(', ') : '작품 페이지나 상품 상세의 칩에서 팔로우'}</small></span></div>
      <div class="opt"><span>덜 보기로 한 것<small>${muted.length ? muted.map(esc).join(', ') : '카드의 ⓘ에서 작품·판매처를 덜 볼 수 있어요'} · 숨긴 카드 ${Object.keys(S.hidden).length}개 · 신고 ${Object.keys(S.reports).length}건</small></span>${muted.length || Object.keys(S.hidden).length ? '<button class="btn btn-secondary" data-unmute>모두 되돌리기</button>' : ''}</div>
      <div class="opt"><span>추천 기준<small>발견은 새 소식(예약 시작·재판·날짜 확정), 팔로우한 작품, 다양성 규칙(같은 작품 2장까지)으로 골라요. 광고비로 순서를 바꾸지 않아요.</small></span></div>
      <div class="opt"><span>시제품 초기화<small>저장·팔로우·방문·덜 보기 기록 지우기</small></span><button class="btn btn-secondary" data-reset>초기화</button></div>`);
  }

  // ---------- community (gallery): web-community research; sample posts are labelled 예시 ----------
  const CM = window.COMMUNITY || { posts: [], comments: {} };
  const RV = window.REVIEW || { cover: {}, ipIcon: {}, maturePosts: [] };
  const REVEALED = {}; // per page load only, like Reddit's tap-to-reveal
  const agoText = (min) => (min < 60 ? `${min}분 전` : min < 1440 ? `${Math.floor(min / 60)}시간 전` : `${Math.floor(min / 1440)}일 전`);
  const allPosts = () => [...S.myPosts, ...CM.posts];
  const postById = (id) => allPosts().find((p) => p.id === id);
  const commentsOf = (id) => [...(CM.comments[id] || []), ...(S.myComments[id] || [])];
  const commentCount = (id) => commentsOf(id).reduce((n, c) => n + 1 + (c.r || []).length, 0);
  const postPhoto = (p, sz) => (p.photos && p.photos[0] ? size(p.photos[0], sz) : 'assets/placeholder-product.svg');
  // Reddit-style post tag: the writer marks "노출 있음"; lists blur the photo (blur is in CSS before the image loads),
  // the label sits beside the photo, never on it. Readers can turn blurring off in 마이.
  const isMature = (p) => !!(p.mature || RV.maturePosts.includes(p.id));
  const blurred = (p) => isMature(p) && S.blurMature && !REVEALED[p.id];
  const matureChip = (p) => (isMature(p) ? `<span class="mature-chip">${icon('eye-off', 14)}노출 있음${blurred(p) ? ' · 흐리게 보임' : ''}</span>` : '');
  const isMine = (p) => !!p.mine;
  const FLAIRS = ['장식장', '개봉기', '질문', '정보', '정품 확인'];
  const THEME = { title: '1월 발매작 자리 만들기', range: '12월 15일 ~ 21일', body: '1월에 올 피규어를 위해 비워 둔 칸, 옮긴 칸을 보여 주세요.' };
  const postTile = (p) => `
    <article class="ptile">
      <a href="#/c/p/${p.id}" class="ptile-photo${blurred(p) ? ' blur' : ''}" style="--ratio:${1 / (p.ratio || 1)}"><img src="${postPhoto(p, 'l')}" alt="" loading="lazy" referrerpolicy="no-referrer"></a>
      <a href="#/c/p/${p.id}"><h3 class="ptile-t">${esc(p.title)}</h3></a>
      <div class="line"><span class="flair">${esc(p.flair)}</span>${matureChip(p)}<span>${esc(p.ipName)}</span>${commentCount(p.id) ? `<span class="num">${icon('chat', 13)} ${commentCount(p.id)}</span>` : ''}</div>
      <div class="sub">${p.mine ? (p.status === 'review' ? '검수 중 · 나만 보여요' : '내 글') : `${esc(p.author)} · ${agoText(p.ago)}`}${p.mine ? '' : ' · <b class="ex">예시</b>'}</div>
    </article>`;
  const masonry = (ps) => `<div class="masonry">${ps.map(postTile).join('')}</div>`;
  // Reddit-like list for the community tabs (owner 2026-12-02 / 12-17): channel and time, title, photo, comments. No vote score (public counts stay hidden).
  const listItem = (p) => {
    const ip = ipById.get(p.ip), compact = S.cview === 'compact', n = commentCount(p.id);
    return `<article class="litem${compact ? ' compact' : ''}">
      <div class="litem-h"><a href="#/c/ch/${p.ip}" class="litem-ch">${ip ? `<span class="ip-avatar xs"><img src="${size(ip.img, 'm')}" alt="" loading="lazy" referrerpolicy="no-referrer"></span>` : ''}<b>${esc(p.ipName)}</b></a><span>${p.mine ? (p.status === 'review' ? '검토 중 · 나만 보여요' : '방금') : `${agoText(p.ago)} · ${esc(p.author)}`}</span>${p.mine ? '' : '<b class="ex">예시</b>'}</div>
      <a class="litem-main" href="#/c/p/${p.id}">
        <span class="litem-text"><span class="litem-tags"><span class="flair">${esc(p.flair)}</span>${matureChip(p)}</span><span class="litem-t">${esc(p.title)}</span>${compact ? '' : `<span class="litem-b">${esc(p.body)}</span>`}</span>
        ${p.photos && p.photos[0] ? `<span class="litem-photo${blurred(p) ? ' blur' : ''}"><img src="${postPhoto(p, compact ? 'm' : 'l')}" alt="" loading="lazy" referrerpolicy="no-referrer">${!compact && p.photos.length > 1 ? '' : ''}</span>` : ''}
      </a>
      <div class="litem-f">${p.photos && p.photos.length > 1 ? `<span>${icon('images', 16)} ${p.photos.length}</span>` : ''}${(p.tags || []).length ? `<span>${icon('tag', 16)} 피규어 ${p.tags.length}</span>` : ''}<a href="#/c/p/${p.id}#comments"><span>${icon('chat', 16)} ${n ? `댓글 ${n}` : '첫 댓글 남기기'}</span></a></div>
    </article>`;
  };
  const feedList = (ps) => `<div class="cview" role="group" aria-label="보기"><button data-cview="card" aria-pressed="${S.cview !== 'compact'}">카드</button><button data-cview="compact" aria-pressed="${S.cview === 'compact'}">간단히</button></div><div class="litems" role="feed" aria-busy="false" aria-label="글 목록">${ps.map(listItem).join('')}</div>`;
  const commTabs = (on) => `<nav class="tabs" aria-label="커뮤니티"><ul>
      <li><a class="tab" href="#/c" ${on === 'latest' ? 'aria-current="page"' : ''}>최신</a></li>
      <li><a class="tab" href="#/c/fav" ${on === 'fav' ? 'aria-current="page"' : ''}>즐겨찾기</a></li>
      <li><a class="tab" href="#/c/ch" ${on === 'ch' ? 'aria-current="page"' : ''}>채널</a></li></ul></nav>`;
  const themeStrip = () => `<a class="theme" href="#/c/new?theme=1"><span class="theme-k">이번 주 테마</span><b>${THEME.title}</b><span class="theme-r">${THEME.range} · 마감 알림 없음</span>${icon('chevron-right', 18)}</a>`;
  const composeBtn = () => `<a class="btn btn-primary compose-fab" href="#/c/new">${icon('camera', 18)}<span>장식장 올리기</span></a>`;

  function community(tab) {
    const posts = allPosts().filter((p) => !S.hiddenPosts[p.id]);
    let body;
    if (tab === 'ch') {
      const n = (id) => posts.filter((p) => p.ip === id).length;
      const row = (ip) => `
        <li><a href="#/c/ch/${ip.id}"><span class="ip-avatar"><img src="${size(ip.img, 'm')}" alt="" loading="lazy" referrerpolicy="no-referrer"></span><span><b>${esc(ip.name)}</b><small>${n(ip.id) ? `글 ${n(ip.id)}개` : '첫 글을 기다려요'}</small></span></a>
        <button class="fav-btn" data-cfav="${ip.id}" aria-pressed="${!!S.cfav[ip.id]}" aria-label="${esc(ip.name)} 즐겨찾기">${icon(S.cfav[ip.id] ? 'check' : 'plus', 18)}<span>${S.cfav[ip.id] ? '즐겨찾기' : '추가'}</span></button></li>`;
      const open = IPS.filter((ip) => n(ip.id) || S.cfav[ip.id]).sort((a, b) => (S.cfav[b.id] ? 1 : 0) - (S.cfav[a.id] ? 1 : 0) || n(b.id) - n(a.id));
      const quiet = IPS.filter((ip) => !open.includes(ip));
      body = `<h2 class="stitle">글이 있는 채널</h2><ul class="channels">${open.map(row).join('')}</ul>
        ${quiet.length ? `<details class="quiet-ch"><summary>아직 글이 없는 채널 ${quiet.length}개</summary><ul class="channels">${quiet.map(row).join('')}</ul></details>` : ''}`;
    } else if (tab === 'fav') {
      const favs = posts.filter((p) => S.cfav[p.ip]);
      body = Object.keys(S.cfav).length
        ? (favs.length ? feedList(favs) + end('즐겨찾기 채널의 글을 다 봤어요', '새 글이 올라오면 여기에 먼저 보여요') : `<div class="empty"><div class="mascot" aria-hidden="true"><span></span></div><b>즐겨찾기 채널에 아직 글이 없어요</b><span>첫 장식장을 올리면 이 채널의 첫 글이 돼요.</span>${composeBtn()}</div>`)
        : `<div class="empty"><div class="mascot" aria-hidden="true"><span></span></div><b>즐겨찾기한 채널이 없어요</b><span>좋아하는 작품의 채널을 즐겨찾기하면 그 글만 모아 봐요. 홈의 팔로우와는 따로예요.</span><a class="btn btn-secondary" href="#/c/ch">채널 둘러보기</a></div>`;
    } else {
      body = `${themeStrip()}${feedList(posts.slice().sort((a, b) => a.ago - b.ago))}${end('최근 글을 다 봤어요', '내일 새 글이 올라오면 여기서 이어져요')}`;
    }
    return page('c', `${commTabs(tab)}<div class="comm-head"><h1 class="page-title">커뮤니티</h1>${composeBtn()}</div>${body}
      <p class="note">시제품: 커뮤니티 글은 아직 없다(공개 API 기준 테스트 글 1개). "예시" 글과 댓글은 화면을 보이려고 쓴 것이고, 사진은 태그한 상품의 판매처 사진으로 대신했다.</p>`);
  }

  function channel(id) {
    const ip = ipById.get(id);
    if (!ip) return page('c', '<div class="empty"><b>채널을 찾을 수 없어요</b></div>');
    const posts = allPosts().filter((p) => p.ip === id && !S.hiddenPosts[p.id]);
    const fav = !!S.cfav[id];
    return page('c', `
      <section class="ip-bar">
        <button class="icon-btn" data-back aria-label="뒤로">${icon('arrow-left', 20)}</button>
        <a class="ip-avatar" href="#/ip/${id}" aria-label="${esc(ip.name)} 작품 페이지"><img src="${size(ip.img, 'm')}" alt="" referrerpolicy="no-referrer" width="40" height="40"></a>
        <div class="ip-bar-t"><h1>${esc(ip.name)}</h1><p class="num">채널 · 글 ${posts.length} · <a href="#/ip/${id}">작품 페이지</a></p></div>
        <button class="btn ${fav ? 'btn-ink' : 'btn-secondary'} sm" data-cfav="${id}" aria-pressed="${fav}">${icon(fav ? 'check' : 'plus', 16)}${fav ? '즐겨찾기 중' : '즐겨찾기'}</button>
      </section>
      <section class="rules" aria-label="채널 약속"><b>${icon('info', 16)}이 채널의 약속</b><ul><li>사람을 겨냥한 욕·혐오·성희롱은 숨겨요. 가벼운 말투는 괜찮아요.</li><li>사진에는 피규어를 태그해 주세요.</li><li>정품 확인은 상자·받침대·얼굴 사진과 함께.</li></ul><p>어긴 글·댓글은 이유와 함께 숨겨요.</p></section>
      ${posts.length ? feedList(posts) + end(`${esc(ip.name)} 글을 다 봤어요`) : `<div class="empty"><div class="mascot" aria-hidden="true"><span></span></div><b>아직 글이 없어요</b><span>첫 글은 채널 맨 위에 1주일 동안 고정돼요.</span>${composeBtn()}</div>`}`);
  }

  function post(id) {
    const p = postById(id);
    if (!p) return page('c', '<div class="empty"><b>글을 찾을 수 없어요</b></div>');
    const liked = !!S.plikes[id];
    const likes = (p.likes || 0) + (liked ? 1 : 0);
    const sort = S.csort || 'old';
    const cs = commentsOf(id).slice().sort((a, b) => (sort === 'old' ? b.ago - a.ago : a.ago - b.ago));
    const tags = (p.tags || []).map(get).filter(Boolean);
    const cmt = (c, i, reply) => `<li class="cmt${reply ? ' reply' : ''}${c.mine ? ' mine' : ''}"><div class="cmt-h"><b>${esc(c.a)}</b><span>${c.mine ? '방금' : agoText(c.ago)}</span>${c.mine || reply ? '' : ''}<button class="icon-btn sm" data-creport="${id}" aria-label="댓글 신고">${icon('more', 18)}</button></div><p>${esc(c.t)}</p>${reply ? '' : `<button class="btn btn-text sm" data-reply="${i}">답글</button>`}${(c.r || []).length ? `<ul>${c.r.map((r) => cmt(r, i, true)).join('')}</ul>` : ''}</li>`;
    return page('c', `<div class="detail post">
      <div class="back-row"><button class="back-link" data-back>${icon('arrow-left', 20)}<span>뒤로</span></button><button class="icon-btn" data-preport="${id}" aria-label="글 신고">${icon('flag', 20)}</button></div>
      ${blurred(p) ? `<div class="reveal-note">${matureChip(p)}<span>글쓴이가 노출 있음으로 표시한 사진이에요.</span><button class="btn btn-secondary" data-reveal="${p.id}">사진 보기</button></div>` : ''}<div class="gallery"><div class="post-photos${blurred(p) ? ' blur' : ''}">${(p.photos || []).map((u) => `<img src="${size(u, 'x')}" alt="" referrerpolicy="no-referrer" loading="lazy">`).join('')}</div>
        ${p.mine ? '' : '<p class="aff">예시 글: 사진은 태그한 상품의 판매처 사진으로 대신했어요.</p>'}</div>
      <div class="summary">
        <div class="line post-meta"><span class="flair">${esc(p.flair)}</span>${isMature(p) && !blurred(p) ? matureChip(p) : ''}<a href="#/c/ch/${p.ip}">${esc(p.ipName)} 채널</a></div>
        <h1 class="title">${esc(p.title)}</h1>
        <div class="sub">${p.mine ? (p.status === 'review' ? '검토 중이에요. 사진 글은 사람이 확인한 뒤 공개되고, 보통 3시간 안에 끝나요. 그동안은 나만 보여요.' : '내 글') : `${esc(p.author)} · ${agoText(p.ago)} · <b class="ex">예시</b>`}</div>
        <p class="post-body">${esc(p.body)}</p>
        ${tags.length ? `<section class="tagged"><h2 class="stitle">사진 속 피규어</h2>${tags.map((q) => `<a class="tag-row" href="#/p/${q.id}" data-go="${q.id}">${photo(q, 'm')}<span><span class="t"${jaTag(q.name)}>${esc(q.name)}</span>${releaseLine(q)}</span>${icon('chevron-right', 18)}</a>`).join('')}</section>` : ''}
        <div class="react">
          <button class="btn btn-secondary" data-plike="${id}" aria-pressed="${liked}"><svg class="i" aria-hidden="true">${heartUse(liked)}</svg><span>${liked ? '좋아요 함' : '좋아요'}</span></button>
          <span class="react-note">${p.mine ? `${likes}명이 좋아했어요 · 나만 보여요` : '좋아요 수는 글쓴이에게만 보여요'}</span>
        </div>
        <section class="dsec comments" id="comments"><div class="cmt-top"><h2 class="stitle">댓글 <span class="num">${commentCount(id)}</span></h2>
          <div class="seg" role="group" aria-label="정렬"><button data-csort="old" aria-pressed="${sort === 'old'}">대화 순</button><button data-csort="new" aria-pressed="${sort === 'new'}">최신 순</button></div></div>
          <ul class="pinned-rules" aria-label="댓글 규칙"><li>사람을 겨냥한 욕·혐오·성희롱은 숨겨요. 가벼운 말투는 괜찮아요.</li><li>정품 확인은 근거(사진·각인)를 같이 적어 주세요.</li><li>판매·거래 글은 올리지 않아요.</li></ul>
          ${cs.length ? `<ul class="cmts">${cs.map((c, i) => cmt(c, i, false)).join('')}</ul>` : `<div class="photos-empty">${icon('chat', 28)}<span>첫 댓글을 남겨 주세요. 첫 글에 달린 답은 글쓴이가 다시 오게 해요.</span></div>`}
          <form class="composer" data-cform="${id}">
            <div class="replying" hidden></div>
            <textarea name="t" rows="2" maxlength="1000" placeholder="${S.member ? '댓글 남기기' : '로그인하면 댓글을 남길 수 있어요'}" aria-label="댓글"></textarea>
            <div class="quick">${['고마워요, 잘 봤어요', '사진 더 보고 싶어요', '받침대 정보 궁금해요'].map((t) => `<button type="button" class="chip" data-quick="${t}">${t}</button>`).join('')}</div>
            <div class="composer-f"><span>내 글·댓글에 달린 답글은 바로, 좋아요는 하루 한 번 모아서 알려요(밤 10시~아침 8시 제외)</span><button class="btn btn-primary" type="submit">등록</button></div>
          </form></section>
      </div></div>`);
  }

  function compose(q) {
    const savedPs = Object.keys(S.saved).map(get).filter((p) => p && p.images[0]);
    const pool = savedPs.length ? savedPs : D.discover.map(get).filter((p) => p && p.images[0]).slice(0, 8);
    const d = S.draft || (S.draft = { ip: IPS[0].id, flair: '장식장', tags: [], title: q.includes('theme') ? THEME.title : '' });
    return page('c', `<div class="back-row"><button class="back-link" data-back>${icon('arrow-left', 20)}<span>취소</span></button></div>
      <h1 class="page-title">장식장 올리기</h1>
      <p class="page-sub">사진 속 피규어를 태그하면 상품 페이지와 작품 페이지에도 함께 실려요. 사진 글은 사람이 확인한 뒤 공개돼요.</p>
      <form class="compose" data-compose>
        <label class="fld"><span>채널</span><select name="ip">${IPS.map((ip) => `<option value="${ip.id}" ${ip.id === d.ip ? 'selected' : ''}>${esc(ip.name)}</option>`).join('')}</select></label>
        <div class="fld"><span>머리말</span><div class="chips">${FLAIRS.map((f) => `<button type="button" class="chip" data-flair="${f}" aria-pressed="${d.flair === f}">${f}</button>`).join('')}</div></div>
        <label class="fld"><span>제목</span><input name="title" maxlength="60" value="${esc(d.title)}" placeholder="예: 1월 발매작 자리 비워 뒀어요"></label>
        <label class="fld"><span>내용</span><textarea name="body" rows="4" maxlength="2000" placeholder="조명, 받침대, 배치 팁을 같이 적으면 댓글이 잘 달려요"></textarea></label>
        <div class="fld"><span>사진 속 피규어 태그 <small>(시제품: 보관함이나 발견의 상품에서 고르면 그 사진이 대신 들어가요)</small></span>
          <div class="tag-pick">${pool.map((p) => `<button type="button" class="tp" data-tag="${p.id}" aria-pressed="${d.tags.includes(p.id)}"><img src="${size(p.images[0], 'm')}" alt="" referrerpolicy="no-referrer"><span${jaTag(p.name)}>${esc(p.name)}</span></button>`).join('')}</div></div>
        <label class="opt-check"><input type="checkbox" name="mature" ${d.mature ? 'checked' : ''}><span>노출 있음 표시<small>수영복·속옷 차림 등. 목록에서 흐리게 보이고, 누르면 보여요</small></span></label>
        <button class="btn btn-primary" type="submit">올리기</button>
      </form>`);
  }

  // Civility nudge: only words aimed at a person (moderation tone: casual swearing is fine).
  const TARGETED = /(너|니|님|당신|글쓴이|작성자)\s*(같은|따위|는|은|이)?\s*(병신|ㅂㅅ|등신|멍청|한심|꺼져|닥쳐|미친)|(꺼져|닥쳐|죽어)/;
  function submitComment(id, text, replyTo) {
    const add = () => {
      const c = { a: '나', t: text, ago: 0, mine: true, r: [] };
      if (replyTo != null) {
        const base = commentsOf(id).slice().sort((a, b) => ((S.csort || 'old') === 'old' ? b.ago - a.ago : a.ago - b.ago))[replyTo];
        (base.r ||= []).push(c);
        if (!base.mine && !(S.myComments[id] || []).includes(base)) { /* sample comment: keep the reply in memory only */ }
      } else (S.myComments[id] ||= []).push(c);
      persist('myComments'); render(false, true); toast('댓글을 남겼어요');
    };
    if (TARGETED.test(text)) {
      const s = document.createElement('div'); s.className = 'sheet';
      s.innerHTML = `<div role="dialog" aria-modal="true"><b>상대를 겨냥한 말로 읽힐 수 있어요</b><p>가벼운 말투는 괜찮지만, 사람을 향한 욕은 숨김 처리될 수 있어요. 이대로 올릴까요?</p><button class="btn btn-primary" data-edit>고쳐 쓰기</button><button class="btn btn-text" data-drop>지우기</button><button class="btn btn-text" data-anyway>그대로 올리기</button></div>`;
      s.addEventListener('click', (e) => { if (e.target === s || e.target.closest('[data-edit]')) s.remove(); if (e.target.closest('[data-drop]')) { s.remove(); document.querySelectorAll(`[data-cform="${id}"] textarea, [data-cform="${id}"] input[name=t]`).forEach((t) => { t.value = ''; }); toast('댓글을 지웠어요'); } if (e.target.closest('[data-anyway]')) { s.remove(); add(); } });
      document.body.appendChild(s);
    } else add();
  }
  function reportSheet(kind, id) {
    const s = document.createElement('div'); s.className = 'sheet';
    s.innerHTML = `<div role="dialog" aria-modal="true" class="why-sheet"><b>${kind === 'post' ? '글' : '댓글'} 신고</b><p>신고는 검수자에게만 가고, 누가 신고했는지는 알리지 않아요.</p><div class="fb">${['사람을 겨냥한 욕·괴롭힘', '혐오 표현', '성적인 내용·미성년자', '가품 판매·사기', '광고·도배', '기타'].map((r) => `<button data-r="${r}">${icon('flag', 18)}<span>${r}</span></button>`).join('')}</div><button class="btn btn-text" data-close>닫기</button></div>`;
    s.addEventListener('click', (e) => {
      if (e.target === s || e.target.closest('[data-close]')) { s.remove(); return; }
      const r = e.target.closest('[data-r]'); if (!r) return;
      s.remove();
      if (kind === 'post') { S.hiddenPosts[id] = r.dataset.r; persist('hiddenPosts'); history.back(); toast('신고했어요. 확인할 때까지 이 글을 숨겨 둘게요', () => { delete S.hiddenPosts[id]; persist('hiddenPosts'); }); }
      else toast('신고했어요. 검수자가 확인해요');
    });
    document.body.appendChild(s);
  }

  // ---------- calendar export (web-release-schedule.md §4) ----------
  // Main path is a per-user subscription feed (dates slip; only a feed carries the change). One-off .ics / Google links are
  // frozen copies and say so. RFC 5545: all-day VALUE=DATE with exclusive DTEND, stable UIDs, TRANSP:TRANSPARENT,
  // month-only items as one digest event on the 1st (no month-long bars), one neutral reminder the day before a real close date.
  const ICS_HOST = 'bbangmxn.com';
  // UIDs carry a per-feed random id so two people's calendars never share event ids (RFC 5545 "globally unique").
  const FEED_ID = (() => { let f = localStorage.getItem('pk.feedId'); if (!f) { f = Math.random().toString(36).slice(2, 10); localStorage.setItem('pk.feedId', f); } return f; })();
  const ymd = (d) => d.replace(/-/g, '').slice(0, 8);
  const nextDay = (d) => { const t = new Date(d.slice(0, 10) + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + 1); return t.toISOString().slice(0, 10); };
  const kstDate = (iso) => new Date(d8(iso).getTime() + 9 * 3600e3).toISOString().slice(0, 10);
  const icsEsc = (t) => String(t).replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  const fold = (line) => { // fold at 75 octets (UTF-8), continuation lines start with one space
    const enc = new TextEncoder(); const out = []; let cur = ''; let n = 0;
    for (const ch of line) { const b = enc.encode(ch).length; if (n + b > (out.length ? 74 : 75)) { out.push(cur); cur = ''; n = 0; } cur += ch; n += b; }
    out.push(cur); return out.join('\r\n ');
  };
  const pageUrl = (p) => `https://${ICS_HOST}/ko/products/${p.id}`;
  function calEvents(ps) {
    const ev = []; const months = {};
    for (const p of ps) {
      if (!p.release) continue;
      if (p.prec === 'day') ev.push({ uid: `release-${p.id}`, day: p.release, title: `발매: ${p.name}`, desc: `${workOf(p) || '오리지널'}\n판매처가 알린 일본 출고 기준 날짜예요. 바뀌면 이 일정도 바뀌어요(구독일 때).\n${pageUrl(p)}` });
      else (months[p.release.slice(0, 7)] ||= []).push(p);
      if (p.closes && d8(p.closes) > NOW) ev.push({ uid: `close-${p.id}`, day: kstDate(p.closes), title: `예약 마감: ${p.name}`, desc: `보관함에 담은 상품의 예약 마감일이에요.\n${pageUrl(p)}`, alarm: true });
    }
    for (const [m, xs] of Object.entries(months)) ev.push({ uid: `month-${m.replace('-', '')}`, day: `${m}-01`, title: `${+m.slice(5)}월 발매 예정 ${xs.length}건 (날짜 미정)`, desc: `날짜가 정해지면 그날로 옮겨요(구독일 때).\n${xs.map((p) => `· ${p.name}`).join('\n')}` });
    return ev.sort((a, b) => (a.day < b.day ? -1 : 1));
  }
  function icsText(ps, name) {
    const stamp = NOW.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
    const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Prankster//Release calendar//KO', 'CALSCALE:GREGORIAN', `NAME:${icsEsc(name)}`, `X-WR-CALNAME:${icsEsc(name)}`, 'X-WR-TIMEZONE:Asia/Seoul', 'REFRESH-INTERVAL;VALUE=DURATION:PT12H'];
    for (const e of calEvents(ps)) {
      L.push('BEGIN:VEVENT', `UID:${e.uid}-${FEED_ID}@${ICS_HOST}`, `DTSTAMP:${stamp}`, 'SEQUENCE:0', `DTSTART;VALUE=DATE:${ymd(e.day)}`, `DTEND;VALUE=DATE:${ymd(nextDay(e.day))}`, `SUMMARY:${icsEsc(e.title)}`, `DESCRIPTION:${icsEsc(e.desc)}`, 'TRANSP:TRANSPARENT');
      if (e.alarm) L.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsEsc(e.title)}`, 'TRIGGER:-PT15H', 'END:VALARM'); // 09:00 the day before
      L.push('END:VEVENT');
    }
    L.push('END:VCALENDAR');
    return L.map(fold).join('\r\n') + '\r\n';
  }
  function downloadIcs(ps, file, name) {
    const url = URL.createObjectURL(new Blob([icsText(ps, name)], { type: 'text/calendar;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = file; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const gcalLink = (p) => { // one-off copy; month-only items go on the 1st with "(날짜 미정)" in the title
    const day = p.prec === 'day' ? p.release : `${p.release.slice(0, 7)}-01`;
    const q = new URLSearchParams({ action: 'TEMPLATE', text: p.prec === 'day' ? `발매: ${p.name}` : `${+p.release.slice(5, 7)}월 발매 예정 (날짜 미정): ${p.name}`, dates: `${ymd(day)}/${ymd(nextDay(day))}`, details: `${pageUrl(p)}\n이 일정은 날짜가 바뀌어도 갱신되지 않아요.` });
    return `https://calendar.google.com/calendar/render?${q}`;
  };
  const savedComing = () => Object.keys(S.saved).map(get).filter((p) => p && p.release && (p.prec === 'day' ? daysTo(p.release) >= 0 : p.release.slice(0, 7) >= '2026-12'));
  function calSheet() {
    const ps = savedComing(); const ev = calEvents(ps);
    const nDay = ps.filter((p) => p.prec === 'day').length, nMonth = ps.length - nDay, nClose = ev.filter((e) => e.uid.startsWith('close-')).length;
    const s = document.createElement('div'); s.className = 'sheet';
    s.innerHTML = `<div role="dialog" aria-modal="true" aria-label="캘린더에 추가" class="cal-sheet">
      <b>보관함의 발매 예정 ${ps.length}개를 캘린더로</b>
      <p class="num">날짜 확정 ${nDay}개는 그날, 월만 정해진 ${nMonth}개는 그달 1일에 "○월 발매 예정 n건"으로 묶여요. 예약 마감 ${nClose}건은 전날 아침 9시에 한 번 알려요.</p>
      <div class="cal-opt"><h3>${icon('calendar', 18)}구독하기 <small>추천 · 날짜가 바뀌면 캘린더도 바뀌어요</small></h3>
        <div class="cal-url"><code>webcal://cal.${ICS_HOST}/u/••••••••.ics</code><button class="btn btn-secondary sm" disabled>주소 복사</button></div>
        <ul class="cal-how"><li><b>아이폰·맥</b> 주소를 누르면 바로 구독돼요.</li><li><b>안드로이드·삼성 캘린더</b> 컴퓨터 브라우저의 Google 캘린더에서 "URL로 추가"에 붙여 넣으면, 휴대폰 Google·삼성 캘린더에 함께 보여요(휴대폰 앱에서는 구독을 추가할 수 없어요).</li><li><b>네이버 캘린더</b> 아직 확인하지 못했어요.</li></ul>
        <p class="cal-note">캘린더 앱이 몇 시간~하루에 한 번 새로 받아 와서, 바뀐 날짜가 늦게 보일 수 있어요. 주소는 나만 아는 비밀 주소이고 언제든 새로 바꿀 수 있어요. 일정에는 닉네임 같은 내 정보가 들어가지 않아요.</p>
        <p class="cal-note proto">시제품에서는 구독 주소를 만들 수 없어요.</p></div>
      <div class="cal-opt"><h3>${icon('upload', 18)}파일로 한 번 넣기 <small>날짜가 바뀌어도 갱신되지 않아요</small></h3>
        <button class="btn btn-secondary" data-ics ${ps.length ? '' : 'disabled'}>.ics 파일 받기 (${ev.length}개 일정)</button></div>
      <button class="btn btn-text" data-close>닫기</button></div>`;
    s.addEventListener('click', (e) => {
      if (e.target === s || e.target.closest('[data-close]')) s.remove();
      if (e.target.closest('[data-ics]')) { downloadIcs(ps, 'prankster-releases.ics', 'Prankster 발매 예정'); toast('파일을 받았어요. 캘린더 앱에서 열어 주세요'); }
    });
    document.body.appendChild(s);
  }
  function calOneSheet(p) {
    const s = document.createElement('div'); s.className = 'sheet';
    s.innerHTML = `<div role="dialog" aria-modal="true" aria-label="이 상품 캘린더에 추가" class="cal-sheet">
      <b>${esc(p.name)}</b><p>${releaseText(p)}${p.closes && d8(p.closes) > NOW ? ` · 예약 마감 ${md(p.closes)}` : ''}</p>
      <p class="cal-note">한 번 넣은 일정은 발매일이 바뀌어도 갱신되지 않아요. 저장하고 보관함에서 구독하면 바뀐 날짜가 따라와요.</p>
      <a class="btn btn-secondary" href="${gcalLink(p)}" target="_blank" rel="noopener noreferrer">Google 캘린더에 한 번 추가</a>
      <button class="btn btn-secondary" data-ics1>.ics 파일 받기</button>
      ${S.saved[p.id] ? '' : `<button class="btn btn-text" data-save="${p.id}" aria-pressed="false">저장하고 구독으로 받기</button>`}
      <button class="btn btn-text" data-close>닫기</button></div>`;
    s.addEventListener('click', (e) => {
      if (e.target === s || e.target.closest('[data-close]')) s.remove();
      if (e.target.closest('[data-ics1]')) { downloadIcs([p], `prankster-${p.id.slice(0, 8)}.ics`, 'Prankster 발매 예정'); toast('파일을 받았어요'); }
      if (e.target.closest('[data-save]')) s.remove();
    });
    document.body.appendChild(s);
  }

  function needMember() { if (S.member) return false; sheet('커뮤니티 글과 댓글은 회원 기능이에요', '읽기는 누구나 할 수 있어요. 글·댓글·좋아요·즐겨찾기는 로그인한 뒤에 돼요.'); return true; }
  document.addEventListener('click', (e) => {
    const fv = e.target.closest('[data-cfav]');
    if (fv) { e.preventDefault(); if (needMember()) return; const id = fv.dataset.cfav; if (S.cfav[id]) delete S.cfav[id]; else S.cfav[id] = Date.now(); persist('cfav'); render(false, true); return; }
    const lk = e.target.closest('[data-plike]');
    if (lk) { if (needMember()) return; const id = lk.dataset.plike, on = !S.plikes[id]; if (on) S.plikes[id] = Date.now(); else delete S.plikes[id]; persist('plikes'); render(false, true);
      if (on) { const ta = $('.composer textarea'); if (ta) { ta.placeholder = '한 줄 남기면 글쓴이에게 더 오래 남아요'; ta.scrollIntoView({ block: 'center', behavior: 'smooth' }); } } return; }
    const qk = e.target.closest('[data-quick]'); if (qk) { const ta = $('.composer textarea'); ta.value = qk.dataset.quick; ta.focus(); return; }
    const th = e.target.closest('[data-theme-set]'); if (th) { S.theme = th.dataset.themeSet; persist('theme'); window.__setTheme?.(S.theme); render(false, true); return; }
    const rv = e.target.closest('[data-reveal]'); if (rv) { REVEALED[rv.dataset.reveal] = true; render(false, true); return; }
    const bm = e.target.closest('[data-blurmature]'); if (bm) { S.blurMature = !S.blurMature; persist('blurMature'); render(false, true); return; }
    const sm = e.target.closest('[data-smine]'); if (sm) { S.sched.mine = sm.dataset.smine === '1'; render(false, true); return; }
    const so2 = e.target.closest('[data-sopen]'); if (so2) { S.sched.open[so2.dataset.sopen] = true; render(false, true); return; }
    const jp = e.target.closest('[data-jump]'); if (jp) { e.preventDefault(); document.getElementById(jp.dataset.jump)?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); return; }
    const cl = e.target.closest('[data-cal]'); if (cl) { calSheet(); return; }
    const c1 = e.target.closest('[data-cal1]'); if (c1) { calOneSheet(get(c1.dataset.cal1)); return; }
    const lf = e.target.closest('[data-lip],[data-lst],[data-lty],[data-lre],[data-lreset],[data-lmore]');
    if (lf) {
      const L = S.lib; const d = lf.dataset;
      if ('lip' in d) L.ip = d.lip; if ('lst' in d) L.st = d.lst; if ('lty' in d) L.ty = d.lty; if ('lre' in d) L.re = !L.re;
      if ('lreset' in d) Object.assign(L, { ip: '', st: '', ty: '', re: false });
      L.n = 'lmore' in d ? L.n + 24 : 24; render(false, true); return;
    }
    const cv = e.target.closest('[data-cview]'); if (cv) { S.cview = cv.dataset.cview; persist('cview'); render(false, true); return; }
    const so = e.target.closest('[data-csort]');
    if (so) { S.csort = so.dataset.csort; render(false, true); return; }
    const rp = e.target.closest('[data-reply]');
    if (rp) { if (needMember()) return; const f = $('.composer'); f.dataset.reply = rp.dataset.reply; const box = f.querySelector('.replying'); box.hidden = false; box.innerHTML = `답글 쓰는 중 <button type="button" class="btn btn-text sm" data-noreply>취소</button>`; f.querySelector('textarea').focus(); return; }
    if (e.target.closest('[data-noreply]')) { const f = $('.composer'); delete f.dataset.reply; f.querySelector('.replying').hidden = true; return; }
    const pr = e.target.closest('[data-preport]'); if (pr) { reportSheet('post', pr.dataset.preport); return; }
    const cr = e.target.closest('[data-creport]'); if (cr) { reportSheet('comment', cr.dataset.creport); return; }
    const fl = e.target.closest('[data-flair]'); if (fl) { S.draft.flair = fl.dataset.flair; const bd = $('.compose textarea[name="body"]'); const TPL = { '정품 확인': '산 곳:\n상자 홀로그램·스티커:\n받침대 각인:\n의심되는 부분:', '질문': '상품:\n궁금한 점:\n해 본 것:' }; if (bd && !bd.value.trim() && TPL[fl.dataset.flair]) bd.value = TPL[fl.dataset.flair]; document.querySelectorAll('[data-flair]').forEach((b) => b.setAttribute('aria-pressed', String(b === fl))); return; }
    const tg = e.target.closest('[data-tag]');
    if (tg) { const t = tg.dataset.tag, i = S.draft.tags.indexOf(t); if (i >= 0) S.draft.tags.splice(i, 1); else if (S.draft.tags.length < 4) S.draft.tags.push(t); tg.setAttribute('aria-pressed', String(i < 0)); return; }
  });
  document.addEventListener('submit', (e) => {
    const cf = e.target.closest('[data-cform]');
    if (cf) { e.preventDefault(); if (needMember()) return; const t = cf.t.value.trim(); if (!t) return; submitComment(cf.dataset.cform, t, cf.dataset.reply != null ? +cf.dataset.reply : null); return; }
    const pf = e.target.closest('[data-compose]');
    if (pf) {
      e.preventDefault(); if (needMember()) return;
      const d = S.draft, ip = ipById.get(pf.ip.value), title = pf.title.value.trim();
      if (!title || !d.tags.length) { toast(!title ? '제목을 적어 주세요' : '사진 속 피규어를 하나 이상 골라 주세요'); return; }
      const id = 'my' + Date.now();
      S.myPosts.unshift({ id, mine: true, status: 'review', ip: ip.id, ipName: ip.name, flair: d.flair, title, body: pf.body.value.trim(), photos: d.tags.map((t) => get(t)?.images[0]).filter(Boolean), tags: d.tags.slice(), mature: pf.mature.checked, ratio: 1, likes: 0, ago: 0, author: '나' });
      persist('myPosts'); S.draft = null; location.hash = `#/c/p/${id}`; toast('올렸어요. 사진 글은 확인한 뒤 공개돼요');
    }
  });
  document.addEventListener('change', (e) => { if (e.target.name === 'ip' && S.draft) S.draft.ip = e.target.value; if (e.target.matches('[data-lsort]')) { S.lib.sort = e.target.value; S.lib.n = 24; render(false, true); } });

  // ---------- router with scroll restoration ----------
  const scrollMem = {};
  let current = null, pendingVT = null, navBack = false;
  const route = () => location.hash.replace(/^#/, '') || '/';
  function view(r) {
    if (r.startsWith('/p/')) return detail(r.slice(3));
    if (r.startsWith('/ip/')) return ipHub(r.slice(4));
    if (r.startsWith('/c/p/')) return post(r.slice(5));
    if (r.startsWith('/c/ch/')) return channel(r.slice(6));
    if (r === '/c/ch') return community('ch');
    if (r === '/c/fav') return community('fav');
    if (r.startsWith('/c/new')) return compose(r);
    if (r === '/c') return community('latest');
    if (r === '/schedule') return schedule();
    if (r === '/popular') return popular();
    if (r === '/saved') return saved();
    if (r === '/me') return me();
    if (r.startsWith('/library')) return library(r.split('?')[1]);
    if (r === '/all') return discover(true);
    return discover(false);
  }
  function render(isBack, keepScroll) {
    const r = route();
    const y0 = window.scrollY;
    const paint = () => { app.innerHTML = view(r); wire(); window.scrollTo(0, keepScroll ? y0 : isBack ? scrollMem[r] || 0 : 0); };
    if (current !== null && !keepScroll) scrollMem[current] = window.scrollY;
    current = r;
    if (document.startViewTransition && pendingVT) {
      const id = pendingVT; pendingVT = null;
      const from = document.querySelector(`[data-vt="${CSS.escape(id)}"]`);
      if (from) from.style.viewTransitionName = 'prod';
      const t = document.startViewTransition(() => { paint(); const to = document.querySelector(`[data-vt="${CSS.escape(id)}"]`); if (to) to.style.viewTransitionName = 'prod'; });
      t.finished.finally(() => document.querySelectorAll('[data-vt]').forEach((e) => (e.style.viewTransitionName = '')));
    } else paint();
  }
  window.addEventListener('popstate', () => { navBack = true; });
  window.addEventListener('hashchange', () => { const b = navBack; navBack = false; render(b); });

  let lastY = 0;
  window.addEventListener('scroll', () => {
    const y = window.scrollY, h = $('#hdr');
    if (h && Math.abs(y - lastY) > 6) { h.dataset.hidden = String(y > lastY && y > 120); lastY = y; }
  }, { passive: true });

  // ---------- interactions ----------
  function toast(msg, undo) {
    let t = $('.toast'); if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button data-undo>되돌리기</button>' : ''}`; t._undo = undo;
    t.classList.add('on'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), undo ? 10000 : 2400);
  }
  function fly(fromImg) {
    const target = $('#nav-saved');
    if (!fromImg || !target || !fromImg.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const a = fromImg.getBoundingClientRect(), b = target.getBoundingClientRect();
    const f = document.createElement('img'); f.src = fromImg.currentSrc || fromImg.src; f.className = 'fly'; f.referrerPolicy = 'no-referrer';
    Object.assign(f.style, { left: a.left + 'px', top: a.top + 'px', width: a.width + 'px', height: a.height + 'px' });
    document.body.appendChild(f);
    f.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${b.left + b.width / 2 - a.left - a.width / 2}px, ${b.top + b.height / 2 - a.top - a.height / 2}px) scale(0.12)`, opacity: 0.6 }], { duration: 550, easing: 'cubic-bezier(.5,0,.2,1)' }).finished.then(() => f.remove());
  }
  function wire() {
    lastY = window.scrollY;
    const track = $('#expo');
    if (track) {
      const items = [...track.children], dots = [...document.querySelectorAll('.expo-pager i')], news = [...document.querySelectorAll('[data-expo]')];
      const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.intersectionRatio > 0.6) { const i = items.indexOf(e.target); dots.forEach((d, j) => d.classList.toggle('on', i === j)); news.forEach((n, j) => n.classList.toggle('on', i === j)); } }), { root: track, threshold: [0.6] });
      items.forEach((it) => io.observe(it));
      news.forEach((n) => n.addEventListener('click', () => track.scrollTo({ left: items[+n.dataset.expo].offsetLeft - items[0].offsetLeft, behavior: 'smooth' })));
    }
    const gal = $('#gal');
    if (gal) {
      const thumbs = [...document.querySelectorAll('[data-thumb]')];
      gal.addEventListener('scroll', () => { const i = Math.round(gal.scrollLeft / gal.clientWidth); const c = $('#galc'); if (c) c.innerHTML = `${icon('images', 16)} ${i + 1} / ${gal.children.length}`; thumbs.forEach((t, j) => t.setAttribute('aria-current', String(i === j))); }, { passive: true });
      thumbs.forEach((t) => t.addEventListener('click', () => gal.scrollTo({ left: +t.dataset.thumb * gal.clientWidth, behavior: 'smooth' })));
      gal.addEventListener('click', () => {
        const v = document.createElement('div'); v.className = 'viewer';
        v.innerHTML = [...gal.children].map((i) => `<img src="${i.src}" referrerpolicy="no-referrer" alt="">`).join('') + '<button class="btn btn-secondary">닫기</button>';
        document.body.appendChild(v); v.scrollLeft = (gal.scrollLeft / gal.clientWidth) * innerWidth;
        v.querySelector('button').onclick = () => v.remove();
      });
    }
  }
  function updateCount() {
    const n = savedCount(), host = $('#nav-saved > span'); if (!host) return;
    let c = host.querySelector('.nav-count');
    if (!n) { c?.remove(); return; }
    if (!c) { host.insertAdjacentHTML('beforeend', '<b class="nav-count num"></b>'); c = host.querySelector('.nav-count'); }
    c.textContent = n; c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump');
  }
  function persist(...ks) { ks.forEach((k) => store.set(k, S[k])); }
  // "Why this card": facts from the shop data, the rule that picked it, the source, and feedback with a clear unit.
  function whySheet(id) {
    const p = get(id); if (!p) return;
    const ip = ipOf(p), st = source(p);
    const facts = [
      ['상태', preorderOpen(p) ? '예약 접수 중 (판매처 표기)' : p.saleKind === 'RERELEASE' ? '재판 (판매처 표기)' : releaseText(p)],
      p.opened ? ['예약 접수 시작', `${md(p.opened)} (판매처 기록)`] : null,
      ['발매', `${releaseText(p)} · ${p.prec === 'day' ? '일 단위 확정' : '월까지만 확정'}`],
      ['판매처', st ? `${st}${p.offers.length > 1 ? ` 외 ${p.offers.length - 1}곳` : ''}` : '없음'],
      ['작품', ip || '오리지널(작품 연결 없음)'],
    ].filter(Boolean);
    const rule = { preorder: '최근 14일 안에 예약이 열린 상품', rerelease: '재판이 확정된 상품', dated: '발매일이 일 단위로 확정된 상품' }[p.reason] || '발매 예정 상품';
    const s = document.createElement('div'); s.className = 'sheet';
    s.innerHTML = `<div role="dialog" aria-modal="true" aria-label="이 카드가 보이는 이유" class="why-sheet">
      <b>이 카드가 보이는 이유</b>
      <p class="why-rule">${icon('spark', 16)}<span>${rule}이고 사진이 ${p.images.length}장 있어요. 같은 작품은 한 화면에 2장까지만 보여요.<br><small>지금은 규칙으로 골랐어요. AI가 고르면 여기에 "AI 선정"과 근거 출처가 함께 나와요.</small></span></p>
      <dl class="facts">${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
      ${p.offers[0]?.url ? `<a class="btn btn-secondary" href="${esc(p.offers[0].url)}" target="_blank" rel="noopener sponsored">${icon('external', 16)}출처 원문 보기 (제휴 링크)</a>` : ''}
      <div class="fb">
        ${ip ? `<button data-fb="ip">${icon('eye-off', 18)}<span>${esc(ip)} 덜 보기</span></button>` : ''}
        ${st ? `<button data-fb="store">${icon('store', 18)}<span>${esc(st)} 출처 덜 보기</span></button>` : ''}
        <button data-fb="hide">${icon('close', 18)}<span>이 카드 관심 없음</span></button>
        <button data-fb="report">${icon('flag', 18)}<span>정보가 틀렸어요</span></button>
      </div>
      <button class="btn btn-text" data-close>닫기</button></div>`;
    s.addEventListener('click', (e) => {
      if (e.target === s || e.target.closest('[data-close]')) { s.remove(); return; }
      const fb = e.target.closest('[data-fb]'); if (!fb) return;
      const kind = fb.dataset.fb; s.remove();
      if (kind === 'ip') { S.mutedIp[ip] = Date.now(); persist('mutedIp'); toast(`${ip}는 덜 보여 드릴게요`, () => { delete S.mutedIp[ip]; persist('mutedIp'); }); }
      if (kind === 'store') { S.mutedStore[st] = Date.now(); persist('mutedStore'); toast(`${st} 출처는 덜 보여 드릴게요`, () => { delete S.mutedStore[st]; persist('mutedStore'); }); }
      if (kind === 'hide') { S.hidden[id] = Date.now(); persist('hidden'); toast('이 카드는 숨겼어요', () => { delete S.hidden[id]; persist('hidden'); }); }
      if (kind === 'report') { S.reports[id] = Date.now(); S.hidden[id] = Date.now(); persist('reports', 'hidden'); toast('알려 주셔서 고마워요. 확인할 때까지 숨겨 둘게요', () => { delete S.reports[id]; delete S.hidden[id]; persist('reports', 'hidden'); }); }
      render(false, true);
    });
    document.body.appendChild(s);
  }
  document.addEventListener('click', (e) => {
    const un = e.target.closest('[data-undo]');
    if (un) { const t = $('.toast'); t._undo?.(); t.classList.remove('on'); render(false, true); return; }
    const sv = e.target.closest('[data-save]');
    if (sv) {
      e.preventDefault(); e.stopPropagation();
      const id = sv.dataset.save, on = !S.saved[id];
      if (on) S.saved[id] = Date.now(); else delete S.saved[id];
      persist('saved');
      document.querySelectorAll(`[data-save="${CSS.escape(id)}"]`).forEach((b) => { b.setAttribute('aria-pressed', String(on)); const u = b.querySelector('use'); if (u) u.setAttribute('href', `assets/icons.svg#${on ? 'heart-fill' : 'heart'}`); b.classList.remove('pop'); void b.offsetWidth; if (on) b.classList.add('pop'); });
      if (on) { fly(sv.closest('.card, .detail, .row')?.querySelector('img')); toast(S.member ? '보관함에 담았어요 · 소식이 생기면 모아 드릴게요' : '이 기기 보관함에 담았어요'); }
      updateCount();
      return;
    }
    const wy = e.target.closest('[data-why]');
    if (wy) { e.preventDefault(); whySheet(wy.dataset.why); return; }
    const fl = e.target.closest('[data-follow]');
    if (fl) {
      e.preventDefault();
      if (!S.member) { sheet('작품 팔로우는 회원 기능이에요', '로그인하면 이 작품의 새 소식만 모아 볼 수 있어요. 저장은 로그인 없이도 이 기기에 돼요.'); return; }
      const n = fl.dataset.follow; if (S.follows[n]) delete S.follows[n]; else S.follows[n] = Date.now(); persist('follows');
      if (S.follows[n]) toast(`${n} 새 소식을 모아 드릴게요`);
      render(false, true);
      return;
    }
    const ch = e.target.closest('[data-char]');
    if (ch) { const id = route().slice(4); S.ipChar[id] = ch.dataset.char || undefined; render(false, true); return; }
    const go = e.target.closest('[data-go]');
    if (go && !e.metaKey && !e.ctrlKey) { pendingVT = go.dataset.go; return; }
    if (e.target.closest('[data-back]')) { history.length > 1 ? history.back() : (location.hash = '#/'); return; }
    if (e.target.closest('[data-offers]')) { $('#offers')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    if (e.target.closest('[data-open-desc]')) { $('#desc').classList.add('open'); e.target.closest('[data-open-desc]').remove(); return; }
    if (e.target.closest('[data-member]')) { S.member = !S.member; persist('member'); render(false, true); return; }
    if (e.target.closest('[data-unmute]')) { S.mutedIp = {}; S.mutedStore = {}; S.hidden = {}; persist('mutedIp', 'mutedStore', 'hidden'); render(false, true); return; }
    if (e.target.closest('[data-lastvisit]')) { S.lastVisit = new Date(NOW - 3 * 864e5).toISOString(); persist('lastVisit'); location.hash = '#/'; return; }
    if (e.target.closest('[data-reset]')) { KEYS.forEach((k) => localStorage.removeItem('pk.' + k)); location.hash = '#/'; location.reload(); }
  });
  function sheet(title, body) {
    const s = document.createElement('div'); s.className = 'sheet';
    s.innerHTML = `<div role="dialog" aria-modal="true"><b>${esc(title)}</b><p>${esc(body)}</p><button class="btn btn-primary" data-member-in>회원으로 보기(시제품)</button><button class="btn btn-text" data-close>닫기</button></div>`;
    s.addEventListener('click', (e) => { if (e.target === s || e.target.closest('[data-close]')) s.remove(); if (e.target.closest('[data-member-in]')) { s.remove(); S.member = true; persist('member'); render(false, true); } });
    document.body.appendChild(s);
  }
  history.scrollRestoration = 'manual';
  render(false);
})();
