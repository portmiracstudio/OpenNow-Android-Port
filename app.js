(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const fallback = window.FALLBACK_RATES;
  let rates = { ...fallback };
  let from = 'USD';
  let to = 'TRY';
  let displayedResult = 0;
  let conversionTimer;
  let animationFrame;
  let swapState = false;
  let history = readStorage('kur-history', []);
  if (!Array.isArray(history)) history = [];
  const names = new Intl.DisplayNames(['tr'], { type: 'currency' });
  const specialNames = { CNH:'Çin Yuanı (offshore)', FOK:'Faroe Adaları Kronu', GGP:'Guernsey Sterlini', IMP:'Man Adası Sterlini', JEP:'Jersey Sterlini', KID:'Kiribati Doları', TVD:'Tuvalu Doları', XCG:'Karayip Guldeni', ZWG:'Zimbabve Altını', ZWL:'Zimbabve Doları' };
  const regions = { EUR:'EU', GBP:'GB', USD:'US', XAF:'CM', XCD:'AG', XCG:'CW', XDR:'UN', XOF:'SN', XPF:'PF', ANG:'CW', AWG:'AW', BAM:'BA', BBD:'BB', BGN:'BG', BHD:'BH', BIF:'BI', BMD:'BM', BND:'BN', BOB:'BO', BWP:'BW', BYN:'BY', BZD:'BZ', CDF:'CD', CHF:'CH', CLF:'CL', CNH:'CN', CNY:'CN', CUP:'CU', CVE:'CV', CZK:'CZ', DKK:'DK', DOP:'DO', DZD:'DZ', EGP:'EG', ERN:'ER', FJD:'FJ', FKP:'FK', FOK:'FO', GGP:'GG', GHS:'GH', GIP:'GI', GMD:'GM', GNF:'GN', GTQ:'GT', HKD:'HK', HRK:'HR', HUF:'HU', IDR:'ID', ILS:'IL', IMP:'IM', INR:'IN', IQD:'IQ', IRR:'IR', JEP:'JE', JMD:'JM', JOD:'JO', KES:'KE', KGS:'KG', KHR:'KH', KID:'KI', KMF:'KM', KWD:'KW', KYD:'KY', LAK:'LA', LBP:'LB', LKR:'LK', LRD:'LR', LSL:'LS', LYD:'LY', MAD:'MA', MDL:'MD', MGA:'MG', MKD:'MK', MMK:'MM', MNT:'MN', MOP:'MO', MRU:'MR', MUR:'MU', MVR:'MV', MWK:'MW', MZN:'MZ', NAD:'NA', NGN:'NG', NIO:'NI', NPR:'NP', OMR:'OM', PAB:'PA', PEN:'PE', PGK:'PG', PHP:'PH', PYG:'PY', QAR:'QA', RSD:'RS', RUB:'RU', RWF:'RW', SBD:'SB', SCR:'SC', SDG:'SD', SEK:'SE', SGD:'SG', SHP:'SH', SLE:'SL', SLL:'SL', SOS:'SO', SRD:'SR', SSP:'SS', STN:'ST', SYP:'SY', SZL:'SZ', THB:'TH', TJS:'TJ', TMT:'TM', TND:'TN', TOP:'TO', TTD:'TT', TVD:'TV', TWD:'TW', TZS:'TZ', UAH:'UA', UGX:'UG', UYU:'UY', UZS:'UZ', VES:'VE', VND:'VN', VUV:'VU', WST:'WS', YER:'YE', ZAR:'ZA', ZMW:'ZM', ZWG:'ZW', ZWL:'ZW' };
  const codes = Object.keys(fallback).sort((a,b) => a.localeCompare(b));
  const popular = ['USD','EUR','GBP','JPY'];
  const currencyName = code => specialNames[code] || names.of(code) || code;
  const flag = code => {
    const region = regions[code] || code.slice(0,2);
    return [...region].map(char => String.fromCodePoint(127397 + char.charCodeAt(0))).join('');
  };
  const symbol = code => {
    try { return new Intl.NumberFormat('tr', {style:'currency', currency:code, currencyDisplay:'narrowSymbol'}).formatToParts(1).find(p => p.type === 'currency')?.value || code; }
    catch { return code; }
  };
  const format = (value, max = 4) => new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: Math.abs(value) < 0.01 && value !== 0 ? 8 : max }).format(value);
  const amountValue = () => {
    let value = $('amount').value.trim().replace(/\s/g, '');
    if (value.includes(',')) value = value.replace(/\./g, '').replace(',', '.');
    else if (/^\d{1,3}(\.\d{3})+$/.test(value)) value = value.replace(/\./g, '');
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  };
  function readStorage(key, defaultValue) { try { return JSON.parse(localStorage.getItem(key)) ?? defaultValue; } catch { return defaultValue; } }
  function writeStorage(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* Uygulama depolama olmadan da çalışır. */ } }
  function makeDropdown(id, side) {
    const root = $(id);
    const current = side === 'from' ? from : to;
    root.innerHTML = `<button class="dropdown-trigger" type="button" aria-haspopup="listbox" aria-expanded="false"><span class="flag">${flag(current)}</span><span class="currency-text"><strong>${current}</strong><small>${currencyName(current)} · ${symbol(current)}</small></span><span class="material-symbols-outlined">expand_more</span></button><div class="dropdown-menu" hidden><label class="search-wrap"><span class="material-symbols-outlined">search</span><input type="search" placeholder="Para birimi ara..." aria-label="Para birimi ara"></label><div class="currency-options" role="listbox" aria-label="Para birimleri"></div></div>`;
    const trigger = root.querySelector('.dropdown-trigger');
    const menu = root.querySelector('.dropdown-menu');
    const search = root.querySelector('input');
    const options = root.querySelector('.currency-options');
    function renderOptions(query = '') {
      const term = query.toLocaleLowerCase('tr-TR');
      const matches = codes.filter(code => `${code} ${currencyName(code)} ${symbol(code)}`.toLocaleLowerCase('tr-TR').includes(term));
      options.innerHTML = matches.length ? matches.map(code => `<button type="button" class="currency-option" role="option" aria-selected="${code === current}" data-code="${code}"><span class="flag">${flag(code)}</span><span class="currency-text"><strong>${code} <span>· ${symbol(code)}</span></strong><small>${currencyName(code)}</small></span></button>`).join('') : '<div class="empty-options">Para birimi bulunamadı.</div>';
    }
    trigger.addEventListener('click', () => {
      const opening = menu.hidden;
      closeDropdowns();
      menu.hidden = !opening;
      trigger.setAttribute('aria-expanded', String(opening));
      if (opening) { search.value = ''; renderOptions(); search.focus(); }
    });
    search.addEventListener('input', () => renderOptions(search.value));
    options.addEventListener('click', event => {
      const option = event.target.closest('[data-code]');
      if (!option) return;
      if (side === 'from') from = option.dataset.code; else to = option.dataset.code;
      renderSelectors(); scheduleConversion();
    });
  }
  function closeDropdowns() { document.querySelectorAll('.dropdown-menu').forEach(el => el.hidden = true); document.querySelectorAll('.dropdown-trigger').forEach(el => el.setAttribute('aria-expanded', 'false')); }
  function renderSelectors() { makeDropdown('from-dropdown', 'from'); makeDropdown('to-dropdown', 'to'); $('amount-code').textContent = from; $('result-code').textContent = to; }
  function animateResult(value) {
    cancelAnimationFrame(animationFrame);
    const start = displayedResult;
    const started = performance.now();
    function frame(now) {
      const progress = Math.min((now - started) / 550, 1);
      displayedResult = start + (value - start) * (1 - Math.pow(1 - progress, 3));
      $('result').textContent = format(displayedResult);
      if (progress < 1) animationFrame = requestAnimationFrame(frame);
      else displayedResult = value;
    }
    animationFrame = requestAnimationFrame(frame);
  }
  function calculate(animate = true) {
    const rate = rates[to] / rates[from];
    const result = amountValue() * rate;
    $('rate-line').textContent = `1 ${from} = ${format(rate, 6)} ${to}`;
    if (animate) animateResult(result); else { displayedResult = result; $('result').textContent = format(result); }
    return result;
  }
  function scheduleConversion(save = false) {
    clearTimeout(conversionTimer);
    $('loading').hidden = false;
    conversionTimer = setTimeout(() => {
      $('loading').hidden = true;
      const result = calculate();
      if (save) addHistory(result);
    }, 1200);
  }
  function addHistory(result) {
    history.unshift({ from, to, amount: amountValue(), result, date: Date.now() });
    history = history.slice(0, 5);
    writeStorage('kur-history', history); renderHistory();
  }
  function renderHistory() {
    if (!history.length) { $('history-list').innerHTML = '<div class="history-empty"><span class="material-symbols-outlined">history</span><div><strong>Henüz bir işlem yok</strong>İlk dönüşümünüzü yaptığınızda burada görünecek.</div></div>'; return; }
    $('history-list').innerHTML = history.map(item => `<div class="history-item"><span class="flag">${flag(item.from)}</span><div><strong>${format(item.amount)} ${item.from} → ${item.to}</strong><small>${new Intl.DateTimeFormat('tr-TR', {dateStyle:'medium', timeStyle:'short'}).format(item.date)}</small></div><span class="history-result">${format(item.result)} ${item.to}</span></div>`).join('');
  }
  function renderMarkets() {
    $('popular-list').innerHTML = popular.map(code => `<button class="popular-item" type="button" data-market="${code}"><span class="flag">${flag(code)}</span><span class="currency-text"><strong>${code}</strong><small>${currencyName(code)}</small></span><span class="popular-value">${format(rates.TRY / rates[code])} ₺<small>1 ${code} / TRY</small></span></button>`).join('');
    $('market-grid').innerHTML = popular.map(code => `<button class="market-card" type="button" data-market="${code}"><span class="market-card-top"><span class="flag">${flag(code)}</span><span><strong>${code} / TRY</strong><small>${currencyName(code)}</small></span><span class="material-symbols-outlined market-arrow">north_east</span></span><div class="market-price">₺ ${format(rates.TRY / rates[code])}</div><div class="market-bottom"><span>1 ${code} karşılığı</span><span>Gösterge kuru</span></div></button>`).join('');
  }
  function toast(message) { const el = $('toast'); el.textContent = message; el.classList.add('show'); clearTimeout(toast.timer); toast.timer = setTimeout(() => el.classList.remove('show'), 2200); }
  async function loadRates() {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    try {
      const response = await fetch('https://open.er-api.com/v6/latest/USD', { signal: controller.signal });
      if (!response.ok) throw new Error('Kur servisine ulaşılamadı');
      const data = await response.json();
      if (data.result !== 'success' || !data.rates || !data.rates.USD || !data.rates.TRY) throw new Error('Geçersiz kur verisi');
      for (const code of codes) if (Number.isFinite(data.rates[code]) && data.rates[code] > 0) rates[code] = data.rates[code];
      const complete = codes.every(code => Number.isFinite(data.rates[code]) && data.rates[code] > 0);
      $('rate-status').lastElementChild.textContent = complete ? ' Canlı kurlar' : ' Güncel ve yedek kurlar';
      $('updated-at').textContent = `Güncelleme: ${new Intl.DateTimeFormat('tr-TR', {dateStyle:'medium',timeStyle:'short'}).format(new Date(data.time_last_update_utc))}`;
    } catch {
      $('rate-status').lastElementChild.textContent = ' Çevrimdışı kurlar';
      $('updated-at').textContent = 'Yedek kur tablosu · 19 Ara 2026';
    } finally { clearTimeout(timeout); renderMarkets(); calculate(false); }
  }
  $('today').textContent = new Intl.DateTimeFormat('tr-TR', {day:'numeric',month:'long',year:'numeric'}).format(new Date());
  renderSelectors(); renderMarkets(); renderHistory(); calculate(false); loadRates();
  $('amount').addEventListener('input', () => scheduleConversion());
  $('convert').addEventListener('click', () => scheduleConversion(true));
  $('swap').addEventListener('click', () => { [from, to] = [to, from]; swapState = !swapState; $('swap').classList.toggle('swapped', swapState); renderSelectors(); scheduleConversion(); });
  document.addEventListener('click', event => {
    if (!event.target.closest('.dropdown')) closeDropdowns();
    const market = event.target.closest('[data-market]');
    if (market) { from = market.dataset.market; to = 'TRY'; renderSelectors(); scheduleConversion(); $('converter').scrollIntoView({behavior:'smooth'}); }
  });
  document.addEventListener('keydown', event => { if (event.key === 'Escape') closeDropdowns(); });
  $('clear-history').addEventListener('click', () => { history = []; writeStorage('kur-history', history); renderHistory(); });
  $('copy').addEventListener('click', async () => {
    const text = `${format(amountValue() * rates[to] / rates[from])} ${to}`;
    try { await navigator.clipboard.writeText(text); toast('Sonuç kopyalandı'); }
    catch { toast('Sonuç kopyalanamadı'); }
  });
  const light = readStorage('kur-light', false);
  function setTheme(isLight) { document.body.classList.toggle('light', isLight); $('theme-toggle').innerHTML = `<span class="material-symbols-outlined">${isLight ? 'dark_mode' : 'light_mode'}</span>`; $('theme-toggle').setAttribute('aria-label', isLight ? 'Karanlık temaya geç' : 'Açık temaya geç'); writeStorage('kur-light', isLight); }
  setTheme(light);
  $('theme-toggle').addEventListener('click', () => setTheme(!document.body.classList.contains('light')));
})();
