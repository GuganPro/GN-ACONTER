import React, { useEffect, useRef, useState } from 'react';
import { Camera, CameraOff, CheckCircle2, AlertTriangle, ScanLine, Search } from 'lucide-react';
import { Html5Qrcode } from 'html5-qrcode';
import { Modal } from './Modal';
import { Badge } from './Badge';
import { fmtINR, todayISO } from '../../utils/format';
import { api } from '../../services/api';
import type { CustomerReturn, Order } from '../../types/database';

interface Props {
  open: boolean;
  onClose: () => void;
  orders: Order[];
  returns: CustomerReturn[];
  onSaved: () => Promise<void>;
  notify: (msg: string, type?: 'success' | 'error') => void;
  defaultReturnType?: ReturnKind;
  autoStartCamera?: boolean;
}

export type ReturnKind = 'RTO Return' | 'Customer Return';

export const ReturnScannerModal: React.FC<Props> = ({
  open,
  onClose,
  orders,
  returns,
  onSaved,
  notify,
  defaultReturnType = 'RTO Return',
  autoStartCamera = false,
}) => {
  const [barcode, setBarcode] = useState('');
  const [matchedOrder, setMatchedOrder] = useState<Order | null>(null);
  const [lookupError, setLookupError] = useState('');
  const [alreadyReturned, setAlreadyReturned] = useState<CustomerReturn | null>(null);

  const [returnType, setReturnType] = useState<ReturnKind>('RTO Return');
  const [retDate, setRetDate] = useState(todayISO());
  const [retQty, setRetQty] = useState(1);
  const [condition, setCondition] = useState('Sealed and sellable');
  const [restockQty, setRestockQty] = useState(1);
  const [damagedQty, setDamagedQty] = useState(0);
  const [fwdLoss, setFwdLoss] = useState(0);
  const [revShip, setRevShip] = useState(0);
  const [prodLoss, setProdLoss] = useState(0);
  const [otherLoss, setOtherLoss] = useState(0);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const [camActive, setCamActive] = useState(false);
  const [camStarting, setCamStarting] = useState(false);
  const qrRef = useRef<Html5Qrcode | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const stopCamera = async () => {
    if (qrRef.current) {
      try {
        await qrRef.current.stop();
        qrRef.current.clear();
      } catch {
        // ignore if already stopped
      }
      qrRef.current = null;
    }
    setCamActive(false);
    setCamStarting(false);
  };

  useEffect(() => {
    if (open) {
      setBarcode('');
      setMatchedOrder(null);
      setLookupError('');
      setAlreadyReturned(null);
      setReturnType(defaultReturnType);
      setRetDate(todayISO());
      setNotes('');
      if (autoStartCamera) {
        setCamStarting(true);
      }
      setTimeout(() => {
        inputRef.current?.focus();
        if (autoStartCamera) {
          void startCamera();
        }
      }, 100);
    } else {
      void stopCamera();
    }
    return () => {
      void stopCamera();
    };
  }, [open, defaultReturnType, autoStartCamera]);

  const applyReturnDefaults = (kind: ReturnKind, order: Order) => {
    setReturnType(kind);
    const qty = Number(order.Quantity) || 1;
    setRetQty(qty);
    if (kind === 'RTO Return') {
      setCondition('Sealed and sellable');
      setRestockQty(qty);
      setDamagedQty(0);
      setProdLoss(0);
      setFwdLoss(Number(order.Forward_Shipping) || 0);
      setRevShip(0);
      setOtherLoss(0);
    } else {
      setCondition('Opened but working');
      setRestockQty(qty);
      setDamagedQty(0);
      setProdLoss(0);
      setFwdLoss(Number(order.Forward_Shipping) || 0);
      setRevShip(0);
      setOtherLoss(0);
    }
  };

  const matchBarcode = (rawCode: string) => {
    const code = rawCode.trim().toLowerCase();
    setLookupError('');
    setAlreadyReturned(null);
    if (!code) {
      setMatchedOrder(null);
      return;
    }

    const found = orders.find((o) => {
      const t = String(o.Tracking_ID || '').trim().toLowerCase();
      const m = String(o.Marketplace_Order_ID || '').trim().toLowerCase();
      const id = String(o.Order_ID || '').trim().toLowerCase();
      return t === code || m === code || id === code;
    });

    if (!found) {
      setMatchedOrder(null);
      setLookupError(`No matching order found for barcode "${rawCode.trim()}". Check Tracking ID or Marketplace Order ID.`);
      return;
    }

    if (found.Order_Status === 'Cancelled') {
      setMatchedOrder(null);
      setLookupError(`Order ${found.Order_ID} is Cancelled and cannot be marked as returned.`);
      return;
    }

    const existing = returns.find((r) => r.Original_Order_ID === found.Order_ID) || null;
    setAlreadyReturned(existing);
    setMatchedOrder(found);
    applyReturnDefaults(returnType, found);
  };

  const startCamera = async () => {
    if (qrRef.current) return;
    setCamStarting(true);
    try {
      const el = document.getElementById('return-qr-reader');
      if (!el) return;
      const scanner = new Html5Qrcode('return-qr-reader');
      qrRef.current = scanner;
      await scanner.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 250, height: 140 } },
        (decodedText) => {
          setBarcode(decodedText);
          matchBarcode(decodedText);
          void stopCamera();
        },
        () => {}
      );
      setCamActive(true);
      setCamStarting(false);
    } catch (err) {
      notify(`Camera error: ${(err as Error).message || 'Permission denied'}`, 'error');
      await stopCamera();
    }
  };

  const toggleCamera = async () => {
    if (camActive) {
      await stopCamera();
      return;
    }
    await startCamera();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!matchedOrder) return;
    setSaving(true);
    try {
      const reasonText = notes.trim() ? `${returnType} - ${notes.trim()}` : returnType;
      const res = await api.saveReturn({
        Return_Date: retDate,
        Original_Order_ID: matchedOrder.Order_ID,
        Return_Quantity: retQty,
        Product_Condition: condition,
        Restockable_Quantity: restockQty,
        Damaged_Quantity: damagedQty,
        Product_Cost_Loss: prodLoss,
        Forward_Shipping_Loss: fwdLoss,
        Return_Shipping_Charge: revShip,
        Other_Loss: otherLoss,
        Return_Reason: reasonText,
        Notes: `Barcode: ${barcode.trim()} | Type: ${returnType}${notes.trim() ? ` | ${notes.trim()}` : ''}`,
      });
      notify(res.message || `${returnType} recorded for ${matchedOrder.Product_Name}`);
      setBarcode('');
      setMatchedOrder(null);
      setAlreadyReturned(null);
      setNotes('');
      await onSaved();
      setTimeout(() => inputRef.current?.focus(), 100);
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const totalLoss = prodLoss + fwdLoss + revShip + otherLoss;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Scan Return Barcode"
      size="lg"
      footer={
        <>
          <button onClick={onClose} type="button" className="rounded-lg border px-4 py-2 text-sm dark:border-slate-700">
            Close
          </button>
          {matchedOrder && (
            <button
              form="scanRetForm"
              type="submit"
              disabled={saving}
              className={`rounded-lg px-4 py-2 text-sm font-semibold text-white ${
                returnType === 'RTO Return' ? 'bg-orange-600 hover:bg-orange-700' : 'bg-blue-600 hover:bg-blue-700'
              }`}
            >
              {saving ? 'Saving...' : `Save ${returnType}`}
            </button>
          )}
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <label className="mb-1 block text-xs font-semibold">
            Scan Barcode / Tracking ID / Marketplace Order ID
          </label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <ScanLine className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                ref={inputRef}
                value={barcode}
                onChange={(e) => setBarcode(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    matchBarcode(barcode);
                  }
                }}
                placeholder="Scan parcel barcode with scanner or type ID..."
                className="w-full rounded-lg border py-2 pl-9 pr-3 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <button
              type="button"
              onClick={() => matchBarcode(barcode)}
              className="inline-flex items-center gap-1 rounded-lg bg-royal-600 px-3 py-2 text-sm font-semibold text-white hover:bg-royal-700"
            >
              <Search className="h-4 w-4" /> Match
            </button>
            <button
              type="button"
              onClick={() => void toggleCamera()}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold dark:border-slate-700"
            >
              {camActive ? <CameraOff className="h-4 w-4 text-red-500" /> : <Camera className="h-4 w-4" />}
              {camActive ? 'Stop' : 'Camera'}
            </button>
          </div>
        </div>

        <div
          id="return-qr-reader"
          className={camActive || camStarting ? 'min-h-[220px] overflow-hidden rounded-lg border dark:border-slate-700' : 'hidden'}
        />

        {lookupError && (
          <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{lookupError}</span>
          </div>
        )}

        {matchedOrder && (
          <form id="scanRetForm" onSubmit={handleSubmit} className="space-y-4">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 dark:border-emerald-900 dark:bg-emerald-950/30">
              <div className="mb-2 flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-sm font-bold text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="h-4 w-4" />
                  Matched Product: {matchedOrder.Product_Name}
                </div>
                <Badge variant="info">{matchedOrder.Platform}</Badge>
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-300 sm:grid-cols-3">
                <div>Order ID: <strong>{matchedOrder.Order_ID}</strong></div>
                <div>Mkt ID: <strong>{matchedOrder.Marketplace_Order_ID || '-'}</strong></div>
                <div>Tracking: <strong>{matchedOrder.Tracking_ID || '-'}</strong></div>
                <div>Customer: <strong>{matchedOrder.Customer_Name || '-'}</strong></div>
                <div>Order Qty: <strong>{matchedOrder.Quantity}</strong></div>
                <div>Status: <strong>{matchedOrder.Order_Status}</strong></div>
              </div>
              {alreadyReturned && (
                <div className="mt-2 flex items-center gap-1.5 rounded-md bg-amber-100 px-2.5 py-1.5 text-xs font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Return already recorded ({alreadyReturned.Return_ID} — {alreadyReturned.Return_Reason || 'Returned'}).
                </div>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold">Select Return Type *</label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => applyReturnDefaults('RTO Return', matchedOrder)}
                  className={`rounded-xl border-2 px-4 py-3 text-left transition ${
                    returnType === 'RTO Return'
                      ? 'border-orange-500 bg-orange-50 text-orange-900 dark:bg-orange-950/40 dark:text-orange-200'
                      : 'border-slate-200 hover:border-slate-300 dark:border-slate-700'
                  }`}
                >
                  <div className="text-sm font-bold">RTO Return</div>
                  <div className="text-xs opacity-75">Undelivered / courier return (sealed, restockable)</div>
                </button>
                <button
                  type="button"
                  onClick={() => applyReturnDefaults('Customer Return', matchedOrder)}
                  className={`rounded-xl border-2 px-4 py-3 text-left transition ${
                    returnType === 'Customer Return'
                      ? 'border-blue-500 bg-blue-50 text-blue-900 dark:bg-blue-950/40 dark:text-blue-200'
                      : 'border-slate-200 hover:border-slate-300 dark:border-slate-700'
                  }`}
                >
                  <div className="text-sm font-bold">Customer Return</div>
                  <div className="text-xs opacity-75">Delivered & returned by customer</div>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">Return Date *</label>
                <input type="date" value={retDate} onChange={(e) => setRetDate(e.target.value)} required className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Return Qty *</label>
                <input type="number" min={1} max={Number(matchedOrder.Quantity) || 1} value={retQty} onChange={(e) => setRetQty(Number(e.target.value) || 1)} required className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Product Condition</label>
                <select value={condition} onChange={(e) => setCondition(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800">
                  <option>Sealed and sellable</option>
                  <option>Opened but working</option>
                  <option>Damaged</option>
                  <option>Wrong product received</option>
                  <option>Missing parts</option>
                  <option>Needs inspection</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Restockable Qty</label>
                <input type="number" min={0} value={restockQty} onChange={(e) => setRestockQty(Number(e.target.value) || 0)} className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Damaged Qty</label>
                <input type="number" min={0} value={damagedQty} onChange={(e) => setDamagedQty(Number(e.target.value) || 0)} className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Return Shipping (₹)</label>
                <input type="number" step="0.01" value={revShip} onChange={(e) => setRevShip(Number(e.target.value) || 0)} className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Forward Shipping Loss (₹)</label>
                <input type="number" step="0.01" value={fwdLoss} onChange={(e) => setFwdLoss(Number(e.target.value) || 0)} className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Product Cost Loss (₹)</label>
                <input type="number" step="0.01" value={prodLoss} onChange={(e) => setProdLoss(Number(e.target.value) || 0)} className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Notes (Optional)</label>
                <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Condition / reason..." className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
              </div>
            </div>

            <div className="rounded-xl bg-red-50 p-3 text-sm font-bold text-red-700 dark:bg-red-950/50 dark:text-red-300">
              Total Return Loss: {fmtINR(totalLoss)}
            </div>
          </form>
        )}
      </div>
    </Modal>
  );
};
