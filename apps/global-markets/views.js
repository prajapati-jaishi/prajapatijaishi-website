// TradingView views in the page theme. Each one loads only when it is opened.
(() => {
  const $ = id => document.getElementById(id), box = $('view'), mode = () => document.body.classList.contains('light') ? 'light' : 'dark', common = { locale: 'en', isTransparent: false, width: '100%', height: 650 };
  const tab = (title, ...symbols) => ({ title, symbols: symbols.map(s => ({ s })) });
  const views = {
    overview: () => ['market-overview', { ...common, dateRange: '1M', showChart: true, showSymbolLogo: true, tabs: [
      tab('US Stocks', 'NASDAQ:AAPL', 'NASDAQ:MSFT', 'NASDAQ:NVDA', 'NASDAQ:AMZN', 'NASDAQ:GOOGL', 'NASDAQ:TSLA', 'NYSE:JPM', 'AMEX:SPY', 'NASDAQ:QQQ'), tab('Global Markets', 'FOREXCOM:SPXUSD', 'FOREXCOM:NSXUSD', 'FOREXCOM:DJI', 'TVC:NI225', 'TVC:DEU40', 'TVC:UKX'),
      tab('Gold & Silver', 'OANDA:XAUUSD', 'OANDA:XAGUSD'), tab('Crypto', 'COINBASE:BTCUSD', 'COINBASE:ETHUSD', 'COINBASE:SOLUSD'), tab('Forex', 'FX:EURUSD', 'FX:GBPUSD', 'FX:USDJPY', 'FX_IDC:USDNPR')] }],
    chart: () => ['advanced-chart', { theme: mode(), locale: 'en', width: '100%', height: 650, symbol: $('chart-symbol').value.trim().toUpperCase() || 'NASDAQ:AAPL', interval: 'D', timezone: 'America/Chicago', style: '1', allow_symbol_change: true, studies: ['STD;RSI', 'STD;MACD'], support_host: 'https://www.tradingview.com' }],
    stocks: () => ['stock-heatmap', { ...common, dataSource: 'SPX500', grouping: 'sector', blockSize: 'market_cap_basic', blockColor: 'change', hasTopBar: true, isZoomEnabled: true, hasSymbolTooltip: true }],
    crypto: () => ['crypto-coins-heatmap', { ...common, dataSource: 'Crypto', blockSize: 'market_cap_calc', blockColor: '24h_close_change|5', hasTopBar: true, isZoomEnabled: true, hasSymbolTooltip: true }],
    events: () => ['events', { ...common, importanceFilter: '0,1', countryFilter: 'us,in,cn,eu,gb,jp' }]
  };
  let current = 'overview';
  function show(name) {
    document.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.view === name)));
    current = name; $('chart-form').hidden = name !== 'chart'; box.replaceChildren();
    const [widget, config] = views[name](), wrap = document.createElement('div'), inner = document.createElement('div'), credit = document.createElement('div'), link = document.createElement('a'), script = document.createElement('script');
    wrap.className = 'tradingview-widget-container'; inner.className = 'tradingview-widget-container__widget'; credit.className = 'tradingview-widget-copyright';
    link.href = 'https://www.tradingview.com/'; link.rel = 'noopener nofollow'; link.target = '_blank'; link.textContent = 'Chart by TradingView'; credit.append(link);
    script.async = true; script.src = 'https://s3.tradingview.com/external-embedding/embed-widget-' + widget + '.js'; script.textContent = JSON.stringify(name === 'chart' ? config : { ...config, colorTheme: mode() });
    script.onerror = () => { inner.textContent = 'This view could not be loaded. Check your connection or ad blocker.'; };
    wrap.append(inner, credit, script); box.append(wrap);
  }
  document.querySelector('.tabs').onclick = e => { if (e.target.dataset.view) show(e.target.dataset.view); };
  $('chart-form').onsubmit = e => { e.preventDefault(); show('chart'); };
  addEventListener('prazinvest-theme', () => show(current)); show(current);
})();
