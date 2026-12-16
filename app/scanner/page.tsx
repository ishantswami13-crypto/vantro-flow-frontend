"use client";

import { useState, useRef } from "react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import Button from "@/components/ui/Button";
import { FiCamera, FiUpload, FiZap, FiCheck, FiFileText, FiRefreshCw } from "react-icons/fi";
import { api } from "@/lib/api";
import { Badge } from "@/components/ui/Badge";

interface Extracted {
  customerName: string;
  customerPhone?: string;
  gstin: string;
  invoiceNo: string;
  amount: string;
  amountValue: number;
  date: string;
  dueDate: string;
  supplierName?: string;
  notes?: string;
  items: { desc: string; qty: number; rate: number; total: number }[];
}

type Stage = "idle" | "uploading" | "scanning" | "done";

const fmtAmount = (n: number) => Number(n || 0).toLocaleString("en-IN");

const addDays = (date: string, days: number) => {
  const d = date ? new Date(date) : new Date();
  if (Number.isNaN(d.getTime())) return new Date().toISOString().split("T")[0];
  d.setDate(d.getDate() + days);
  return d.toISOString().split("T")[0];
};

const toInputDate = (value?: string) => {
  if (!value) return new Date().toISOString().split("T")[0];
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const dmy = value.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/);
  if (dmy) {
    const [, day, month, year] = dmy;
    const fullYear = year.length === 2 ? `20${year}` : year;
    return `${fullYear}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  }
  const parsed = new Date(value);
  if (!Number.isNaN(parsed.getTime())) return parsed.toISOString().split("T")[0];
  return new Date().toISOString().split("T")[0];
};

function resizeImage(file: File, maxWidth = 1200): Promise<{ dataUrl: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const scale = Math.min(1, maxWidth / img.width);
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext("2d")?.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve({ dataUrl: canvas.toDataURL("image/jpeg", 0.86), mimeType: "image/jpeg" });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not read image"));
    };
    img.src = url;
  });
}

export default function ScannerPage() {
  const [stage, setStage]       = useState<Stage>("idle");
  const [result, setResult]     = useState<Extracted | null>(null);
  const [preview, setPreview]   = useState<string | null>(null);
  const [saved, setSaved]       = useState(false);
  const [saving, setSaving]     = useState(false);
  const [error, setError]       = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFile = async (file: File) => {
    if (!file.type.startsWith("image/")) {
      setError("Please upload a JPG or PNG invoice photo.");
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    setSaved(false);
    setError(null);
    setStage("uploading");

    setStage("scanning");
    try {
      const { dataUrl, mimeType } = await resizeImage(file);
      const data = await api.scanner.extract(dataUrl, mimeType);
      if (data.success === false) throw new Error(data.error || "AI scan failed");
      const ext = data.extracted || data.data;
      if (!ext) throw new Error("AI did not return readable invoice data");
      const amountValue = Number(ext.total_amount || ext.invoice_amount || 0);
      const invoiceDate = toInputDate(ext.invoice_date);
      const rows = Array.isArray(ext.items) && ext.items.length > 0
        ? ext.items.map((item) => ({
            desc: item.description || ext.notes || "Invoice item",
            qty: Number(item.qty || 1),
            rate: Number(item.price || item.amount || 0),
            total: Number(item.amount || item.price || 0),
          }))
        : [{ desc: ext.notes || "Invoice items", qty: 1, rate: amountValue, total: amountValue }];

      setResult({
        customerName:  ext.customer_name || "Unknown Customer",
        customerPhone: ext.customer_phone,
        gstin:         ext.customer_gstin || ext.seller_gstin || "",
        invoiceNo:     ext.invoice_number || "",
        amount:        fmtAmount(amountValue),
        amountValue,
        date:          invoiceDate,
        dueDate:       ext.due_date ? toInputDate(ext.due_date) : addDays(invoiceDate, 30),
        supplierName:  ext.supplier_name,
        notes:         ext.notes,
        items:         rows,
      });
    } catch (err) {
      setResult(null);
      setError(err instanceof Error ? err.message : "AI scan failed. Please try a clearer photo.");
    }
    setStage("done");
  };

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) handleFile(f);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const f = e.dataTransfer.files?.[0];
    if (f) handleFile(f);
  };

  const reset = () => { setStage("idle"); setResult(null); setPreview(null); setSaved(false); setError(null); };

  const saveInvoice = async () => {
    if (!result) return;
    if (!result.customerName || !result.amountValue) {
      setError("Customer name and amount are required before saving.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await api.invoices.create({
        customer_name: result.customerName,
        customer_phone: result.customerPhone,
        invoice_amount: result.amountValue,
        invoice_date: result.date,
        due_date: result.dueDate,
        invoice_number: result.invoiceNo || undefined,
        notes: result.notes || result.items.map(i => `${i.qty} x ${i.desc}`).join("; "),
      });
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save invoice.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="p-6 space-y-6 max-w-4xl mx-auto">

        {/* Header */}
        <div>
          <h1 className="text-xl font-bold text-primary">GST Invoice Scanner</h1>
          <p className="text-sm text-muted mt-0.5">Photo a paper invoice — AI extracts all details in seconds</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Upload Zone */}
          <div className="space-y-4">
            <div
              onDrop={onDrop}
              onDragOver={e => e.preventDefault()}
              className={["card-premium border-2 border-dashed flex flex-col items-center justify-center p-10 text-center cursor-pointer transition-all min-h-[280px]",
                stage === "idle" ? "border-border hover:border-accent/50 hover:bg-accent-dim/20" : "border-accent/30 bg-accent-dim/10",
              ].join(" ")}
              onClick={() => stage === "idle" && fileRef.current?.click()}
            >
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onFileChange} />

              {stage === "idle" && (
                <>
                  <div className="w-14 h-14 rounded-2xl bg-surface-3 flex items-center justify-center mb-4">
                    <FiCamera size={24} className="text-muted" />
                  </div>
                  <p className="text-sm font-semibold text-primary mb-1">Drop invoice image here</p>
                  <p className="text-xs text-muted mb-4">or click to browse · JPG or PNG</p>
                  <Button size="sm" icon={<FiUpload size={13}/>} variant="secondary">Choose File</Button>
                </>
              )}

              {stage === "uploading" && (
                <>
                  {preview && <img src={preview} alt="Invoice" className="max-h-48 rounded-xl mb-3 object-contain" />}
                  <p className="text-xs text-muted animate-pulse">Uploading...</p>
                </>
              )}

              {stage === "scanning" && (
                <>
                  {preview && <img src={preview} alt="Invoice" className="max-h-48 rounded-xl mb-3 object-contain opacity-60" />}
                  <div className="flex items-center gap-2">
                    <FiZap size={14} className="text-accent animate-pulse" />
                    <p className="text-xs text-accent font-semibold animate-pulse">AI scanning invoice...</p>
                  </div>
                  <p className="text-2xs text-muted mt-1">Extracting customer, amount, GSTIN, line items</p>
                </>
              )}

              {stage === "done" && (
                <>
                  {preview && <img src={preview} alt="Invoice" className="max-h-48 rounded-xl mb-3 object-contain" />}
                  {error ? (
                    <p className="text-xs font-semibold text-danger max-w-xs">{error}</p>
                  ) : (
                    <div className="flex items-center gap-2 text-success">
                      <FiCheck size={14} />
                      <p className="text-xs font-semibold">Scan complete!</p>
                    </div>
                  )}
                  <button onClick={e => { e.stopPropagation(); reset(); }} className="mt-2 text-2xs text-muted hover:text-primary underline flex items-center gap-1">
                    <FiRefreshCw size={10}/> Scan another
                  </button>
                </>
              )}
            </div>

            {/* How it works */}
            <div className="card-premium p-4">
              <p className="text-xs font-bold text-primary mb-3">How it works</p>
              <div className="space-y-2.5">
                {[
                  { step: "1", text: "Take a clear photo of any GST invoice" },
                  { step: "2", text: "Northmore reads the photo and fills in the invoice details" },
                  { step: "3", text: "Review extracted data and save to collections" },
                ].map(s => (
                  <div key={s.step} className="flex items-start gap-3">
                    <span className="w-5 h-5 rounded-full bg-accent-dim text-accent text-2xs font-bold flex items-center justify-center shrink-0">{s.step}</span>
                    <p className="text-xs text-secondary">{s.text}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Extracted Data */}
          <div>
            {!result ? (
              <div className="card-premium p-8 flex flex-col items-center justify-center text-center min-h-[280px]">
                <FiFileText size={32} className="text-muted mb-3" />
                <p className="text-sm text-muted">Extracted invoice data will appear here</p>
              </div>
            ) : (
              <div className="card-premium overflow-hidden">
                <div className="p-4 border-b border-border flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <FiZap size={13} className="text-accent" />
                    <p className="text-sm font-bold text-primary">Extracted Data</p>
                  </div>
                  <Badge variant="success">AI Verified</Badge>
                </div>

                <div className="p-4 space-y-3">
                  {[
                    { label: "Customer Name", value: result.customerName },
                    { label: "GSTIN",         value: result.gstin || "Not found" },
                    { label: "Invoice No",    value: result.invoiceNo || "Not found" },
                    { label: "Amount",        value: `₹${result.amount}` },
                    { label: "Invoice Date",  value: result.date },
                    { label: "Due Date",      value: result.dueDate },
                  ].map(f => (
                    <div key={f.label} className="flex items-center justify-between gap-2">
                      <p className="text-xs text-muted shrink-0">{f.label}</p>
                      <p className="text-xs font-semibold text-primary text-right truncate">{f.value}</p>
                    </div>
                  ))}
                </div>

                {/* Line Items */}
                <div className="border-t border-border">
                  <div className="px-4 py-2 bg-surface-2">
                    <p className="text-2xs font-bold text-muted uppercase tracking-wider">Line Items</p>
                  </div>
                  <div className="divide-y divide-border/50">
                    {result.items.map((item, i) => (
                      <div key={i} className="px-4 py-2 flex items-center justify-between gap-2">
                        <p className="text-xs text-secondary truncate flex-1">{item.desc}</p>
                        <p className="text-xs font-mono font-semibold text-primary shrink-0">
                          ₹{item.total.toLocaleString()}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="p-4 border-t border-border flex gap-2">
                  {saved ? (
                    <div className="flex items-center gap-2 text-success">
                      <FiCheck size={14}/> <p className="text-sm font-semibold">Saved to Collections!</p>
                    </div>
                  ) : (
                    <>
                      <Button fullWidth onClick={saveInvoice} disabled={saving} icon={<FiCheck size={13}/>}>
                        {saving ? "Saving..." : "Save to Collections"}
                      </Button>
                      <Button variant="secondary" size="md" icon={<FiRefreshCw size={13}/>} onClick={reset} />
                    </>
                  )}
                </div>
                {error && (
                  <div className="px-4 pb-4">
                    <p className="text-xs text-danger">{error}</p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

      </div>
    </DashboardLayout>
  );
}
