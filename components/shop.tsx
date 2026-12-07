"use client";
import { useEffect, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  Fish,
  FishSymbol,
  Heart,
  Leaf,
  Menu,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  UserRound,
  SlidersHorizontal,
  Trash2,
  Waves,
  X,
} from "lucide-react";
import Checkout from "./checkout";
import { priceOrder, deliveryText, type Config } from "../lib/config";
import type { getCatalog } from "../lib/store";
type Catalog = Awaited<ReturnType<typeof getCatalog>>;

type View = "home" | "fish" | "supplies" | "wishlist" | "bag" | "search";
type Bag = Record<string, number>;
const titles = {
  home: "Home",
  fish: "Live fish",
  supplies: "Aquarium supplies",
  wishlist: "Your wishlist",
  bag: "Shopping bag",
  search: "Search the shop",
};
const paths = {
  home: "/shop",
  fish: "/live-fish",
  supplies: "/aquarium-supplies",
  wishlist: "/wishlist",
  bag: "/bag",
  search: "/search",
};
const money = (n: number) => "₹" + n.toLocaleString("en-IN");
const photo = (id: string) => "/aquatic/" + id + ".webp";
const collections = [
  {
    name: "Freshwater fish",
    image: "betta",
    url: "/live-fish?category=Freshwater",
    sub: "Bettas, tetras & guppies",
    icon: Fish,
  },
  {
    name: "Marine fish",
    image: "clownfish",
    url: "/live-fish?category=Marine",
    sub: "Clownfish & gobies",
    icon: Waves,
  },
  {
    name: "Plants & supplies",
    image: "fern",
    url: "/aquarium-supplies",
    sub: "Aquascaping & tank essentials",
    icon: Leaf,
  },
];
function stored(key: string) {
  try {
    return JSON.parse(localStorage.getItem(key) || "null");
  } catch {
    return null;
  }
}

