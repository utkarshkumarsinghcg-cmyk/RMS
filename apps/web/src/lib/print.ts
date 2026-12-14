import type { ApiInvoice, Branding, Business } from './types';
import { formatDate, formatDateTime, methodLabel, money, titleCase } from './format';

function esc(value: unknown) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export interface ReceiptContext {
  businessName?: string;
  branchName?: string;
  branchAddress?: string;
  currency?: string;
  taxSettings?: Business['taxSettings'];
  branding?: Branding;
}

/**
 * Opens a self-contained 80mm receipt in a new window and sends it to the printer.
 * The dashboard is left untouched so nothing else in the shell prints.
 */
export function printInvoiceReceipt(invoice: ApiInvoice, context: ReceiptContext = {}) {
  if (typeof window === 'undefined') return false;

  const currency = context.currency || 'INR';
  const fmt = (paise: number) => money(paise, currency);
  const balance = invoice.grandTotal - invoice.paidAmount;

  const rows = invoice.items
    .map(
      (item) => `
        <tr>
          <td class="qty">${item.quantity}×</td>
          <td>
            <div class="name">${esc(item.nameSnapshot)}</div>
            ${
              item.modifiers && item.modifiers.length
                ? `<div class="mods">${item.modifiers.map((m) => esc(m.optionName)).join(' · ')}</div>`
                : ''
            }
            ${item.taxRateSnapshot ? `<div class="mods">GST ${item.taxRateSnapshot}%</div>` : ''}
          </td>
          <td class="amt">${fmt(item.lineTotal)}</td>
        </tr>`
    )
    .join('');

  const payments = (invoice.payments || [])
    .map(
      (p) => `
        <div class="line">
          <span>${esc(methodLabel[p.method] || titleCase(p.method))}${p.reference ? ` · ${esc(p.reference)}` : ''}</span>
          <span>${fmt(p.amount)}</span>
        </div>`
    )
    .join('');

  const refunds = (invoice.refunds || [])
    .map(
      (r) => `
        <div class="line refund">
          <span>Refund · ${esc(r.reason)}</span>
          <span>−${fmt(r.amount)}</span>
        </div>`
    )
    .join('');

  const taxSettings = context.taxSettings;
  const footer = context.branding?.receiptFooter || 'Thank you. Please visit again.';

  const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>${esc(invoice.invoiceNumber)}</title>
<style>
  @page { size: 80mm auto; margin: 6mm; }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    font-family: "Courier New", ui-monospace, monospace;
    font-size: 11px;
    line-height: 1.5;
    color: #111;
  }
  .brand { text-align: center; font-family: Georgia, "Times New Roman", serif; }
  .brand h1 { margin: 0 0 2px; font-size: 19px; letter-spacing: -0.02em; }
  .brand .tag { font-size: 9px; letter-spacing: 0.14em; text-transform: uppercase; color: #555; }
  .meta { text-align: center; margin: 10px 0 8px; }
  .meta .inv { font-size: 12px; font-weight: bold; letter-spacing: 0.04em; }
  .meta .sub { font-size: 9px; color: #555; }
  hr { border: 0; border-top: 1px dashed #999; margin: 8px 0; }
  table { width: 100%; border-collapse: collapse; }
  td { vertical-align: top; padding: 2px 0; }
  td.qty { width: 24px; color: #555; }
  td.amt { text-align: right; white-space: nowrap; }
  .name { font-weight: bold; }
  .mods { color: #666; font-size: 9px; }
  .line { display: flex; justify-content: space-between; gap: 8px; }
  .total { display: flex; justify-content: space-between; font-size: 13px; font-weight: bold; padding-top: 3px; }
  .muted { color: #555; }
  .refund { color: #7c2a2e; }
  .note { margin: 8px 0; font-size: 9px; color: #555; text-align: center; }
  .foot { text-align: center; font-size: 9px; color: #555; margin-top: 10px; }
  .foot .mark { font-family: Georgia, serif; font-size: 10px; letter-spacing: 0.16em; text-transform: uppercase; color: #111; margin-top: 4px; }
</style>
</head>
<body>
  <div class="brand">
    <h1>${esc(context.businessName || 'Mise')}</h1>
    ${context.branding?.tagline ? `<div class="tag">${esc(context.branding.tagline)}</div>` : ''}
  </div>

  <div class="meta">
    ${context.branchName ? `<div>${esc(context.branchName)}</div>` : ''}
    ${context.branchAddress ? `<div class="muted">${esc(context.branchAddress)}</div>` : ''}
    ${taxSettings?.gstin ? `<div class="muted">GSTIN ${esc(taxSettings.gstin)}</div>` : ''}
    <div class="inv">${esc(invoice.invoiceNumber)}</div>
    <div class="sub">${esc(formatDateTime(invoice.issuedAt))}${invoice.customerName ? ` · ${esc(invoice.customerName)}` : ''}</div>
    ${invoice.customerPhone ? `<div class="sub">${esc(invoice.customerPhone)}</div>` : ''}
  </div>

  <hr />

  <table>
    ${rows}
  </table>

  <hr />

  <div class="line muted"><span>Subtotal</span><span>${fmt(invoice.subtotal)}</span></div>
  ${invoice.taxTotal ? `<div class="line muted"><span>Tax</span><span>${fmt(invoice.taxTotal)}</span></div>` : ''}
  ${invoice.serviceCharge ? `<div class="line muted"><span>Service charge</span><span>${fmt(invoice.serviceCharge)}</span></div>` : ''}
  ${invoice.discountTotal ? `<div class="line muted"><span>Discount</span><span>−${fmt(invoice.discountTotal)}</span></div>` : ''}
  <div class="total"><span>Total</span><span>${fmt(invoice.grandTotal)}</span></div>

  ${payments ? `<hr /><div class="muted" style="font-size:9px;letter-spacing:.08em;text-transform:uppercase">Payments</div>${payments}` : ''}
  ${refunds ? `<div style="margin-top:4px">${refunds}</div>` : ''}

  <div class="line" style="margin-top:6px">
    <span>${balance > 0 ? 'Balance due' : 'Paid in full'}</span>
    <span>${fmt(Math.max(0, balance))}</span>
  </div>

  <div class="note">${esc(invoice.status === 'paid' ? 'Settled' : titleCase(invoice.status))} · ${esc(formatDate(invoice.issuedAt))}</div>
  <div class="foot">
    ${esc(footer)}
    <div class="mark">${esc(context.branding?.logoUrl ? context.businessName || 'Mise' : 'Mise · in place')}</div>
  </div>
</body>
</html>`;

  const win = window.open('', '_blank', 'width=460,height=700');
  if (!win) return false;
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
  // Give the new document a tick to lay out before printing.
  setTimeout(() => {
    try {
      win.print();
    } finally {
      // Leave the window open on print dialogs that keep the page alive.
    }
  }, 120);
  return true;
}
