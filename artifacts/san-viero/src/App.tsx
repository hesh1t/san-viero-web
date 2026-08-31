import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { ArrowRight, Check, Clock3, Heart, Minus, Plus, ShoppingBag, Sparkles, Utensils, Wifi, X, Zap } from 'lucide-react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Route, Switch, Router as WouterRouter, useLocation } from 'wouter';
import NotFound from '@/pages/not-found';

type Product = {
  id: string;
  name: string;
  description: string;
  price: number;
  badge?: string;
  visual: string;
  kind: 'piscok' | 'voucher';
};

type Topping = 'meses';
type CartItem = { productId: string; quantity: number; topping?: Topping };

const SHOP_WHATSAPP_NUMBER = '6282119398309';
const SINGLE_UNIT_PRICE = 2000;
const BUNDLE_UNIT_PRICE = 1750;
const MESES_TOPPING_PRICE = 500;
const WIFI_VOUCHER_PRICE = 3000;
const BUNDLE_QUANTITY_THRESHOLD = 2;
const WIFI_VOUCHER_THRESHOLD = 5;

const PRODUCTS: Product[] = [
  { id: 'piscok', name: 'Pisang Coklat Beku', description: 'Pisang matang dan cokelat lumer dalam camilan beku yang praktis disimpan di freezer.', price: SINGLE_UNIT_PRICE, badge: 'Menu utama', visual: 'classic', kind: 'piscok' },
  { id: 'voucher-wifi', name: 'Paket Voucher WiFi 24 Jam', description: 'Voucher WiFi 24 jam untuk menemani waktu santai bersama piscok San Viero.', price: WIFI_VOUCHER_PRICE, badge: 'Bisa ditambah', visual: 'voucher', kind: 'voucher' },
];

const formatPrice = (value: number) =>
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(value).replace('Rp', 'Rp ');

const getUnitPrice = (product: Product, quantity: number, topping?: Topping) => {
  const basePrice = product.kind === 'voucher'
    ? product.price
    : quantity >= BUNDLE_QUANTITY_THRESHOLD && quantity % BUNDLE_QUANTITY_THRESHOLD === 0
      ? BUNDLE_UNIT_PRICE
      : SINGLE_UNIT_PRICE;
  return basePrice + (topping === 'meses' ? MESES_TOPPING_PRICE : 0);
};

const getItemTotal = (product: Product, quantity: number, topping?: Topping) => getUnitPrice(product, quantity, topping) * quantity;
const getCartItemKey = (item: CartItem) => `${item.productId}-${item.topping ?? 'original'}`;
const qualifiesForFreeVoucher = (items: Array<{ product: Product; quantity: number }>) =>
  items.filter(({ product }) => product.kind === 'piscok').reduce((total, { quantity }) => total + quantity, 0) > WIFI_VOUCHER_THRESHOLD;

function ProductVisual({ product, small = false }: { product: Product; small?: boolean }) {
  return (
    <div className={`${small ? 'sv-cart-thumb' : 'sv-product-visual'} ${product.kind === 'voucher' ? 'sv-voucher-visual' : ''}`} aria-label={`Visual ${product.name}`} data-testid={`img-product-${product.id}`}>
      {!small && product.badge ? <span className="sv-badge">{product.badge}</span> : null}
      {product.kind === 'voucher' ? (
        <div className="sv-voucher-art"><Wifi size={small ? 18 : 37} /><strong>WiFi</strong><span>24 jam</span></div>
      ) : (
        <>
          <div className="sv-mini-plate" />
          <div className="sv-mini-roll m1" />
          <div className="sv-mini-roll m2" />
          <div className="sv-mini-roll m3" />
          <div className="sv-mini-chocolate" />
        </>
      )}
    </div>
  );
}

