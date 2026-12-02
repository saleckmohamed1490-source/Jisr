import { Pencil, Plus, UtensilsCrossed } from "lucide-react";
import { requireRestaurantAccess } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { must } from "@/lib/dashboard-data";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Badge, Card, CardHeader, EmptyState, Field, PageHeader, inputClass } from "@/components/ui";
import { formatMoney } from "@/lib/format";
import type { MenuItem } from "@/lib/types";
import { deleteMenuItem, saveMenuItem, toggleMenuItem } from "../actions";

export const metadata = { title: "Menu" };

export default async function MenuPage({ params }: PageProps<"/dashboard/[restaurantId]/menu">) {
  const { restaurantId } = await params;
  const { restaurant } = await requireRestaurantAccess(restaurantId);
  const items = must<MenuItem[]>(
    await supabaseAdmin()
      .from("menu_items")
      .select("*")
      .eq("restaurant_id", restaurant.id)
      .order("category")
      .order("sort_order")
      .order("name"),
    "menu.list_failed",
    { restaurantId },
  );

  const categories = [...new Set(items.map((i) => i.category))];
  const grouped = categories.map((cat) => ({ cat, items: items.filter((i) => i.category === cat) }));
  const soldOut = items.filter((i) => !i.is_available).length;

  return (
    <>
      <PageHeader
        title="Menu"
        subtitle={`${items.length} items in ${categories.length} categories${soldOut ? ` · ${soldOut} sold out` : ""}. The AI only offers these items, at these prices.`}
      />

      <datalist id="menu-categories">
        {categories.map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>

      <Card className="mb-8">
        <CardHeader icon={Plus} title="Add an item" description="Switch an item to “sold out” and the AI stops offering it instantly." />
        <ActionForm action={saveMenuItem} resetOnSuccess className="space-y-4">
          <input type="hidden" name="restaurant_id" value={restaurant.id} />
          <MenuItemFields />
          <SubmitButton>
            <Plus className="size-4" /> Add item
          </SubmitButton>
        </ActionForm>
      </Card>

      {items.length === 0 ? (
        <EmptyState icon={UtensilsCrossed} title="Your menu is empty">
          Add your first item above.
        </EmptyState>
      ) : (
        <div className="space-y-6">
          {grouped.map(({ cat, items }) => (
            <Card key={cat} padded={false} className="overflow-hidden">
              <div className="flex items-center justify-between border-b border-zinc-100 bg-zinc-50/70 px-5 py-3">
                <h3 className="text-sm font-semibold text-zinc-900">{cat}</h3>
                <span className="text-xs text-zinc-500">{items.length} items</span>
              </div>
              <ul className="divide-y divide-zinc-100">
                {items.map((item) => (
                  <li key={item.id} className="px-5 py-4">
                    <div className="flex items-start gap-4">
                      <div className="min-w-0 flex-1">
                        <p className={`font-medium ${item.is_available ? "text-zinc-900" : "text-zinc-400 line-through"}`}>
                          {item.name}
                        </p>
                        {item.description ? <p className="mt-0.5 text-sm text-zinc-500">{item.description}</p> : null}
                        {item.dietary_tags.length ? (
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            {item.dietary_tags.map((t) => (
                              <Badge key={t} tone="green">
                                {t}
                              </Badge>
                            ))}
                          </div>
                        ) : null}
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-2 sm:flex-row sm:items-center sm:gap-4">
                        <span className="font-semibold tabular-nums text-zinc-900">{formatMoney(item.price)}</span>
                        <ActionForm action={toggleMenuItem}>
                          <input type="hidden" name="restaurant_id" value={restaurant.id} />
                          <input type="hidden" name="id" value={item.id} />
                          <input type="hidden" name="available" value={String(!item.is_available)} />
                          <button
                            type="submit"
                            title={item.is_available ? "Mark sold out" : "Make available"}
                            className="group flex items-center gap-2 text-xs font-medium"
                          >
                            <span
                              className={`relative h-5 w-9 rounded-full transition ${
                                item.is_available ? "bg-emerald-500" : "bg-zinc-300"
                              }`}
                            >
                              <span
                                className={`absolute top-0.5 size-4 rounded-full bg-white shadow transition-all ${
                                  item.is_available ? "left-[18px]" : "left-0.5"
                                }`}
                              />
                            </span>
                            <span className={`w-16 text-left ${item.is_available ? "text-emerald-700" : "text-rose-600"}`}>
                              {item.is_available ? "Available" : "Sold out"}
                            </span>
                          </button>
                        </ActionForm>
                      </div>
                    </div>

                    <details className="group mt-2">
                      <summary className="inline-flex cursor-pointer list-none items-center gap-1 text-xs font-medium text-zinc-500 hover:text-indigo-600">
                        <Pencil className="size-3" /> Edit
                      </summary>
                      <div className="mt-3 rounded-xl border border-zinc-200 bg-zinc-50/60 p-4">
                        <ActionForm action={saveMenuItem} className="space-y-4">
                          <input type="hidden" name="restaurant_id" value={restaurant.id} />
                          <input type="hidden" name="id" value={item.id} />
                          <MenuItemFields item={item} />
                          <SubmitButton>Save changes</SubmitButton>
                        </ActionForm>
                        <ActionForm action={deleteMenuItem} className="mt-3" confirmMessage={`Remove “${item.name}” from the menu?`}>
                          <input type="hidden" name="restaurant_id" value={restaurant.id} />
                          <input type="hidden" name="id" value={item.id} />
                          <SubmitButton variant="danger">Remove item</SubmitButton>
                        </ActionForm>
                      </div>
                    </details>
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}

function MenuItemFields({ item }: { item?: MenuItem }) {
  return (
    <div className="grid gap-4 sm:grid-cols-6">
      <Field label="Name" className="sm:col-span-3">
        <input name="name" required defaultValue={item?.name} className={inputClass} placeholder="Classic Burger" />
      </Field>
      <Field label="Category" className="sm:col-span-2">
        <input name="category" required list="menu-categories" defaultValue={item?.category} className={inputClass} placeholder="Burgers" />
      </Field>
      <Field label="Price ($)" className="sm:col-span-1">
        <input name="price" type="number" step="0.01" min="0" required defaultValue={item?.price} className={inputClass} placeholder="13.50" />
      </Field>
      <Field label="Description" className="sm:col-span-4">
        <input name="description" defaultValue={item?.description ?? ""} className={inputClass} placeholder="1/2 lb beef, lettuce, tomato…" />
      </Field>
      <Field label="Dietary tags" hint="Comma separated: vegan, vegetarian, gluten-free" className="sm:col-span-2">
        <input name="dietary_tags" defaultValue={item?.dietary_tags.join(", ")} className={inputClass} />
      </Field>
      <label className="flex items-center gap-2 text-sm text-zinc-700 sm:col-span-6">
        <input type="checkbox" name="is_available" defaultChecked={item?.is_available ?? true} className="size-4 accent-indigo-600" />
        Available today
      </label>
    </div>
  );
}
