import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  CameraOff,
  CheckCircle2,
  AlertTriangle,
  ScanLine,
  Search,
  ImagePlus,
  Link2,
} from 'lucide-react';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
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

const SUPPORTED_FORMATS = [
  Html5QrcodeSupportedFormats.CODE_128,
  Html5QrcodeSupportedFormats.CODE_39,
  Html5QrcodeSupportedFormats.CODE_93,
  Html5QrcodeSupportedFormats.CODABAR,
  Html5QrcodeSupportedFormats.EAN_13,
  Html5QrcodeSupportedFormats.EAN_8,
  Html5QrcodeSupportedFormats.UPC_A,
  Html5QrcodeSupportedFormats.UPC_E,
  Html5QrcodeSupportedFormats.ITF,
  Html5QrcodeSupportedFormats.QR_CODE,
  Html5QrcodeSupportedFormats.DATA_MATRIX,
];

function stripSuborderSuffix(val: string): string {
  return val.trim().toLowerCase().replace(/_\d+$/, '');
}

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function textHasToken(text: string, code: string): boolean {
  if (!text || !code || code.length < 5) return false;
  const rx = new RegExp(`(^|[^a-z0-9])${escapeRegex(code)}([^a-z0-9]|$)`, 'i');
  return rx.test(text);
}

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
  const [saveError, setSaveError] = useState('');
  const [alreadyReturned, setAlreadyReturned] = useState<CustomerReturn | null>(null);
  const [orderSearch, setOrderSearch] = useState('');
  const [linkingOrderId, setLinkingOrderId] = useState('');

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
  const fileInputRef = useRef<HTMLInputElement | null>(null);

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
      setSaveError('');
      setAlreadyReturned(null);
      setOrderSearch('');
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

  const applyReturnDefaults = (kind: ReturnKind, order: Order, existing?: CustomerReturn | null) => {
    setReturnType(kind);
    const qty = Number(order.Quantity) || 1;
    setRetQty(qty);
    if (kind === 'RTO Return') {
      setCondition('Sealed and sellable');
      setRestockQty(qty);
      setDamagedQty(0);
      setProdLoss(existing ? Number(existing.Product_Cost_Loss) || 0 : 0);
      setFwdLoss(existing ? Number(existing.Forward_Shipping_Loss) || 0 : Number(order.Forward_Shipping) || 0);
      setRevShip(existing ? Number(existing.Return_Shipping_Charge) || 0 : 0);
      setOtherLoss(existing ? Number(existing.Other_Loss) || 0 : 0);
    } else {
      setCondition('Opened but working');
      setRestockQty(qty);
      setDamagedQty(0);
      setProdLoss(existing ? Number(existing.Product_Cost_Loss) || 0 : 0);
      setFwdLoss(existing ? Number(existing.Forward_Shipping_Loss) || 0 : Number(order.Forward_Shipping) || 0);
      setRevShip(existing ? Number(existing.Return_Shipping_Charge) || 0 : 0);
      setOtherLoss(existing ? Number(existing.Other_Loss) || 0 : 0);
    }
  };

  const selectMatchedOrder = (found: Order, scannedCode: string) => {
    if (found.Order_Status === 'Cancelled') {
      setMatchedOrder(null);
      setLookupError(`Order ${found.Order_ID} is Cancelled and cannot be marked as returned.`);
      return;
    }

    const existing = returns.find((r) => r.Original_Order_ID === found.Order_ID) || null;
    const isRtoLike =
      found.Order_Status === 'RTO' ||
      `${existing?.Return_Reason || ''} ${existing?.Notes || ''}`.toLowerCase().includes('rto');
    const inferredKind: ReturnKind = existing ? (isRtoLike ? 'RTO Return' : 'Customer Return') : returnType;

    setAlreadyReturned(existing);
    setMatchedOrder(found);
    setLookupError('');
    setSaveError('');
    applyReturnDefaults(inferredKind, found, existing);
    if (existing?.Notes && !notes) {
      setNotes(`Scanned: ${scannedCode} | ${existing.Notes}`);
    }
  };

  const matchBarcode = (rawCode: string) => {
    const trimmed = rawCode.trim();
    const code = trimmed.toLowerCase();
    const baseCode = stripSuborderSuffix(trimmed);
    setLookupError('');
    setSaveError('');
    setAlreadyReturned(null);
    if (!code) {
      setMatchedOrder(null);
      return;
    }

    // 1. Match directly in Orders (Tracking_ID, Marketplace_Order_ID with/without _1, Order_ID, Notes)
    let found = orders.find((o) => {
      const t = String(o.Tracking_ID || '').trim().toLowerCase();
      const m = stripSuborderSuffix(String(o.Marketplace_Order_ID || ''));
      const id = String(o.Order_ID || '').trim().toLowerCase();
      return t === code || m === baseCode || id === code || textHasToken(String(o.Notes || ''), trimmed);
    });

    // 2. Fallback: match in Returns (e.g. Delhivery AWB stored in Returns.Notes or _1 suborder ID)
    if (!found) {
      const retMatch = returns.find((r) => {
        const m = stripSuborderSuffix(String(r.Marketplace_Order_ID || ''));
        return m === baseCode || textHasToken(String(r.Notes || ''), trimmed);
      });
      if (retMatch) {
        found = orders.find((o) => o.Order_ID === retMatch.Original_Order_ID);
      }
    }

    if (!found) {
      setMatchedOrder(null);
      setOrderSearch('');
      setLookupError(
        `Barcode "${trimmed}" is not saved in your sheet yet. Search and link it to an order below, or check the number.`
      );
      return;
    }

    selectMatchedOrder(found, trimmed);
  };

  const linkBarcodeToOrder = async (order: Order) => {
    const trimmed = barcode.trim();
    if (!trimmed) return;
    setLinkingOrderId(order.Order_ID);
    setSaveError('');
    try {
      await api.saveOrder({
        Order_ID: order.Order_ID,
        Marketplace_Order_ID: order.Marketplace_Order_ID,
        Customer_Name: order.Customer_Name,
        Customer_Phone: order.Customer_Phone,
        Selling_Price_Per_Unit: order.Selling_Price_Per_Unit,
        Platform_Fees: order.Platform_Fees,
        Forward_Shipping: order.Forward_Shipping,
        Other_Deductions: order.Other_Deductions,
        Tracking_ID: trimmed,
        Notes: order.Notes,
      });
      const updatedOrder: Order = { ...order, Tracking_ID: trimmed };
      notify(`Saved barcode ${trimmed} to ${order.Order_ID}`);
      await onSaved();
      selectMatchedOrder(updatedOrder, trimmed);
    } catch (err) {
      setSaveError((err as Error).message);
      notify((err as Error).message, 'error');
    } finally {
      setLinkingOrderId('');
    }
  };

  const candidateOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    const eligible = orders.filter((o) => o.Order_Status !== 'Cancelled');
    if (!q) return eligible.slice().reverse().slice(0, 8);
    return eligible
      .filter((o) =>
        `${o.Order_ID} ${o.Marketplace_Order_ID} ${o.Tracking_ID} ${o.Customer_Name} ${o.Product_Name} ${o.Notes}`
          .toLowerCase()
          .includes(q)
      )
      .slice(0, 10);
  }, [orders, orderSearch]);

  const startCamera = async () => {
    if (qrRef.current) return;
    setCamStarting(true);
    try {
      const el = document.getElementById('return-qr-reader');
      if (!el) return;
      const scanner = new Html5Qrcode('return-qr-reader', {
        formatsToSupport: SUPPORTED_FORMATS,
        experimentalFeatures: { useBarCodeDetectorIfSupported: true },
        verbose: false,
      });
      qrRef.current = scanner;
      await scanner.start(
        { facingMode: 'environment' },
        {
          fps: 15,
          qrbox: (w, h) => ({
            width: Math.min(340, Math.max(200, Math.floor(w * 0.88))),
            height: Math.min(180, Math.max(110, Math.floor(h * 0.5))),
          }),
        },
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
      const msg = `Camera error: ${(err as Error).message || 'Permission denied'}`;
      setLookupError(msg);
      notify(msg, 'error');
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

  const handlePhotoScan = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await stopCamera();
    try {
      const scanner = new Html5Qrcode('return-qr-file-tmp', {
        formatsToSupport: SUPPORTED_FORMATS,
        experimentalFeatures: { useBarCodeDetectorIfSupported: true },
        verbose: false,
      });
      const decoded = await scanner.scanFile(file, false);
      scanner.clear();
      setBarcode(decoded);
      matchBarcode(decoded);
    } catch {
      setLookupError('Could not read a barcode from that photo. Try a clearer close-up or type the number.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!matchedOrder) return;
    setSaving(true);
    setSaveError('');
    try {
      const reasonText = notes.trim() ? `${returnType} - ${notes.trim()}` : returnType;
      const res = await api.saveReturn({
        ...(alreadyReturned ? { Return_ID: alreadyReturned.Return_ID } : {}),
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
        Return_Status: restockQty + damagedQty === retQty ? 'Completed' : 'Pending Inspection',
        Notes: `Barcode: ${barcode.trim()} | Type: ${returnType}${notes.trim() ? ` | ${notes.trim()}` : ''}`,
      });
      notify(res.message || `${returnType} saved for ${matchedOrder.Product_Name}`);
      setBarcode('');
      setMatchedOrder(null);
      setAlreadyReturned(null);
      setNotes('');
      await onSaved();
      setTimeout(() => inputRef.current?.focus(), 100);
    } catch (err) {
      const msg = (err as Error).message || 'Failed to save return to Google Sheet.';
      setSaveError(msg);
      notify(msg, 'error');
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
              {saving
                ? 'Saving to Sheet...'
                : alreadyReturned
                  ? `Update ${alreadyReturned.Return_ID} (${returnType})`
                  : `Save ${returnType}`}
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
          <div className="flex flex-wrap gap-2">
            <div className="relative min-w-[200px] flex-1">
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
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Take or upload a clear photo of the barcode"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold dark:border-slate-700"
            >
              <ImagePlus className="h-4 w-4" /> Photo
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={(e) => void handlePhotoScan(e)}
              className="hidden"
            />
          </div>
        </div>

        <div
          id="return-qr-reader"
          className={camActive || camStarting ? 'min-h-[220px] overflow-hidden rounded-lg border dark:border-slate-700' : 'hidden'}
        />
        <div id="return-qr-file-tmp" className="hidden" />

        {lookupError && (
          <div className="space-y-3 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <span>{lookupError}</span>
            </div>

            {barcode.trim() && (
              <div className="rounded-lg border border-amber-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900">
                <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">
                  <Link2 className="h-3.5 w-3.5 text-royal-600" />
                  Link "{barcode.trim()}" to an existing order & save to sheet:
                </div>
                <input
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  placeholder="Search by customer name, product, Order ID, or invoice..."
                  className="mb-2 w-full rounded-lg border px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
                <div className="max-h-40 divide-y overflow-y-auto rounded-lg border dark:divide-slate-800 dark:border-slate-800">
                  {candidateOrders.map((o) => (
                    <div key={o.Order_ID} className="flex items-center justify-between gap-2 px-2.5 py-2 text-xs">
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-slate-900 dark:text-white">
                          {o.Order_ID} · {o.Product_Name} ({o.Customer_Name || 'No name'})
                        </div>
                        <div className="truncate text-[11px] text-slate-500">
                          Mkt: {o.Marketplace_Order_ID || '-'} · Status: {o.Order_Status}
                          {o.Tracking_ID ? ` · AWB: ${o.Tracking_ID}` : ' · No AWB saved'}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={linkingOrderId === o.Order_ID}
                        onClick={() => void linkBarcodeToOrder(o)}
                        className="shrink-0 rounded-md bg-royal-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-royal-700 disabled:opacity-50"
                      >
                        {linkingOrderId === o.Order_ID ? 'Saving...' : 'Link & Return'}
                      </button>
                    </div>
                  ))}
                  {candidateOrders.length === 0 && (
                    <div className="p-3 text-center text-xs text-slate-400">No matching orders found.</div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {saveError && (
          <div className="flex items-start gap-2 rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{saveError}</span>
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
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    Existing return <b>{alreadyReturned.Return_ID}</b> ({alreadyReturned.Return_Status}) found — saving will update it to Completed & adjust stock.
                  </span>
                </div>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold">Select Return Type *</label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => applyReturnDefaults('RTO Return', matchedOrder, alreadyReturned)}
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
                  onClick={() => applyReturnDefaults('Customer Return', matchedOrder, alreadyReturned)}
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