function CartPanel({
  items,
  onClose,
  onChange,
  onRemove,
  subtotal,
}: {
  items: Array<{ product: Product; quantity: number; topping?: Topping; cartKey: string }>;
  onClose: () => void;
  onChange: (id: string, amount: number) => void;
  onRemove: (id: string) => void;
  subtotal: number;
}) {
  const orderMessage = [
    'Halo San Viero, saya mau pesan:',
    '',
    ...items.map(({ product, quantity, topping }) => `${product.name}${topping === 'meses' ? ' + topping meses' : ''} x${quantity} — ${formatPrice(getUnitPrice(product, quantity, topping))}/satuan = ${formatPrice(getItemTotal(product, quantity, topping))}`),
    '',
     `Subtotal: ${formatPrice(subtotal)}`,
    ...(qualifiesForFreeVoucher(items) ? ['Bonus: Voucher WiFi 24 jam (gratis)'] : []),
    '',
    'Boleh dibantu cek ketersediaannya? Terima kasih.',
  ].join('\n');
  const whatsappUrl = `https://wa.me/${SHOP_WHATSAPP_NUMBER}?text=${encodeURIComponent(orderMessage)}`;

  return (
    <>
      <button className="sv-overlay" onClick={onClose} aria-label="Tutup keranjang" data-testid="button-close-cart-overlay" />
      <aside className="sv-cart-panel" aria-label="Keranjang belanja" data-testid="panel-cart">
        <div className="sv-cart-head">
          <div>
            <h2>Pesananmu</h2>
            <p>Disiapkan dengan hati, dikirim dengan senyum.</p>
          </div>
          <button className="sv-close" onClick={onClose} aria-label="Tutup keranjang" data-testid="button-close-cart"><X size={17} /></button>
        </div>
        <div className="sv-cart-items">
          {items.length === 0 ? (
            <div className="sv-cart-empty" data-testid="empty-cart">
              <div>
                <div className="sv-empty-icon"><ShoppingBag size={23} /></div>
                <strong>Keranjang masih kosong</strong>
                <p>Isi dengan sesuatu yang manis dari menu kami.</p>
                <button className="sv-button sv-button-primary" onClick={onClose} data-testid="button-browse-menu">Lihat menu</button>
              </div>
            </div>
          ) : items.map(({ product, quantity, topping, cartKey }) => (
            <div className="sv-cart-item" key={cartKey} data-testid={`row-cart-item-${cartKey}`}>
              <ProductVisual product={product} small />
              <div>
                <h3>{product.name}</h3>
                {topping === 'meses' ? <div className="sv-cart-topping">Topping meses +{formatPrice(MESES_TOPPING_PRICE)} / pcs</div> : null}
                <div className="sv-cart-item-price">{formatPrice(getUnitPrice(product, quantity, topping))} / satuan</div>
                {product.kind === 'piscok' && quantity >= BUNDLE_QUANTITY_THRESHOLD && quantity % BUNDLE_QUANTITY_THRESHOLD === 0 ? <div className="sv-cart-promo">Harga promo kelipatan 2</div> : null}
                <div className="sv-qty">
                  <button onClick={() => onChange(cartKey, -1)} aria-label={`Kurangi ${product.name}`} data-testid={`button-decrease-${cartKey}`}><Minus size={12} /></button>
                  <span data-testid={`text-quantity-${cartKey}`}>{quantity}</span>
                  <button onClick={() => onChange(cartKey, 1)} aria-label={`Tambah ${product.name}`} data-testid={`button-increase-${cartKey}`}><Plus size={12} /></button>
                </div>
                <button className="sv-remove" onClick={() => onRemove(cartKey)} data-testid={`button-remove-${cartKey}`}>Hapus</button>
              </div>
              <div className="sv-item-total">{formatPrice(getItemTotal(product, quantity, topping))}</div>
            </div>
          ))}
        </div>
        {items.length > 0 ? (
          <div className="sv-cart-bottom">
            <div className="sv-total-line"><span>Subtotal</span><strong data-testid="text-cart-subtotal">{formatPrice(subtotal)}</strong></div>
            {qualifiesForFreeVoucher(items) ? <p className="sv-cart-bonus"><Sparkles size={14} /> Bonus voucher WiFi 24 jam gratis</p> : null}
            <a className="sv-button sv-wa" href={whatsappUrl} target="_blank" rel="noreferrer" onClick={onClose} data-testid="link-whatsapp-order"><Zap size={17} /> Pesan lewat WhatsApp</a>
            <p className="sv-cart-help">Pesanan akan dikonfirmasi langsung oleh tim San Viero.</p>
          </div>
        ) : null}
      </aside>
    </>
  );
}