export default function Shop({
  view,
  catalog,
  config,
  whatsapp,
  gateway,
  signedIn,
  manager,
  login,
  accountId,
}: {
  config: Config;
  whatsapp: boolean;
  gateway: boolean;
  accountId: string;
  view: View;
  catalog: Catalog;
  signedIn: boolean;
  manager: boolean;
  login: string;
}) {
  const total = (b: Bag) =>
    catalog.reduce((sum, p) => sum + (b[p.id] || 0) * p.price, 0);
  const [easy, setEasy] = useState(false);
  const [saved, setSaved] = useState<string[]>([]),
    [bag, setBag] = useState<Bag>({}),
    [ready, setReady] = useState(false);
  const [category, setCategory] = useState("All"),
    [query, setQuery] = useState(""),
    [sort, setSort] = useState("featured"),
    [menu, setMenu] = useState(false);
  const [checkout, setCheckout] = useState<Bag | null>(null),
    [notice, setNotice] = useState("");
  const dialog = useRef<HTMLDialogElement>(null),
    requestId = useRef("");
  useEffect(() => {
    const wishlist = stored("finfolk-wishlist:" + accountId),
      cart = stored("finfolk-bag:" + accountId);
    setSaved(
      catalog
        .filter((p) => Array.isArray(wishlist) && wishlist.includes(p.id))
        .map((p) => p.id),
    );
    setBag(
      Object.fromEntries(
        catalog
          .filter(
            (p) =>
              Number.isInteger(cart?.[p.id]) &&
              cart[p.id] > 0 &&
              cart[p.id] <= 20,
          )
          .map((p) => [p.id, cart[p.id]]),
      ),
    );
    const filter = new URLSearchParams(location.search).get("category");
    if (catalog.some((p) => p.section === view && p.category === filter))
      setCategory(filter!);
    setReady(true);
  }, [view]);
  useEffect(() => {
    if (ready) {
      localStorage.setItem(
        "finfolk-wishlist:" + accountId,
        JSON.stringify(saved),
      );
      localStorage.setItem("finfolk-bag:" + accountId, JSON.stringify(bag));
    }
  }, [ready, bag, saved]);
  useEffect(() => {
    if (checkout) {
      dialog.current?.showModal();
      document.body.style.overflow = "hidden";
    } else {
      dialog.current?.close();
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [checkout]);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(""), 1800);
    return () => clearTimeout(t);
  }, [notice]);
  const toggle = (id: string) =>
    setSaved((old) =>
      old.includes(id) ? old.filter((x) => x !== id) : [...old, id],
    );
  const adjust = (id: string, delta: number) =>
    setBag((old) => {
      const b = { ...old };
      const qty = Math.min(20, (b[id] || 0) + delta);
      if (qty > 0) b[id] = qty;
      else delete b[id];
      return b;
    });
  function add(id: string) {
    if (bag[id] >= 20) {
      setNotice("Maximum 20 per item");
      return;
    }
    adjust(id, 1);
    setNotice("Added to your bag");
  }
  function order(items: Bag) {
    if (!signedIn) {
      window.location.assign(login);
      return;
    }
    if (catalog.some((p) => items[p.id] > p.stock)) {
      setNotice("Check available quantities");
      return;
    }
    requestId.current = crypto.randomUUID();
    setCheckout(items);
  }
  const rows =
    view === "home"
      ? catalog.filter((p) => p.section === "fish").slice(0, 4)
      : catalog.filter((p) =>
          view === "wishlist"
            ? saved.includes(p.id)
            : view === "bag"
              ? bag[p.id]
              : view === "search" || p.section === view,
        );
  const filters = ["All", ...new Set(rows.map((p) => p.category))];
  const list = rows
    .filter(
      (p) =>
        (!easy || p.care.beginner) &&
        (category === "All" || category === p.category) &&
        [p.name, p.category, p.detail]
          .join(" ")
          .toLowerCase()
          .includes(query.toLowerCase()),
    )
    .sort((a, b) =>
      sort === "low"
        ? a.price - b.price
        : sort === "high"
          ? b.price - a.price
          : 0,
    );
  const count = Object.values(bag).reduce((a, b) => a + b, 0);
  const nav = (["home", "fish", "supplies"] as const).map((v) => (
    <a href={paths[v]} key={v} aria-current={v === view ? "page" : undefined}>
      {titles[v]}
    </a>
  ));
  const shopping = view === "fish" || view === "supplies" || view === "search";
  return (
    <>
      <header>
        <div className="bar">
          <a className="logo" href="/shop">
            <FishSymbol aria-hidden="true" />
            Finfolk<span>AQUATICS</span>
          </a>
          <nav aria-label="Main navigation">{nav}</nav>
          <div className="tools">
            <a
              href="/account"
              title={signedIn ? "My account" : "Sign in"}
              aria-label={signedIn ? "My account" : "Sign in"}
            >
              <UserRound />
            </a>
            <a href={paths.search} aria-label="Search the shop">
              <Search />
            </a>
            <a
              href={paths.wishlist}
              aria-label={"Wishlist, " + saved.length + " saved items"}
            >
              <Heart />
            </a>
            <a
              href={paths.bag}
              aria-label={"Shopping bag, " + count + " items"}
            >
              <ShoppingBag />
              <b>{count}</b>
            </a>
            <button
              className="menu"
              aria-label="Toggle navigation"
              aria-expanded={menu}
              onClick={() => setMenu(!menu)}
            >
              {menu ? <X /> : <Menu />}
            </button>
          </div>
        </div>
        {menu && <div className="mobileNav">{nav}</div>}
      </header>
      <main>
        {view === "home" ? (
          <>
            <section className="ocean">
              <img
                className="seascape"
                src={photo("hero")}
                alt="Orange clownfish swimming among lush underwater plants"
              />
              <div className="shade" />
              <div className="heroText">
                <div className="kicker">
                  <Waves /> FINFOLK AQUATICS
                </div>
                <h1>
                  A world
                  <br />
                  <em>beneath.</em>
                </h1>
                <p>
                  Discover live aquarium fish, lush aquatic plants,
                  <br className="desktop" /> and everything your underwater
                  world needs.
                </p>
                <div className="heroButtons">
                  <a className="primary" href={paths.fish}>
                    <Fish size={17} />
                    Shop live fish
                  </a>
                  <a className="secondary" href={paths.supplies}>
                    Explore supplies
                  </a>
                </div>
              </div>
              <div className="species">
                <i />
                <div>
                  <strong>Ocellaris clownfish</strong>
                  <em>Amphiprion ocellaris</em>
                </div>
              </div>
            </section>
            <section className="collections">
              <div className="kicker">
                <span /> SHOP BY COLLECTION
              </div>
              <h2>
                Explore the aquarium<span>.</span>
              </h2>
              <div className="tiles">
                {collections.map((c) => (
                  <a href={c.url} className="tile" key={c.name}>
                    <img src={photo(c.image)} alt="" />
                    <div className="tileCopy">
                      <c.icon size={20} />
                      <h3>{c.name}</h3>
                      <p>{c.sub}</p>
                    </div>
                  </a>
                ))}
              </div>
            </section>
          </>
        ) : (
          <div className="pageHead">
            <a href="/shop">Home</a> <span>/</span> {titles[view]}
            <h1>
              {titles[view]}
              <em>.</em>
            </h1>
            {view === "fish" && (
              <p>Explore freshwater and marine species for your aquarium.</p>
            )}
            {view === "supplies" && (
              <p>Plants, equipment and food for life in your tank.</p>
            )}
          </div>
        )}
        <section className="catalog">
          {view === "home" && (
            <div className="headingRow">
              <h2>
                Featured fish<span>.</span>
              </h2>
              <a href={paths.fish}>View all fish</a>
            </div>
          )}
          {shopping && (
            <div className="controls">
              <div className="chips">
                {filters.map((c) => (
                  <button
                    key={c}
                    aria-pressed={category === c}
                    onClick={() => setCategory(c)}
                  >
                    {c}
                  </button>
                ))}
                {view === "fish" && (
                  <button aria-pressed={easy} onClick={() => setEasy(!easy)}>
                    Beginner friendly
                  </button>
                )}
              </div>
              <label className="search">
                <Search size={16} />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  autoFocus={view === "search"}
                  aria-label="Search products"
                  placeholder="Search products…"
                />
              </label>
              <label className="sort">
                <SlidersHorizontal size={15} />
                <select
                  aria-label="Sort products"
                  value={sort}
                  onChange={(e) => setSort(e.target.value)}
                >
                  <option value="featured">Featured</option>
                  <option value="low">Price: low to high</option>
                  <option value="high">Price: high to low</option>
                </select>
                <ChevronDown size={14} />
              </label>
            </div>
          )}
          {view === "wishlist" && list.length > 0 && (
            <div className="orderBar">
              <span>
                {list.length} saved {list.length === 1 ? "item" : "items"}
              </span>
              <button
                className="primary"
                onClick={() =>
                  order(Object.fromEntries(list.map((p) => [p.id, 1])))
                }
              >
                Order entire wishlist
              </button>
            </div>
          )}
          <div className="products">
            {list.map((p) => (
              <article key={p.id}>
                <div className="productPhoto">
                  <img src={p.image} alt={p.name} loading="lazy" />
                  <button
                    className={"heart " + (saved.includes(p.id) ? "on" : "")}
                    aria-label={
                      (saved.includes(p.id) ? "Remove from" : "Save to") +
                      " wishlist: " +
                      p.name
                    }
                    aria-pressed={saved.includes(p.id)}
                    onClick={() => toggle(p.id)}
                  >
                    <Heart size={16} />
                  </button>
                </div>
                <div className="productInfo">
                  <small>{p.category}</small>
                  <h3>{p.name}</h3>
                  <p>{p.detail}</p>
                  <p className={!p.stock ? "warn" : ""}>
                    {p.stock ? p.stock + " available" : "Out of stock"}
                  </p>
                  <details className="fishDetails">
                    <summary>
                      {p.section === "fish" ? "Care & reviews" : "Reviews"} (
                      {p.reviews.length})
                    </summary>
                    {p.section === "fish" && (
                      <>
                        {p.care.beginner && <small>Beginner friendly</small>}
                        {Object.entries({
                          size: "Size",
                          age: "Age",
                          tank: "Tank",
                          temperature: "Temperature",
                          compatibility: "Tank mates",
                          care: "Care",
                        }).map(([k, label]) => (
                          <p key={k}>
                            <b>{label}</b> ·{" "}
                            {p.care[k as keyof typeof p.care] || "Ask the shop"}
                          </p>
                        ))}
                      </>
                    )}
                    {p.reviews.map((r, i) => (
                      <p key={i}>
                        {"★".repeat(r.rating)} · {r.comment}
                      </p>
                    ))}
                  </details>
                  <div className="buy">
                    <div>
                      <strong>{money(p.price)}</strong>
                      <span> / {p.unit.toLowerCase()}</span>
                    </div>
                    {view === "bag" ? (
                      <div className="step">
                        <button
                          aria-label={"Decrease " + p.name}
                          onClick={() => adjust(p.id, -1)}
                        >
                          <Minus size={14} />
                        </button>
                        {bag[p.id]}
                        <button
                          disabled={bag[p.id] >= Math.min(p.stock, 20)}
                          aria-label={"Increase " + p.name}
                          onClick={() => adjust(p.id, 1)}
                        >
                          <Plus size={14} />
                        </button>
                      </div>
                    ) : view === "wishlist" ? (
                      <button
                        disabled={!p.stock}
                        onClick={() => order({ [p.id]: 1 })}
                      >
                        Order now
                      </button>
                    ) : (
                      <button
                        disabled={!p.stock || bag[p.id] >= p.stock}
                        onClick={() => add(p.id)}
                      >
                        <Plus size={14} /> Add
                      </button>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
          {!list.length && (
            <div className="empty">
              {view === "wishlist" ? (
                <Heart />
              ) : view === "bag" ? (
                <ShoppingBag />
              ) : (
                <Search />
              )}
              <h3>
                {view === "wishlist"
                  ? "Your wishlist is empty"
                  : view === "bag"
                    ? "Your bag is empty"
                    : "No matching products"}
              </h3>
              <p>
                {shopping
                  ? "Try another search or category."
                  : view === "wishlist"
                    ? "Tap a heart on any fish or aquarium product to save it here."
                    : "Add fish or supplies to start your order."}
              </p>
              {shopping ? (
                <button
                  className="secondary"
                  onClick={() => {
                    setEasy(false);
                    setQuery("");
                    setCategory("All");
                  }}
                >
                  Clear filters
                </button>
              ) : (
                <a className="primary" href={paths.fish}>
                  Browse live fish
                </a>
              )}
            </div>
          )}
          {view === "bag" && list.length > 0 && (
            <div className="orderBar">
              <div>
                <strong>
                  Items {money(total(bag))} · Delivery{" "}
                  {priceOrder(total(bag)).fee ? "₹200" : "Free"}
                </strong>
                <p>{deliveryText}</p>
              </div>
              <button className="primary" onClick={() => order({ ...bag })}>
                Checkout
              </button>
            </div>
          )}
        </section>
      </main>
      <footer>
        <a className="logo" href="/shop">
          <FishSymbol />
          Finfolk<span>AQUATICS</span>
        </a>
        <div>
          <a href={paths.fish}>Live fish</a>
          <a href={paths.supplies}>Supplies</a>
          <a href="/policies">Policies</a>
          <a href="/account">My orders</a>
          {manager && <a href="/manager">Manager desk</a>}
        </div>
      </footer>
      {notice && (
        <div className="toast" role="status">
          <Check size={16} />
          {notice}
        </div>
      )}
      <dialog
        ref={dialog}
        aria-labelledby="checkout-title"
        onClose={() => setCheckout(null)}
      >
        <div className="drawer">
          <div className="headingRow">
            <h2 id="checkout-title">Checkout</h2>
            <button aria-label="Close" onClick={() => setCheckout(null)}>
              <X />
            </button>
          </div>
          {checkout && (
            <Checkout
              whatsapp={whatsapp}
              config={config}
              gateway={gateway}
              items={catalog
                .filter((p) => checkout[p.id])
                .map((p) => ({ ...p, qty: checkout[p.id] }))}
              id={requestId.current}
              onComplete={() => {
                if (view === "bag") setBag({});
                dialog.current?.scrollTo(0, 0);
              }}
            />
          )}
        </div>
      </dialog>
    </>
  );
}
