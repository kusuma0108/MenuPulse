import { CartItem } from '../types/menuPulse';

export interface WhatsAppOrderPayload {
  restaurantName: string;
  whatsappNumber: string;
  tableNumber: string;
  customerName: string;
  items: CartItem[];
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  currencySymbol: string;
  notes?: string;
}

export function formatWhatsAppOrderMessage(payload: WhatsAppOrderPayload): string {
  const lines: string[] = [
    `*New Order via MenuPulse — ${payload.restaurantName}*`,
    `Table: *${payload.tableNumber || 'Takeaway'}*`,
    `Guest: ${payload.customerName || 'Guest'}`,
    '',
    '*Items:*',
  ];

  payload.items.forEach((item, idx) => {
    const unitExtras = item.selectedCustomisations.reduce((s, c) => s + c.priceDelta, 0);
    const lineTotal = (item.basePrice + unitExtras) * item.quantity;
    lines.push(
      `${idx + 1}. ${item.quantity}x ${item.name} — ${payload.currencySymbol}${lineTotal}`
    );
    if (item.selectedCustomisations.length > 0) {
      lines.push(
        `   _${item.selectedCustomisations.map((c) => c.optionLabel).join(', ')}_`
      );
    }
    if (item.specialInstructions) {
      lines.push(`   Note: ${item.specialInstructions}`);
    }
  });

  lines.push('');
  lines.push(`Subtotal: ${payload.currencySymbol}${payload.subtotal.toFixed(0)}`);
  lines.push(`Taxes & Charges: ${payload.currencySymbol}${payload.taxAmount.toFixed(0)}`);
  lines.push(`*Total: ${payload.currencySymbol}${payload.totalAmount.toFixed(0)}*`);

  if (payload.notes) {
    lines.push(`Kitchen Note: ${payload.notes}`);
  }

  return lines.join('\n');
}

export function buildWhatsAppDeepLink(whatsappNumber: string, message: string): string {
  const cleanDigits = whatsappNumber.replace(/[^\d]/g, '');
  return `https://wa.me/${cleanDigits}?text=${encodeURIComponent(message)}`;
}
