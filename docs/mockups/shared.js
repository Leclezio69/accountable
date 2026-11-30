/* Shared by the three Accountable mockups: sample data in the shape docs/spec.md 2.9 describes,
   the formatting and totals rules from the spec, small chart builders and the screen switcher.
   Every figure on the mockups is worked out from this data. */
(function () {
  'use strict';

  // The mockups are dated to the day the spec was written, so the screenshots don't change.
  const TODAY = new Date(2026, 10, 29);
  const DAY = 86400000;
  const day = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const at = (s, hm) => { const t = day(s); const [h, mi] = hm.split(':').map(Number); t.setHours(h, mi); return t; };

  const STAGES = [
    { key: 'new', name: 'New', prob: 10, color: '#06D6A0', tint: '#D7F8F0' },
    { key: 'qualified', name: 'Qualified', prob: 25, color: '#FFC145', tint: '#FFF5E1' },
    { key: 'proposal', name: 'Proposal', prob: 50, color: '#F78C6B', tint: '#FEEDE7' },
    { key: 'negotiation', name: 'Negotiation', prob: 75, color: '#118AB2', tint: '#D9ECF3' },
    { key: 'won', name: 'Won', prob: 100, color: '#073B4C', tint: '#073B4C' },
    { key: 'lost', name: 'Lost', prob: 0, color: '#CDD8DB', tint: '#CDD8DB' },
  ];
  const STAGE = Object.fromEntries(STAGES.map(s => [s.key, s]));
  const OPEN = ['new', 'qualified', 'proposal', 'negotiation'];
  const RANK = { new: 0, qualified: 1, proposal: 2, negotiation: 3, won: 4 };

  // Name, organization, main contact, stage, value, probability (null for the stage's usual figure),
  // close date, furthest stage reached (null when it's the current stage). Listed in board order.
  const DEALS = [
    ['Fleet tracking pilot', 'Harborline Freight', 'Marcus Bell', 'new', 18000, null, '2027-02-12'],
    ['Newsroom CMS migration', 'Kestrel Media', 'Theo Nakamura', 'new', 64000, null, '2027-03-20'],
    ['Front desk software', 'Mesa Verde Dental', 'Priya Raman', 'new', 9500, null, '2027-01-20'],
    ['Data warehouse review', 'Larkspur Financial', 'Owen Fitzgerald', 'new', 42000, null, '2027-03-05'],
    ['Loyalty app discovery', 'Old Mill Bakery Co.', 'Hannah Cole', 'new', 7500, null, '2027-01-08'],
    ['Campus Wi-Fi audit', 'Northfield Academy', 'Gloria Mendes', 'new', 12000, null, '2027-02-26'],

    ['Warehouse scanning rollout', 'Brightpath Logistics', 'Dana Ortiz', 'qualified', 56000, null, '2027-01-15'],
    ['Member onboarding flow', 'Bluewater Credit Union', 'Ian McAllister', 'qualified', 31000, null, '2026-11-20'],
    ['Patient portal refresh', 'Cedar & Main Clinics', 'Lena Fischer', 'qualified', 38500, null, '2026-12-18'],
    ['Matter management setup', 'Pinecrest Legal Partners', 'Celia Brooks', 'qualified', 22500, 30, '2026-12-11'],
    ['Booking engine integration', 'Silverleaf Hotels', 'Rafael Ortega', 'qualified', 27000, null, '2027-01-29'],
    ['Shop floor dashboards', 'Ironbridge Manufacturing', 'Ruth Adeyemi', 'qualified', 19500, null, '2027-02-04', 'proposal'],

    ['Claims workflow automation', 'Larkspur Financial', 'Owen Fitzgerald', 'proposal', 118000, 40, '2027-01-25'],
    ['Route planning license', 'Harborline Freight', 'Marcus Bell', 'proposal', 74000, null, '2026-12-22'],
    ['Point of sale upgrade', 'Tallgrass Outfitters', 'Jordan Pike', 'proposal', 33500, null, '2026-11-13'],
    ['Analytics retainer 2027', 'Redwood Analytics', 'Simone Hart', 'proposal', 48000, null, '2026-12-15'],
    ['Project tracking suite', 'Quarry Lane Builders', 'Wes Harmon', 'proposal', 26000, null, '2027-01-12'],
    ['Guest Wi-Fi and analytics', 'Silverleaf Hotels', 'Rafael Ortega', 'proposal', 15500, null, '2026-12-30'],

    ['Fleet telematics, phase 2', 'Brightpath Logistics', 'Dana Ortiz', 'negotiation', 142000, null, '2026-12-10'],
    ['Inventory forecasting', 'Ironbridge Manufacturing', 'Ruth Adeyemi', 'negotiation', 88500, null, '2027-01-06'],
    ['Records digitization', 'Cedar & Main Clinics', 'Lena Fischer', 'negotiation', 61500, null, '2026-12-04'],
    ['Compliance reporting', 'Bluewater Credit Union', 'Ian McAllister', 'negotiation', 52000, null, '2026-12-17'],
    ['Learning platform renewal', 'Northfield Academy', 'Gloria Mendes', 'negotiation', 24000, null, '2026-11-24'],

    ['Analytics onboarding', 'Redwood Analytics', 'Simone Hart', 'won', 31500, null, '2026-11-29'],
    ['Predictive maintenance', 'Ironbridge Manufacturing', 'Ruth Adeyemi', 'won', 104000, null, '2026-10-28'],
    ['Fraud alerts', 'Bluewater Credit Union', 'Ian McAllister', 'won', 72000, null, '2026-09-23'],
    ['Ecommerce storefront', 'Tallgrass Outfitters', 'Jordan Pike', 'won', 29000, null, '2026-08-19'],
    ['Bid estimating tool', 'Quarry Lane Builders', 'Wes Harmon', 'won', 37500, null, '2026-08-06'],
    ['Room service ordering', 'Silverleaf Hotels', 'Rafael Ortega', 'won', 18000, null, '2026-06-25'],
    ['Telehealth module', 'Cedar & Main Clinics', 'Lena Fischer', 'won', 54000, null, '2026-05-14'],
    ['Ledger migration', 'Larkspur Financial', 'Owen Fitzgerald', 'won', 96000, null, '2026-03-27'],
    ['Scheduling system', 'Mesa Verde Dental', 'Priya Raman', 'won', 12500, null, '2026-03-09'],
    ['Website rebuild', 'Kestrel Media', 'Theo Nakamura', 'won', 21500, null, '2026-02-11'],
    ['Dispatch board', 'Brightpath Logistics', 'Dana Ortiz', 'won', 46000, null, '2025-12-16'],

    ['Brand refresh', 'Tallgrass Outfitters', 'Jordan Pike', 'lost', 11000, null, '2026-11-18', 'qualified'],
    ['Energy monitoring', 'Ironbridge Manufacturing', 'Ruth Adeyemi', 'lost', 41000, null, '2026-10-14', 'new'],
    ['Ad sales platform', 'Kestrel Media', 'Theo Nakamura', 'lost', 58000, null, '2026-09-30', 'proposal'],
    ['Alumni giving site', 'Northfield Academy', 'Gloria Mendes', 'lost', 16000, null, '2026-07-15', 'negotiation'],
    ['Fleet fuel cards', 'Harborline Freight', 'Marcus Bell', 'lost', 23000, null, '2026-06-03', 'qualified'],
    ['Kiosk ordering', 'Old Mill Bakery Co.', 'Hannah Cole', 'lost', 8500, null, '2026-04-10', 'proposal'],
  ].map(([name, org, contact, stage, value, prob, close, furthest], i) => ({
    id: i + 1, name, org, contact, stage, value,
    prob: prob ?? STAGE[stage].prob,
    close: day(close),
    furthest: furthest || stage,
  }));

  // Open follow-ups: description, what it's on, its name, due date.
  const FOLLOW_UPS = [
    ['Check Jordan has the point of sale proposal', 'deal', 'Point of sale upgrade', '2026-11-20'],
    ['Send the revised quote for the scanning rollout', 'deal', 'Warehouse scanning rollout', '2026-11-24'],
    ['Call Ian about the onboarding timeline', 'contact', 'Ian McAllister', '2026-11-26'],
    ['Book the renewal review with Gloria', 'deal', 'Learning platform renewal', '2026-11-27'],
    ['Confirm the contract changes with Dana', 'deal', 'Fleet telematics, phase 2', '2026-11-29'],
    ['Ask Lena how the records pilot went', 'contact', 'Lena Fischer', '2026-11-29'],
    ['Share a sample compliance report', 'deal', 'Compliance reporting', '2026-12-01'],
    ['Intro call with Theo and his CTO', 'contact', 'Theo Nakamura', '2026-12-02'],
    ['Send Simone the retail case study', 'deal', 'Analytics retainer 2027', '2026-12-03'],
    ['Demo the booking engine to Rafael', 'deal', 'Booking engine integration', '2026-12-04'],
    ['Check budget timing with Owen', 'deal', 'Claims workflow automation', '2026-12-05'],
    ['Quarterly check-in with Priya', 'contact', 'Priya Raman', '2026-12-14'],
    ['Plan the phase 2 kickoff with Ruth', 'deal', 'Inventory forecasting', '2027-01-04'],
  ].map(([text, kind, on, due], i) => ({ id: i + 1, text, kind, on, due: day(due) }));

  // The 15 newest timeline entries: type, description, what it's on, its name, when.
  const ACTIVITY = [
    ['stage', 'Moved from Negotiation to Won', 'deal', 'Analytics onboarding', '2026-11-29', '10:42'],
    ['customer', 'Became a customer when Analytics onboarding was won', 'contact', 'Simone Hart', '2026-11-29', '10:42'],
    ['call', 'Walked Dana through the phase 2 contract changes', 'deal', 'Fleet telematics, phase 2', '2026-11-29', '09:15'],
    ['email', 'Sent Rafael the integration scope and timeline', 'deal', 'Booking engine integration', '2026-11-28', '16:30'],
    ['stage', 'Moved from Qualified to Proposal', 'deal', 'Guest Wi-Fi and analytics', '2026-11-28', '14:05'],
    ['note', 'Owen expects the budget to be approved at the Dec 9 board meeting', 'deal', 'Claims workflow automation', '2026-11-27', '11:20'],
    ['call', 'Ruth wants forecasting live before the January stock count', 'deal', 'Inventory forecasting', '2026-11-26', '15:45'],
    ['email', 'Sent Lena the summary of the records pilot', 'contact', 'Lena Fischer', '2026-11-25', '10:10'],
    ['stage', 'Moved from Proposal to Negotiation', 'deal', 'Compliance reporting', '2026-11-24', '13:30'],
    ['note', 'Met Hannah at the regional trade show. She wants a loyalty app', 'contact', 'Hannah Cole', '2026-11-24', '09:00'],
    ['call', 'Ian asked for a shorter onboarding timeline before he signs off', 'deal', 'Member onboarding flow', '2026-11-20', '16:15'],
    ['stage', 'Moved from Qualified to Lost', 'deal', 'Brand refresh', '2026-11-18', '11:00'],
    ['email', 'Sent Celia the price breakdown for matter management', 'deal', 'Matter management setup', '2026-11-17', '14:40'],
    ['call', 'First call with Theo about the newsroom CMS', 'contact', 'Theo Nakamura', '2026-11-16', '10:30'],
    ['note', 'Jordan is waiting on the store managers before picking a date', 'deal', 'Point of sale upgrade', '2026-11-13', '15:20'],
  ].map(([type, text, kind, on, d, t], i) => ({ id: i + 1, type, text, kind, on, when: at(d, t) }));

  // Formatting, US style (UI-2).
  const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  const usdShort = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 1 });
  const dateFmt = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  const timeFmt = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' });
  const longFmt = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  const monthFmt = new Intl.DateTimeFormat('en-US', { month: 'short' });
  const monthYearFmt = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' });
  const fmt = {
    money: n => usd.format(n),
    moneyShort: n => usdShort.format(n),
    date: d => dateFmt.format(d),
    dateTime: d => `${dateFmt.format(d)}, ${timeFmt.format(d)}`,
    long: d => longFmt.format(d),
    month: d => monthFmt.format(d),
    monthYear: d => monthYearFmt.format(d),
    plural: (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`,
  };

  // The rules from the spec.
  const sum = (list, f) => list.reduce((t, x) => t + f(x), 0);
  const isOpen = d => OPEN.includes(d.stage);
  const isLate = d => isOpen(d) && d.close < TODAY; // DEAL-3
  const totalValue = list => sum(list, d => d.value);
  const totalExpected = list => Math.floor((sum(list, d => d.value * d.prob) + 50) / 100); // DEAL-4
  const sameMonth = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();
  const daysFrom = d => Math.round((d - TODAY) / DAY);

  const months = Array.from({ length: 12 }, (_, i) => new Date(TODAY.getFullYear(), TODAY.getMonth() - 11 + i, 1));
  const wonByMonth = months.map(m => {
    const won = DEALS.filter(d => d.stage === 'won' && sameMonth(d.close, m));
    return { month: m, value: totalValue(won), count: won.length };
  });

  const openDeals = DEALS.filter(isOpen);
  const thisMonth = wonByMonth[11];
  const lastMonth = wonByMonth[10];
  const overdue = FOLLOW_UPS.filter(f => daysFrom(f.due) < 0);
  const dueToday = FOLLOW_UPS.filter(f => daysFrom(f.due) === 0);

  const boardFrom = new Date(TODAY.getFullYear(), TODAY.getMonth(), TODAY.getDate() - 90);
  const columns = STAGES.map(stage => {
    const all = DEALS.filter(d => d.stage === stage.key);
    const deals = OPEN.includes(stage.key) ? all : all.filter(d => d.close >= boardFrom); // PIPE-1
    return { stage, deals, count: deals.length, value: totalValue(deals), expected: totalExpected(deals) };
  });

  const byStage = OPEN.map(key => columns.find(c => c.stage.key === key));

  const funnel = ['new', 'qualified', 'proposal', 'negotiation', 'won'].map(key => {
    const reached = DEALS.filter(d => RANK[d.furthest] >= RANK[key]); // STG-6
    return { stage: STAGE[key], value: totalValue(reached), count: reached.length };
  });
  funnel.forEach(f => { f.share = Math.round(f.value / funnel[0].value * 100); });

  const followUpGroups = [
    ['Overdue', FOLLOW_UPS.filter(f => daysFrom(f.due) < 0)],
    ['Today', FOLLOW_UPS.filter(f => daysFrom(f.due) === 0)],
    ['Next 7 days', FOLLOW_UPS.filter(f => daysFrom(f.due) > 0 && daysFrom(f.due) <= 7)],
    ['Later', FOLLOW_UPS.filter(f => daysFrom(f.due) > 7)],
  ].filter(([, items]) => items.length);

  const figures = {
    openValue: totalValue(openDeals),
    openExpected: totalExpected(openDeals),
    openCount: openDeals.length,
    wonValue: thisMonth.value,
    wonCount: thisMonth.count,
    lastMonthValue: lastMonth.value,
    overdue: overdue.length,
    dueToday: dueToday.length,
  };

  // Icons, drawn after Lucide's.
  const ICONS = {
    dashboard: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
    building: '<path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z"/><path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2"/><path d="M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2"/><path d="M10 6h4M10 10h4M10 14h4M10 18h4"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
    briefcase: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
    pipeline: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M8 7v7M12 7v4M16 7v9"/>',
    note: '<path d="M15.5 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V8.5Z"/><path d="M15 3v6h6"/>',
    call: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
    email: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
    stage: '<path d="m16 3 4 4-4 4M20 7H4M8 21l-4-4 4-4M4 17h16"/>',
    customer: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="m16 11 2 2 4-4"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    plus: '<path d="M5 12h14M12 5v14"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  };
  const icon = (name, cls = '') => `<svg class="icon ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;

  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const ui = {
    icon,
    esc,
    brand: () => `<a class="brand" href="#dashboard"><span class="brand-mark">${icon('check')}</span>Accountable</a>`,
    nav: () => [
      ['dashboard', 'Dashboard', 'dashboard'],
      ['organizations', 'Organizations', 'building'],
      ['contacts', 'Contacts', 'users'],
      ['deals', 'Deals', 'briefcase'],
      ['pipeline', 'Pipeline', 'pipeline'],
    ].map(([key, label, ic]) => {
      const live = key === 'dashboard' || key === 'pipeline';
      return `<a class="nav-item" href="#${live ? key : ''}" ${live ? `data-nav="${key}"` : 'data-inert'}>${icon(ic)}<span>${label}</span></a>`;
    }).join(''),
    stageBadge: key => `<span class="badge badge--${key}">${OPEN.includes(key) ? '<span class="dot"></span>' : ''}${STAGE[key].name}</span>`,
    late: () => `<span class="late">${icon('clock')}Late</span>`,
    initials: name => name.split(' ').map(w => w[0]).join('').slice(0, 2),
    followUps: () => followUpGroups.map(([title, items]) => `
      <section class="fu-group">
        <h3 class="fu-title">${title === 'Overdue' ? icon('clock') : ''}${title}<span class="fu-count num">${items.length}</span></h3>
        <ul class="fu-list">${items.map(f => {
          const late = daysFrom(f.due) < 0;
          return `<li class="fu-item${late ? ' is-overdue' : ''}">
            <input type="checkbox" id="fu-${f.id}" aria-label="Mark done: ${esc(f.text)}">
            <div><label class="fu-text" for="fu-${f.id}">${esc(f.text)}</label>
            <span class="fu-on">${f.kind === 'deal' ? 'on' : 'with'} <a href="#" data-inert>${esc(f.on)}</a></span></div>
            <span class="fu-due num">${late ? icon('clock') : ''}${fmt.date(f.due)}</span>
          </li>`;
        }).join('')}</ul>
      </section>`).join(''),
    activity: (limit = ACTIVITY.length) => `<ol class="act-list">${ACTIVITY.slice(0, limit).map(a => `
      <li class="act-item" data-type="${a.type}">
        <span class="act-icon">${icon(a.type)}</span>
        <div><span class="act-text">${esc(a.text)}</span>
        <span class="act-meta"><span class="act-on">${a.kind === 'deal' ? 'on' : 'with'} <a href="#" data-inert>${esc(a.on)}</a></span>, <span class="num">${fmt.dateTime(a.when)}</span></span></div>
      </li>`).join('')}</ol>`,
  };

  // Chart builders. Each takes a container and draws to its current width.
  function scale(max, integer) {
    if (max <= 0) return { max: 1, step: 1 };
    const raw = max / 4;
    const exp = 10 ** Math.floor(Math.log10(raw));
    const f = raw / exp;
    let step = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * exp;
    if (integer) step = Math.max(1, Math.round(step));
    return { max: Math.ceil(max / step) * step, step };
  }

  function lineChart(el, o) {
    const W = el.clientWidth, H = o.height;
    const pad = { t: 14, r: o.padRight ?? 56, b: 26, l: 52 };
    const n = o.points.length, iw = W - pad.l - pad.r, ih = H - pad.t - pad.b;
    const { max, step } = scale(Math.max(...o.points.map(p => p.v)));
    const x = i => pad.l + i * iw / (n - 1);
    const y = v => pad.t + ih - v / max * ih;
    let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(o.label)}">`;
    for (let t = 0; t <= max; t += step) {
      s += `<line class="grid" x1="${pad.l}" x2="${W - pad.r + 8}" y1="${y(t)}" y2="${y(t)}"/>`;
      s += `<text class="tick" x="${pad.l - 10}" y="${y(t)}" dy="0.32em" text-anchor="end">${o.yFormat(t)}</text>`;
    }
    o.points.forEach((p, i) => { s += `<text class="tick" x="${x(i)}" y="${H - 6}" text-anchor="middle">${p.x}</text>`; });
    const line = o.points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join('');
    if (o.area) s += `<path d="${line}L${x(n - 1)},${y(0)}L${x(0)},${y(0)}Z" fill="${o.area}" fill-opacity="${o.areaOpacity ?? 0.1}"/>`;
    s += `<path d="${line}" fill="none" stroke="${o.color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
    if (o.dots === 'all') o.points.forEach((p, i) => { s += `<circle cx="${x(i)}" cy="${y(p.v)}" r="4" fill="${o.color}" stroke="#fff" stroke-width="2"/>`; });
    const last = o.points[n - 1];
    s += `<circle cx="${x(n - 1)}" cy="${y(last.v)}" r="5" fill="${o.color}" stroke="#fff" stroke-width="2"/>`;
    if (o.endLabel) s += `<text class="end-label" x="${x(n - 1) + 12}" y="${y(last.v)}" dy="0.32em">${o.endLabel(last.v)}</text>`;
    o.points.forEach((p, i) => {
      const bw = iw / (n - 1);
      s += `<g class="band" data-tip="${esc(p.tip)}"><rect x="${x(i) - bw / 2}" y="${pad.t}" width="${bw}" height="${ih}" fill="transparent"/>`;
      s += `<line class="cross" x1="${x(i)}" x2="${x(i)}" y1="${pad.t}" y2="${pad.t + ih}"/>`;
      s += `<circle class="hover-dot" cx="${x(i)}" cy="${y(p.v)}" r="5" fill="${o.color}" stroke="#fff" stroke-width="2"/></g>`;
    });
    el.innerHTML = s + '</svg>';
  }

  function columnChart(el, o) {
    const W = el.clientWidth, H = o.height;
    const pad = { t: 14, r: 8, b: 26, l: o.padLeft ?? 32 };
    const n = o.points.length, iw = W - pad.l - pad.r, ih = H - pad.t - pad.b;
    const { max, step } = scale(Math.max(...o.points.map(p => p.v)), o.integer);
    const band = iw / n, bw = Math.min(o.maxWidth ?? 24, band * 0.62);
    const y = v => pad.t + ih - v / max * ih;
    let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(o.label)}">`;
    for (let t = 0; t <= max; t += step) {
      s += `<line class="grid" x1="${pad.l}" x2="${W - pad.r}" y1="${y(t)}" y2="${y(t)}"/>`;
      s += `<text class="tick" x="${pad.l - 10}" y="${y(t)}" dy="0.32em" text-anchor="end">${o.yFormat(t)}</text>`;
    }
    o.points.forEach((p, i) => {
      const cx = pad.l + band * i + band / 2, x0 = cx - bw / 2, y0 = y(0), yt = y(p.v);
      const color = p.color || o.color;
      s += `<g class="band" data-tip="${esc(p.tip)}"><rect class="hover-bar" x="${pad.l + band * i}" y="${pad.t}" width="${band}" height="${ih}" rx="6"/>`;
      if (p.v > 0) {
        const r = Math.min(4, y0 - yt, bw / 2);
        s += `<path d="M${x0},${y0}V${yt + r}Q${x0},${yt} ${x0 + r},${yt}H${x0 + bw - r}Q${x0 + bw},${yt} ${x0 + bw},${yt + r}V${y0}Z" fill="${color}"/>`;
        if (o.valueLabel) s += `<text class="end-label" x="${cx}" y="${yt - 6}" text-anchor="middle">${o.valueLabel(p.v)}</text>`;
      }
      s += `<text class="tick" x="${cx}" y="${H - 6}" text-anchor="middle">${p.x}</text></g>`;
    });
    el.innerHTML = s + '</svg>';
  }

  // Revenue and deals won, month by month, in the shape the chart builders take.
  const revenuePoints = wonByMonth.map(m => ({
    x: fmt.month(m.month), v: m.value,
    tip: `${fmt.monthYear(m.month)}: ${fmt.money(m.value)} won from ${fmt.plural(m.count, 'deal')}`,
  }));
  const wonPoints = wonByMonth.map(m => ({
    x: fmt.month(m.month), v: m.count,
    tip: `${fmt.monthYear(m.month)}: ${fmt.plural(m.count, 'deal')} won, worth ${fmt.money(m.value)}`,
  }));

  // Tooltip for anything with data-tip.
  function startTips() {
    const tip = document.createElement('div');
    tip.className = 'tip';
    tip.hidden = true;
    tip.setAttribute('role', 'tooltip');
    document.body.append(tip);
    const place = (x, y) => {
      const r = tip.getBoundingClientRect();
      tip.style.left = `${Math.min(x + 14, innerWidth - r.width - 8)}px`;
      tip.style.top = `${Math.max(8, y - r.height - 12)}px`;
    };
    document.addEventListener('mouseover', e => {
      const t = e.target.closest('[data-tip]');
      if (!t) { tip.hidden = true; return; }
      tip.textContent = t.dataset.tip;
      tip.hidden = false;
      place(e.clientX, e.clientY);
    });
    document.addEventListener('mousemove', e => { if (!tip.hidden) place(e.clientX, e.clientY); });
    document.addEventListener('focusin', e => {
      const t = e.target.closest('[data-tip]');
      if (!t) { tip.hidden = true; return; }
      const r = t.getBoundingClientRect();
      tip.textContent = t.dataset.tip;
      tip.hidden = false;
      place(r.left + r.width / 2, r.top);
    });
  }

  // Shows the dashboard or the pipeline from the address (#dashboard or #pipeline).
  function startScreens(render) {
    const show = () => {
      const key = location.hash === '#pipeline' ? 'pipeline' : 'dashboard';
      document.querySelectorAll('section[data-screen]').forEach(s => { s.hidden = s.dataset.screen !== key; });
      document.querySelectorAll('[data-nav]').forEach(a => {
        if (a.dataset.nav === key) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
      });
      render(key);
      document.documentElement.dataset.shown = key; // lets the screenshot script know the screen is drawn
    };
    document.addEventListener('click', e => { if (e.target.closest('[data-inert]')) e.preventDefault(); });
    addEventListener('hashchange', show);
    let timer;
    addEventListener('resize', () => { clearTimeout(timer); timer = setTimeout(show, 120); });
    startTips();
    document.fonts.ready.then(show);
  }

  window.MOCK = {
    TODAY, STAGES, STAGE, OPEN, DEALS, FOLLOW_UPS, ACTIVITY,
    fmt, isLate, totalValue, totalExpected, figures, columns, byStage, funnel, wonByMonth,
    revenuePoints, wonPoints, ui, lineChart, columnChart, startScreens,
  };
})();
