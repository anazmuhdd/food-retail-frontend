import React, { useEffect, useState } from 'react';
import { api, subscribeOrderStream } from '../api';

const STATUSES = ['ALL', 'PLACED', 'PREPARING', 'READY', 'COMPLETED', 'CANCELLED'];

export default function AdminDashboard() {
  const [tab, setTab] = useState('orders');
  const [metrics, setMetrics] = useState(null);
  const [orders, setOrders] = useState([]);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [menu, setMenu] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Menu form
  const [editingItemId, setEditingItemId] = useState(null);
  const [itemForm, setItemForm] = useState({
    name: '', description: '', category: 'Snacks', price: '', stockQuantity: 10, prepTimeMinutes: 10, imageUrl: '', active: true,
  });

  // Order editor modal/panel
  const [editingOrder, setEditingOrder] = useState(null);
  const [editItems, setEditItems] = useState([]);
  const [editOverrideTotal, setEditOverrideTotal] = useState('');
  const [editNotes, setEditNotes] = useState('');

  // Manual order form
  const [manualCustomerId, setManualCustomerId] = useState('');
  const [manualItems, setManualItems] = useState([]);
  const [manualNotes, setManualNotes] = useState('');

  const loadAll = async () => {
    const [m, o, mn, c] = await Promise.all([
      api.adminMetrics(),
      api.adminGetOrders(statusFilter),
      api.adminGetMenu(),
      api.adminCustomers(),
    ]);
    setMetrics(m);
    setOrders(o);
    setMenu(mn);
    setCustomers(c);
  };

  useEffect(() => {
    loadAll().catch((e) => setError(e.message));
  }, [statusFilter]);

  useEffect(() => {
    const unsub = subscribeOrderStream(() => {
      loadAll().catch(() => {});
    });
    return unsub;
  }, [statusFilter]);

  const handleStatusChange = async (orderId, newStatus) => {
    setError('');
    setSuccess('');
    try {
      await api.adminUpdateStatus(orderId, newStatus);
      setSuccess(`Order #${orderId} updated to ${newStatus}`);
      await loadAll();
    } catch (e) {
      setError(e.message);
    }
  };

  const handleSaveMenuItem = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    try {
      const payload = {
        ...itemForm,
        price: parseFloat(itemForm.price),
        stockQuantity: parseInt(itemForm.stockQuantity, 10),
        prepTimeMinutes: parseInt(itemForm.prepTimeMinutes, 10),
      };
      if (editingItemId) {
        await api.adminUpdateMenu(editingItemId, payload);
        setSuccess('Food item updated');
      } else {
        await api.adminCreateMenu(payload);
        setSuccess('Food item created');
      }
      setEditingItemId(null);
      setItemForm({ name: '', description: '', category: 'Snacks', price: '', stockQuantity: 10, prepTimeMinutes: 10, imageUrl: '', active: true });
      await loadAll();
    } catch (e) {
      setError(e.message);
    }
  };

  const handleQuickStock = async (item, delta) => {
    try {
      const next = Math.max(0, item.stockQuantity + delta);
      await api.adminAdjustStock(item.id, next, item.active);
      await loadAll();
    } catch (e) {
      setError(e.message);
    }
  };

  const openOrderEditor = (order) => {
    setEditingOrder(order);
    setEditItems(order.items.map((oi) => ({
      foodItemId: oi.foodItemId,
      itemName: oi.itemName,
      quantity: oi.quantity,
      customUnitPrice: oi.unitPrice,
    })));
    setEditOverrideTotal('');
    setEditNotes(order.notes || '');
  };

  const handleSaveOrderEdit = async () => {
    setError('');
    setSuccess('');
    try {
      const payload = {
        items: editItems.map((ei) => ({
          foodItemId: Number(ei.foodItemId),
          quantity: Number(ei.quantity),
          customUnitPrice: ei.customUnitPrice !== '' ? Number(ei.customUnitPrice) : null,
        })),
        overrideTotalAmount: editOverrideTotal !== '' ? Number(editOverrideTotal) : null,
        notes: editNotes,
      };
      await api.adminEditOrder(editingOrder.id, payload);
      setEditingOrder(null);
      setSuccess('Order updated & customer wallet reconciled automatically!');
      await loadAll();
    } catch (e) {
      setError(e.message);
    }
  };

  const handleCreateManualOrder = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    try {
      await api.adminCreateOrder({
        customerId: Number(manualCustomerId),
        items: manualItems.map((mi) => ({ foodItemId: Number(mi.foodItemId), quantity: Number(mi.quantity) })),
        notes: manualNotes,
      });
      setManualItems([]);
      setManualNotes('');
      setSuccess('Manual order created & charged to customer wallet!');
      await loadAll();
      setTab('orders');
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <div className="container">
      {metrics && (
        <div className="grid grid-4" style={{ marginBottom: '1rem' }}>
          <div className="card">
            <div style={{ color: 'var(--muted)', fontSize: '0.85rem' }}>Total Revenue</div>
            <div style={{ fontSize: '1.6rem', fontWeight: 800 }}>₹{Number(metrics.totalRevenue).toFixed(2)}</div>
          </div>
          <div className="card">
            <div style={{ color: 'var(--muted)', fontSize: '0.85rem' }}>Active Orders</div>
            <div style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--primary)' }}>{metrics.activeOrdersCount}</div>
          </div>
          <div className="card">
            <div style={{ color: 'var(--muted)', fontSize: '0.85rem' }}>Low Stock Alerts</div>
            <div style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--warning)' }}>{metrics.lowStockCount}</div>
          </div>
          <div className="card">
            <div style={{ color: 'var(--muted)', fontSize: '0.85rem' }}>Top Selling</div>
            <div style={{ fontSize: '0.95rem', fontWeight: 700 }}>
              {metrics.topSellingItems[0] ? `${metrics.topSellingItems[0].itemName} (${metrics.topSellingItems[0].totalQuantitySold})` : 'N/A'}
            </div>
          </div>
        </div>
      )}

      <div className="tabs">
        <button className={`tab ${tab === 'orders' ? 'active' : ''}`} onClick={() => setTab('orders')}>Live Orders</button>
        <button className={`tab ${tab === 'menu' ? 'active' : ''}`} onClick={() => setTab('menu')}>Menu & Inventory</button>
        <button className={`tab ${tab === 'manual' ? 'active' : ''}`} onClick={() => setTab('manual')}>Create Manual Order</button>
      </div>

      {error && <div className="alert-error">{error}</div>}
      {success && <div className="alert-success">{success}</div>}

      {tab === 'orders' && (
        <>
          <div style={{ display: 'flex', gap: '0.4rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
            {STATUSES.map((s) => (
              <button key={s} className={`btn btn-sm ${statusFilter === s ? 'btn-primary' : ''}`} onClick={() => setStatusFilter(s)}>
                {s}
              </button>
            ))}
          </div>

          {editingOrder && (
            <div className="card" style={{ marginBottom: '1rem', borderColor: 'var(--primary)' }}>
              <h4>Edit Order {editingOrder.orderNumber} ({editingOrder.customerName})</h4>
              {editItems.map((ei, idx) => (
                <div key={idx} style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.5rem', alignItems: 'center' }}>
                  <select
                    className="select"
                    value={ei.foodItemId}
                    onChange={(e) => {
                      const copy = [...editItems];
                      copy[idx].foodItemId = e.target.value;
                      setEditItems(copy);
                    }}
                  >
                    {menu.map((m) => <option key={m.id} value={m.id}>{m.name} (₹{m.price})</option>)}
                  </select>
                  <input
                    type="number"
                    min="1"
                    className="input"
                    style={{ width: 90 }}
                    value={ei.quantity}
                    onChange={(e) => {
                      const copy = [...editItems];
                      copy[idx].quantity = e.target.value;
                      setEditItems(copy);
                    }}
                  />
                  <input
                    type="number"
                    step="0.01"
                    className="input"
                    style={{ width: 120 }}
                    placeholder="Unit ₹"
                    value={ei.customUnitPrice}
                    onChange={(e) => {
                      const copy = [...editItems];
                      copy[idx].customUnitPrice = e.target.value;
                      setEditItems(copy);
                    }}
                  />
                  <button className="btn btn-sm btn-danger" onClick={() => setEditItems(editItems.filter((_, i) => i !== idx))}>Remove</button>
                </div>
              ))}
              <button
                className="btn btn-sm"
                onClick={() => menu[0] && setEditItems([...editItems, { foodItemId: menu[0].id, quantity: 1, customUnitPrice: menu[0].price }])}
                style={{ marginBottom: '0.75rem' }}
              >
                + Add Item
              </button>
              <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.75rem' }}>
                <input
                  type="number"
                  step="0.01"
                  className="input"
                  placeholder="Optional override total ₹"
                  value={editOverrideTotal}
                  onChange={(e) => setEditOverrideTotal(e.target.value)}
                />
                <input
                  className="input"
                  placeholder="Order notes"
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                />
              </div>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button className="btn btn-primary" onClick={handleSaveOrderEdit}>Save & Reconcile Wallet</button>
                <button className="btn" onClick={() => setEditingOrder(null)}>Cancel</button>
              </div>
            </div>
          )}

          <div className="grid">
            {orders.map((order) => (
              <div key={order.id} className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <div>
                    <strong>{order.orderNumber}</strong> • {order.customerName} ({order.customerEmail})
                  </div>
                  <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                    <select
                      className="select"
                      style={{ width: 'auto' }}
                      value={order.status}
                      disabled={order.status === 'CANCELLED'}
                      onChange={(e) => handleStatusChange(order.id, e.target.value)}
                    >
                      {STATUSES.filter((s) => s !== 'ALL').map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                    {order.status !== 'CANCELLED' && order.status !== 'COMPLETED' && (
                      <button className="btn btn-sm" onClick={() => openOrderEditor(order)}>Edit Order</button>
                    )}
                  </div>
                </div>
                <div style={{ fontSize: '0.85rem', color: 'var(--muted)', marginTop: '0.3rem' }}>
                  {order.items.map((i) => `${i.itemName} × ${i.quantity}`).join(', ')} — <strong>₹{Number(order.totalAmount).toFixed(2)}</strong>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {tab === 'menu' && (
        <div className="grid" style={{ gap: '1rem' }}>
          <form onSubmit={handleSaveMenuItem} className="card">
            <h4>{editingItemId ? 'Edit Food Item' : 'Add New Food Item'}</h4>
            <div className="grid grid-3">
              <input className="input" placeholder="Name" value={itemForm.name} onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })} required />
              <select className="select" value={itemForm.category} onChange={(e) => setItemForm({ ...itemForm, category: e.target.value })}>
                <option value="Snacks">Snacks</option>
                <option value="Meals">Meals</option>
                <option value="Beverages">Beverages</option>
              </select>
              <input type="number" step="0.01" className="input" placeholder="Price (₹)" value={itemForm.price} onChange={(e) => setItemForm({ ...itemForm, price: e.target.value })} required />
              <input type="number" className="input" placeholder="Stock" value={itemForm.stockQuantity} onChange={(e) => setItemForm({ ...itemForm, stockQuantity: e.target.value })} required />
              <input type="number" className="input" placeholder="Prep Time (min)" value={itemForm.prepTimeMinutes} onChange={(e) => setItemForm({ ...itemForm, prepTimeMinutes: e.target.value })} required />
              <input className="input" placeholder="Image URL (optional)" value={itemForm.imageUrl} onChange={(e) => setItemForm({ ...itemForm, imageUrl: e.target.value })} />
            </div>
            <input className="input" placeholder="Description" value={itemForm.description} onChange={(e) => setItemForm({ ...itemForm, description: e.target.value })} style={{ marginTop: '0.5rem' }} />
            <div style={{ marginTop: '0.75rem', display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                <input type="checkbox" checked={itemForm.active} onChange={(e) => setItemForm({ ...itemForm, active: e.target.checked })} /> Active
              </label>
              <button type="submit" className="btn btn-primary">{editingItemId ? 'Update Item' : 'Create Item'}</button>
              {editingItemId && <button type="button" className="btn" onClick={() => setEditingItemId(null)}>Cancel</button>}
            </div>
          </form>

          <div className="card">
            <table className="table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Category</th>
                  <th>Price</th>
                  <th>Stock</th>
                  <th>Active</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {menu.map((item) => (
                  <tr key={item.id}>
                    <td>{item.name}</td>
                    <td>{item.category}</td>
                    <td>₹{Number(item.price).toFixed(2)}</td>
                    <td>
                      <button className="btn btn-sm" onClick={() => handleQuickStock(item, -1)}>-</button>
                      <span style={{ margin: '0 0.5rem' }}>{item.stockQuantity}</span>
                      <button className="btn btn-sm" onClick={() => handleQuickStock(item, 1)}>+</button>
                    </td>
                    <td>{item.active ? 'Yes' : 'No'}</td>
                    <td style={{ display: 'flex', gap: '0.4rem' }}>
                      <button className="btn btn-sm" onClick={() => { setEditingItemId(item.id); setItemForm({ ...item, imageUrl: item.imageUrl || '' }); }}>Edit</button>
                      <button className="btn btn-sm btn-danger" onClick={() => api.adminDeleteMenu(item.id).then(loadAll)}>Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'manual' && (
        <form onSubmit={handleCreateManualOrder} className="card">
          <h4>Create Manual Order for Customer</h4>
          <select className="select" value={manualCustomerId} onChange={(e) => setManualCustomerId(e.target.value)} required style={{ marginBottom: '0.75rem' }}>
            <option value="">Select Customer...</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>{c.name} ({c.email}) — Wallet: ₹{Number(c.walletBalance).toFixed(2)}</option>
            ))}
          </select>
          {manualItems.map((mi, idx) => (
            <div key={idx} style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.5rem' }}>
              <select className="select" value={mi.foodItemId} onChange={(e) => { const c = [...manualItems]; c[idx].foodItemId = e.target.value; setManualItems(c); }}>
                {menu.filter((m) => m.active && m.stockQuantity > 0).map((m) => (
                  <option key={m.id} value={m.id}>{m.name} (₹{m.price}, stock: {m.stockQuantity})</option>
                ))}
              </select>
              <input type="number" min="1" className="input" style={{ width: 90 }} value={mi.quantity} onChange={(e) => { const c = [...manualItems]; c[idx].quantity = e.target.value; setManualItems(c); }} />
            </div>
          ))}
          <button type="button" className="btn btn-sm" onClick={() => menu[0] && setManualItems([...manualItems, { foodItemId: menu[0].id, quantity: 1 }])} style={{ marginBottom: '0.75rem' }}>
            + Add Item
          </button>
          <input className="input" placeholder="Notes" value={manualNotes} onChange={(e) => setManualNotes(e.target.value)} style={{ marginBottom: '0.75rem' }} />
          <button type="submit" className="btn btn-primary" disabled={!manualCustomerId || manualItems.length === 0}>Place Manual Order</button>
        </form>
      )}
    </div>
  );
}
