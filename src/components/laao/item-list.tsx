import { formatInr } from "@/lib/money";

export interface PickupItem { id: string; name: string; quantity: number; valuePaise: number }

/** What the shopper says is inside, line by line, with the declared total. */
export function ItemList({ items, totalLabel }: { items: PickupItem[]; totalLabel: string }) {
  return (
    <ul>
      {items.map((i) => (
        <li key={i.id} className="flex items-baseline justify-between gap-4 border-b border-line py-2.5 text-sm">
          <span className="min-w-0 break-words">{i.quantity > 1 ? `${i.quantity} × ` : ""}{i.name}</span><span className="tabular-nums">{formatInr(i.valuePaise * i.quantity)}</span>
        </li>
      ))}
      <li className="flex items-baseline justify-between gap-4 py-2.5 font-extrabold"><span>{totalLabel}</span><span className="tabular-nums">{formatInr(items.reduce((sum, i) => sum + i.valuePaise * i.quantity, 0))}</span></li>
    </ul>
  );
}
