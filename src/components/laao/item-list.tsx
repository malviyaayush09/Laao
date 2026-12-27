import { formatInr } from "@/lib/money";

export interface PickupItem { id: string; name: string; quantity: number; valuePaise: number }

/** What the shopper says is inside, line by line, with the declared total. */
export function ItemList({ items, totalLabel }: { items: PickupItem[]; totalLabel: string }) {
  return (
    <dl className="sum">
      {items.map((i) => (
        <div key={i.id}><dt className="min-w-0 break-words">{i.quantity > 1 ? `${i.quantity} × ` : ""}{i.name}</dt><dd>{formatInr(i.valuePaise * i.quantity)}</dd></div>
      ))}
      <div className="sum-total"><dt>{totalLabel}</dt><dd>{formatInr(items.reduce((sum, i) => sum + i.valuePaise * i.quantity, 0))}</dd></div>
    </dl>
  );
}
