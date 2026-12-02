import React, { useEffect, useState } from 'react';
import { api, subscribeOrderStream } from '../api';
import { ShoppingCart, Wallet, Clock, Search, Plus, Minus, Trash2 } from 'lucide-react';

const CATEGORIES = ['ALL', 'Snacks', 'Meals', 'Beverages'];

export default function CustomerPortal({ user, onBalanceChange }) {
  const [tab, setTab] = useState('menu');
  const [menu, setMenu] = useState([]);
  const [category, setCategory] = useState('ALL');
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState([]);
  const [notes, setNotes] = useState('');
  const [wallet, setWallet] = useState(null);
  const [topUpAmount, setTopUpAmount] = useState('');
  const [orders, setOrders] = useState([]);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadMenu = async () => {
    const data = await api.getMenu(category, search);
    setMenu(data);
  };

  const loadWallet = async () => {
    const data = await api.getWallet();
    setWallet(data);
    onBalanceChange(data.balance);
  };

  const loadOrders = async () => {
    const data = await api.myOrders();
    setOrders(data);
  };

  useEffect(() => {
    loadMenu().catch((e) => setError(e.message));
  }, [category, search]);

  useEffect(() => {
    loadWallet().catch((e) => setError(e.message));
    loadOrders().catch((e) => setError(e.message));

    const unsub = subscribeOrderStream((updatedOrder) => {
      setOrders((prev) => {
        const idx = prev.findIndex((o) => o.id === updatedOrder.id);
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = updatedOrder;
          return copy;
        }
        return [updatedOrder, ...prev];
      });
      loadWallet().catch(() => {});
      loadMenu().catch(() => {});
    });
    return unsub;
  }, []);

  const addToCart = (item) => {
    setError('');
    setCart((prev) => {
      const existing = prev.find((c) => c.foodItemId === item.id);
      if (existing) {
        if (existing.quantity >= item.stockQuantity) return prev;
        return prev.map((c) =>
          c.foodItemId === item.id ? { ...c, quantity: c.quantity + 1 } : c
        );
      }
      return [...prev, { foodItemId: item.id, name: item.name, price: item.price, stockQuantity: item.stockQuantity, quantity: 1 }];
    });
  };

  const updateCartQty = (foodItemId, delta) => {
    setCart((prev) =>
      prev
        .map((c) => {
          if (c.foodItemId !== foodItemId) return c;
          const next = c.quantity + delta;
          if (next <= 0) return null;
          return { ...c, quantity: Math.min(next, c.stockQuantity) };
        })
        .filter(Boolean)
    );
  };

  const cartTotal = cart.reduce((sum, c) => sum + Number(c.price) * c.quantity, 0);

  const handleCheckout = async () => {
    setError('');
    setSuccess('');
    try {
      const items = cart.map((c) => ({ foodItemId: c.foodItemId, quantity: c.quantity }));
      const order = await api.placeOrder(items, notes);
      setCart([]);
      setNotes('');
      setSuccess(`Order ${order.orderNumber} placed! ₹${order.totalAmount} deducted from wallet.`);
      await Promise.all([loadWallet(), loadOrders(), loadMenu()]);
      setTab('orders');
    } catch (e) {
      setError(e.message);
    }
  };

  const handleTopUp = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    try {
      const amt = parseFloat(topUpAmount);
      if (isNaN(amt) || amt <= 0) {
        setError('Please enter a valid positive amount.');
        return;
      }
      await api.topUp(amt);
      setTopUpAmount('');
      setSuccess(`₹${amt.toFixed(2)} added to your wallet!`);
      await loadWallet();
    } catch (e) {
      setError(e.message);
    }
  };

  const badgeClass = (badge) => {
    if (badge === 'In Stock') return 'badge badge-green';
    if (badge === 'Low Stock') return 'badge badge-amber';
    return 'badge badge-red';
  };

  const statusBadge = (status) => {
    if (status === 'COMPLETED') return 'badge badge-green';
    if (status === 'CANCELLED') return 'badge badge-red';
    if (status === 'READY') return 'badge badge-blue';
    return 'badge badge-amber';
  };

  return (
    <div className="container">
      <div className="tabs">
        <button className={`tab ${tab === 'menu' ? 'active' : ''}`} onClick={() => setTab('menu')}>
          Menu
        </button>
        <button className={`tab ${tab === 'cart' ? 'active' : ''}`} onClick={() => setTab('cart')}>
          <ShoppingCart size={15} /> Cart ({cart.reduce((s, c) => s + c.quantity, 0)})
        </button>
        <button className={`tab ${tab === 'wallet' ? 'active' : ''}`} onClick={() => setTab('wallet')}>
          <Wallet size={15} /> Wallet (₹{wallet ? Number(wallet.balance).toFixed(2) : '...'})
        </button>
        <button className={`tab ${tab === 'orders' ? 'active' : ''}`} onClick={() => setTab('orders')}>
          <Clock size={15} /> My Orders ({orders.length})
        </button>
      </div>

      {error && <div className="alert-error">{error}</div>}
      {success && <div className="alert-success">{success}</div>}

      {tab === 'menu' && (
        <>
          <div className="hero-banner">
            <div>
              <h2 style={{ margin: 0, fontSize: '1.5rem' }}>Craving something delicious?</h2>
              <p style={{ margin: '0.3rem 0 0', color: '#cbd5e1', fontSize: '0.9rem' }}>
                Order fresh food with instant ₹ Wallet checkout &amp; live kitchen tracking.
              </p>
            </div>
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
              <span className="badge badge-green" style={{ fontSize: '0.85rem', padding: '0.4rem 0.85rem' }}>
                Wallet: ₹{wallet ? Number(wallet.balance).toFixed(2) : '...'}
              </span>
            </div>
          </div>

          <div className="card" style={{ marginBottom: '1.15rem', display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center' }}>
            <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  className={`btn btn-sm ${category === cat ? 'btn-primary' : ''}`}
                  onClick={() => setCategory(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>
            <div style={{ flex: 1, minWidth: 200, position: 'relative' }}>
              <input
                className="input"
                placeholder="Search for dishes, snacks, beverages..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-3">
            {menu.map((item) => {
              const inCart = cart.find((c) => c.foodItemId === item.id);
              return (
                <div key={item.id} className="food-card">
                  <div>
                    {item.imageUrl && <img src={item.imageUrl} alt={item.name} className="food-img" />}
                    <div style={{ padding: '0.9rem 1rem 0.4rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
                        <strong style={{ fontSize: '1.05rem' }}>{item.name}</strong>
                        <span className={badgeClass(item.availabilityBadge)}>{item.availabilityBadge}</span>
                      </div>
                      <p style={{ color: 'var(--muted)', fontSize: '0.83rem', margin: '0.35rem 0 0.6rem', lineHeight: 1.4 }}>
                        {item.description}
                      </p>
                    </div>
                  </div>
                  <div style={{ padding: '0.4rem 1rem 1rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', color: 'var(--muted)', marginBottom: '0.65rem' }}>
                      <span>{item.category} • {item.prepTimeMinutes} mins</span>
                      <span>{item.stockQuantity} left</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong style={{ fontSize: '1.1rem' }}>₹{Number(item.price).toFixed(2)}</strong>
                      {inCart ? (
                        <div className="swiggy-stepper">
                          <button onClick={() => updateCartQty(item.id, -1)}>-</button>
                          <span>{inCart.quantity}</span>
                          <button onClick={() => updateCartQty(item.id, 1)} disabled={inCart.quantity >= item.stockQuantity}>+</button>
                        </div>
                      ) : (
                        <button
                          className="swiggy-add-btn"
                          disabled={item.stockQuantity <= 0}
                          onClick={() => addToCart(item)}
                        >
                          {item.stockQuantity <= 0 ? 'Sold Out' : 'ADD'}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {tab === 'cart' && (
        <div className="card">
          <h3>Your Cart</h3>
          {cart.length === 0 ? (
            <p style={{ color: 'var(--muted)' }}>Your cart is empty. Browse the menu to add items.</p>
          ) : (
            <>
              <table className="table">
                <thead>
                  <tr>
                    <th>Item</th>
                    <th>Price</th>
                    <th>Qty</th>
                    <th>Subtotal</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {cart.map((c) => (
                    <tr key={c.foodItemId}>
                      <td>{c.name}</td>
                      <td>₹{Number(c.price).toFixed(2)}</td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                          <button className="btn btn-sm" onClick={() => updateCartQty(c.foodItemId, -1)}><Minus size={12} /></button>
                          <span>{c.quantity}</span>
                          <button className="btn btn-sm" onClick={() => updateCartQty(c.foodItemId, 1)} disabled={c.quantity >= c.stockQuantity}><Plus size={12} /></button>
                        </div>
                      </td>
                      <td>₹{(Number(c.price) * c.quantity).toFixed(2)}</td>
                      <td>
                        <button className="btn btn-sm" onClick={() => updateCartQty(c.foodItemId, -c.quantity)}><Trash2 size={12} /></button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div style={{ marginTop: '1rem' }}>
                <input
                  className="input"
                  placeholder="Optional order notes (e.g., less spicy, no onions)"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  style={{ marginBottom: '0.75rem' }}
                />
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
                  <div>
                    <div>Total: <strong style={{ fontSize: '1.2rem' }}>₹{cartTotal.toFixed(2)}</strong></div>
                    <div style={{ fontSize: '0.85rem', color: 'var(--muted)' }}>
                      Wallet Balance: ₹{wallet ? Number(wallet.balance).toFixed(2) : '0.00'}
                    </div>
                  </div>
                  <button
                    className="btn btn-primary"
                    disabled={!wallet || Number(wallet.balance) < cartTotal}
                    onClick={handleCheckout}
                  >
                    {wallet && Number(wallet.balance) < cartTotal ? 'Insufficient Wallet Balance' : 'Pay with Wallet & Place Order'}
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {tab === 'wallet' && wallet && (
        <div className="grid" style={{ gap: '1rem' }}>
          <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
            <div>
              <div style={{ color: 'var(--muted)', fontSize: '0.85rem' }}>Available Wallet Balance</div>
              <div style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--primary)' }}>₹{Number(wallet.balance).toFixed(2)}</div>
            </div>
            <form onSubmit={handleTopUp} style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
              <input
                type="number"
                step="0.01"
                min="1"
                max="10000"
                className="input"
                placeholder="Amount (₹)"
                value={topUpAmount}
                onChange={(e) => setTopUpAmount(e.target.value)}
                style={{ width: 160 }}
                required
              />
              <button type="submit" className="btn btn-primary">Add Funds</button>
            </form>
          </div>

          <div className="card">
            <h3>Wallet Transaction Ledger</h3>
            <table className="table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Type</th>
                  <th>Reason</th>
                  <th>Description</th>
                  <th>Amount</th>
                </tr>
              </thead>
              <tbody>
                {wallet.transactions.map((tx) => (
                  <tr key={tx.id}>
                    <td>{new Date(tx.createdAt).toLocaleString()}</td>
                    <td>
                      <span className={`badge ${tx.type === 'CREDIT' ? 'badge-green' : 'badge-red'}`}>{tx.type}</span>
                    </td>
                    <td>{tx.reason}</td>
                    <td>{tx.description}</td>
                    <td style={{ fontWeight: 700, color: tx.type === 'CREDIT' ? 'var(--success)' : 'var(--danger)' }}>
                      {tx.type === 'CREDIT' ? '+' : '-'}₹{Number(tx.amount).toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'orders' && (
        <div className="grid">
          {orders.length === 0 ? (
            <div className="card">No orders yet.</div>
          ) : (
            orders.map((order) => (
              <div key={order.id} className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <div>
                    <strong>{order.orderNumber}</strong>
                    <span style={{ color: 'var(--muted)', fontSize: '0.85rem', marginLeft: '0.6rem' }}>
                      {new Date(order.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <span className={statusBadge(order.status)}>{order.status}</span>
                </div>
                {order.notes && <div style={{ fontSize: '0.85rem', color: 'var(--muted)', marginTop: '0.4rem' }}>Notes: {order.notes}</div>}
                <table className="table" style={{ marginTop: '0.5rem' }}>
                  <thead>
                    <tr>
                      <th>Item</th>
                      <th>Unit Price</th>
                      <th>Qty</th>
                      <th>Subtotal</th>
                    </tr>
                  </thead>
                  <tbody>
                    {order.items.map((oi) => (
                      <tr key={oi.id}>
                        <td>{oi.itemName}</td>
                        <td>₹{Number(oi.unitPrice).toFixed(2)}</td>
                        <td>{oi.quantity}</td>
                        <td>₹{Number(oi.subtotal).toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div style={{ textAlign: 'right', marginTop: '0.5rem', fontWeight: 700 }}>
                  Total: ₹{Number(order.totalAmount).toFixed(2)}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