function Home() {
  const [mesesSelected, setMesesSelected] = useState(false);
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = window.sessionStorage.getItem('san-viero-cart');
      const parsed = saved ? JSON.parse(saved) as CartItem[] : [];
      return Array.isArray(parsed)
        ? parsed
            .filter(item => PRODUCTS.some(product => product.id === item.productId) && Number.isFinite(item.quantity) && item.quantity > 0)
            .map(item => ({ productId: item.productId, quantity: Math.floor(item.quantity), ...(item.topping === 'meses' ? { topping: 'meses' as Topping } : {}) }))
        : [];
    } catch {
      return [];
    }
  });
  const [cartOpen, setCartOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [, setLocation] = useLocation();

  useEffect(() => {
    window.sessionStorage.setItem('san-viero-cart', JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    document.title = 'San Viero — Piscok Dingin & Beku';
    const description = 'San Viero membuat pisang coklat beku dengan pisang matang dan cokelat lumer, praktis disimpan di freezer.';
    let meta = document.querySelector('meta[name="description"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.setAttribute('name', 'description');
      document.head.appendChild(meta);
    }
    meta.setAttribute('content', description);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(''), 2200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const cartItems = useMemo(
    () => cart.flatMap(item => {
      const product = PRODUCTS.find(candidate => candidate.id === item.productId);
      return product
        ? [{ product, quantity: item.quantity, ...(item.topping ? { topping: item.topping } : {}), cartKey: getCartItemKey(item) }]
        : [];
    }),
    [cart],
  );
  const itemCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = cartItems.reduce((sum, item) => sum + getItemTotal(item.product, item.quantity, item.topping), 0);

  const addToCart = (productId: string, topping?: Topping) => {
    setCart(current => {
      const found = current.find(item => item.productId === productId && item.topping === topping);
      return found
        ? current.map(item => item.productId === productId && item.topping === topping ? { ...item, quantity: item.quantity + 1 } : item)
        : [...current, { productId, quantity: 1, ...(topping ? { topping } : {}) }];
    });
    const product = PRODUCTS.find(item => item.id === productId);
    setToast(`${product?.name}${topping === 'meses' ? ' + topping meses' : ''} masuk keranjang`);
  };

  const changeQuantity = (cartKey: string, amount: number) => {
    setCart(current => current.map(item => getCartItemKey(item) === cartKey ? { ...item, quantity: item.quantity + amount } : item).filter(item => item.quantity > 0));
  };

  const removeFromCart = (cartKey: string) => {
    setCart(current => current.filter(item => getCartItemKey(item) !== cartKey));
    setToast('Item dihapus dari keranjang');
  };

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
    setLocation('/');
  };

  return (
    <main className="sv-page">
      <header className="sv-header">
        <div className="sv-container sv-header-inner">
          <a href="#top" className="sv-logo" data-testid="link-home">
            <span className="sv-mark">S</span>
            <span><span className="sv-logo-name">San Viero</span><span className="sv-logo-sub">Piscok dingin & beku</span></span>
          </a>
          <nav className="sv-nav" aria-label="Navigasi utama">
            <a href="#menu" data-testid="link-menu">Menu</a>
            <a href="#cerita" data-testid="link-story">Cerita kami</a>
            <a href="#pesan" data-testid="link-order-info">Cara pesan</a>
          </nav>
          <button className="sv-cart-trigger" onClick={() => setCartOpen(true)} data-testid="button-open-cart">
            <ShoppingBag size={17} /><span>Keranjang</span>{itemCount > 0 ? <b className="sv-cart-count" data-testid="text-cart-count">{itemCount}</b> : null}
          </button>
        </div>
      </header>

      <section className="sv-hero" id="top">
        <div className="sv-container sv-hero-grid">
          <div>
             <div className="sv-eyebrow">Stok camilan dari freezer kami</div>
             <h1>Stok manis untuk <em>setiap momen.</em></h1>
             <p className="sv-hero-copy">Pisang coklat beku dengan pisang matang dan cokelat lumer, camilan praktis yang siap menemani kapan pun kamu mau.</p>
            <div className="sv-actions">
              <a className="sv-button sv-button-primary" href="#menu" data-testid="link-browse-menu">Pilih piscok <ArrowRight size={16} /></a>
              <a className="sv-button sv-button-secondary" href="#cerita" data-testid="link-read-story">Kenal San Viero</a>
            </div>
             <div className="sv-note"><Check size={14} /> Praktis disimpan di freezer</div>
          </div>
           <div className="sv-hero-art" aria-label="Ilustrasi sepiring piscok">
            <div className="sv-art-blob" /><div className="sv-art-sun" />
            <span className="sv-sparkle s1" aria-hidden="true" /><span className="sv-sparkle s2" aria-hidden="true" />
            <div className="sv-tray">
              <div className="sv-roll r1" /><div className="sv-roll r2" /><div className="sv-roll r3" /><div className="sv-roll r4" /><div className="sv-roll r5" />
              <div className="sv-choc-dip" />
            </div>
             <div className="sv-art-caption">Simpan beku.<br />Nikmati kapan saja.</div>
          </div>
        </div>
      </section>

      <section className="sv-strip" aria-label="Keunggulan San Viero">
        <div className="sv-container sv-strip-inner">
             <p><strong>Siap disimpan.</strong> Karena camilan enak selalu boleh menunggu di freezer.</p>
          <div className="sv-strip-items"><span className="sv-strip-item"><Clock3 size={14} /> Ready setiap hari</span><span className="sv-strip-item"><Heart size={14} /> Dibuat sepenuh hati</span><span className="sv-strip-item"><Utensils size={14} /> Pick-up & delivery</span></div>
        </div>
      </section>

      <section className="sv-section" id="menu">
        <div className="sv-container">
          <div className="sv-section-heading">
             <div><div className="sv-kicker">Dari freezer ke dapurmu</div><h2>Menu kecil, rasa serius.</h2></div>
             <p>Satu rasa yang kami jaga. Rp2.000 per pcs, atau Rp1.750 per pcs untuk pembelian kelipatan 2 pcs, plus topping meses Rp500 per pcs. Beli lebih dari 5 pcs, dapat voucher WiFi 24 jam gratis.</p>
          </div>
          <div className="sv-product-grid">
            {PRODUCTS.map(product => {
               const quantity = cart.filter(item => item.productId === product.id).reduce((sum, item) => sum + item.quantity, 0);
              return (
                <article className={`sv-product-card ${product.kind === 'piscok' ? 'featured' : ''}`} key={product.id} data-testid={`card-product-${product.id}`}>
                  <ProductVisual product={product} />
                  <div className="sv-product-info">
                     <div className="sv-product-top"><h3 data-testid={`text-product-name-${product.id}`}>{product.name}</h3><div className="sv-price-block"><span className="sv-price" data-testid={`text-price-${product.id}`}>{formatPrice(product.price)} / satuan</span>{product.kind === 'piscok' ? <small>Kelipatan 2: {formatPrice(BUNDLE_UNIT_PRICE)} / pcs</small> : null}</div></div>
                    <p>{product.description}</p>
                     {product.kind === 'piscok' ? <div className="sv-topping-option"><span>Pilihan topping</span><button className={`sv-topping-toggle ${mesesSelected ? 'selected' : ''}`} onClick={() => setMesesSelected(current => !current)} aria-pressed={mesesSelected} data-testid="button-topping-meses">{mesesSelected ? <Check size={13} /> : <Plus size={13} />} Meses +{formatPrice(MESES_TOPPING_PRICE)} / pcs</button></div> : null}
                     <button className={`sv-add ${quantity > 0 ? 'added' : ''}`} onClick={() => addToCart(product.id, product.kind === 'piscok' && mesesSelected ? 'meses' : undefined)} data-testid={`button-add-${product.id}`}>
                      {quantity > 0 ? <><Check size={15} /> Ditambahkan ({quantity})</> : <><Plus size={15} /> Tambah ke keranjang</>}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section className="sv-story" id="cerita">
        <div className="sv-container sv-story-grid">
          <div>
            <div className="sv-kicker">Cerita San Viero</div>
             <h2>Satu resep beku, banyak alasan untuk berbagi.</h2>
            <p className="sv-story-copy">San Viero dimulai dari dapur kecil dan kebiasaan sederhana: selalu sediakan camilan untuk orang yang datang. Kami memilih pisang yang matang pas, mencampur isian secukupnya, lalu melipat setiap lembar dengan tangan.</p>
             <p className="sv-story-copy">Tidak ada jalur cepat untuk rasa yang terasa personal. Itulah kenapa kami mengemasnya dalam kondisi beku — supaya kamu bisa menyimpan stok dan menikmatinya kapan pun ingin camilan manis.</p>
            <div className="sv-signature">— Viero & keluarga</div>
          </div>
          <div className="sv-story-card">
            <h3>Yang kami jaga di setiap box.</h3>
            <div className="sv-values">
                <div className="sv-value"><Sparkles size={18} /><strong>Pisang matang pas</strong><span>Manis alami yang terasa di setiap gigitan.</span></div>
               <div className="sv-value"><Heart size={18} /><strong>Cokelat melimpah</strong><span>Isian cokelat yang jadi teman pisang.</span></div>
                <div className="sv-value"><Clock3 size={18} /><strong>Siap kapan saja</strong><span>Praktis disimpan di freezer.</span></div>
            </div>
          </div>
        </div>
      </section>

      <section className="sv-reassure" id="pesan">
        <div className="sv-container sv-reassure-grid">
          <div>
            <div className="sv-kicker">Pesan tanpa ribet</div>
            <h2>Snack break yang tinggal klik.</h2>
            <p className="sv-reassure-intro">Masukkan pilihanmu ke keranjang, cek kembali jumlahnya, lalu kirim ringkasannya ke WhatsApp kami. Tim San Viero akan membalas untuk mengatur waktu ambil atau pengantaran.</p>
            <button className="sv-button sv-button-primary" onClick={() => scrollTo('menu')} data-testid="button-start-order">Mulai pilih menu <ArrowRight size={16} /></button>
          </div>
           <div className="sv-faq-list">
              <details className="sv-faq" open><summary>Bagaimana cara menyimpan pisang coklat beku?</summary><p>Simpan di freezer agar tetap beku dan siap dinikmati kapan pun kamu ingin camilan manis.</p></details>
              <details className="sv-faq"><summary>Kapan mendapat bonus voucher WiFi?</summary><p>Setiap pembelian lebih dari 5 pcs, yaitu mulai 6 pcs, mendapatkan voucher WiFi gratis selama 24 jam. Harga promo Rp1.750 per pcs tetap berlaku untuk pembelian kelipatan 2 pcs.</p></details>
            <details className="sv-faq"><summary>Bagaimana cara mengambil pesananku?</summary><p>Kami melayani pick-up dan delivery di area sekitar dapur San Viero. Detail lokasi dan ongkir akan dikonfirmasi via WhatsApp.</p></details>
          </div>
        </div>
      </section>

      <footer className="sv-footer">
        <div className="sv-container sv-footer-inner">
           <a href="#top" className="sv-logo" data-testid="link-footer-home"><span className="sv-mark">S</span><span><span className="sv-logo-name">San Viero</span><span className="sv-logo-sub">Piscok dingin & beku</span></span></a>
           <div className="sv-footer-copy"><span>Stok praktis, rasa tetap istimewa.</span><br /><button onClick={() => scrollTo('menu')} data-testid="button-footer-menu">Lihat menu lagi</button></div>
        </div>
      </footer>

      {itemCount > 0 ? <div className="sv-mobile-cart"><p><span data-testid="text-mobile-cart-count">{itemCount} item di keranjang</span><span>{formatPrice(subtotal)}</span></p><button className="sv-cart-trigger" onClick={() => setCartOpen(true)} data-testid="button-mobile-cart"><ShoppingBag size={16} /> Lihat pesanan</button></div> : null}
      {cartOpen ? <CartPanel items={cartItems} subtotal={subtotal} onClose={() => setCartOpen(false)} onChange={changeQuantity} onRemove={removeFromCart} /> : null}
      {toast ? <div className="sv-toast" role="status" data-testid="status-toast">{toast}</div> : null}
    </main>
  );
}

function RoutedErrorBoundary({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  return <ErrorBoundary resetKey={location}>{children}</ErrorBoundary>;
}

const queryClient = new QueryClient();

function Router() {
  return <RoutedErrorBoundary><Switch><Route path="/" component={Home} /><Route component={NotFound} /></Switch></RoutedErrorBoundary>;
}

function App() {
  return <QueryClientProvider client={queryClient}><TooltipProvider><WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}><Router /></WouterRouter><Toaster /></TooltipProvider></QueryClientProvider>;
}

export default App;