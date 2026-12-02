import { requireRestaurantAccess } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { must } from "@/lib/dashboard-data";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Badge, Card, EmptyState, Field, inputClass } from "@/components/ui";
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

  return (
    <div className="space-y-6">
      <p className="text-sm text-slate-600">
        The AI will only offer items on this list, at these prices. Mark an item “sold out” and the AI stops offering
        it immediately.
      </p>

      <datalist id="menu-categories">
        {categories.map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>

      <Card>
        <h2 className="mb-4 font-semibold">Add an item</h2>
        <ActionForm action={saveMenuItem} resetOnSuccess className="space-y-4">
          <input type="hidden" name="restaurant_id" value={restaurant.id} />
          <MenuItemFields />
          <SubmitButton>Add item</SubmitButton>
        </ActionForm>
      </Card>

      {items.length === 0 ? (
        <EmptyState>Your menu is empty. Add your first item above.</EmptyState>
      ) : (
        grouped.map(({ cat, items }) => (
          <section key={cat}>
            <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">{cat}</h3>
            <Card className="p-0 sm:p-0">
              <ul className="divide-y divide-slate-100">
                {items.map((item) => (
                  <li key={item.id} className="px-4 py-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className={`font-medium ${item.is_available ? "" : "text-slate-400 line-through"}`}>
                          {item.name} <span className="font-normal text-slate-600">· {formatMoney(item.price)}</span>
                        </p>
                        {item.description ? <p className="text-sm text-slate-500">{item.description}</p> : null}
                        <div className="mt-1 flex flex-wrap gap-1">
                          {!item.is_available ? <Badge tone="red">sold out</Badge> : null}
                          {item.dietary_tags.map((t) => (
                            <Badge key={t} tone="green">
                              {t}
                            </Badge>
                          ))}
                        </div>
                      </div>
                      <ActionForm action={toggleMenuItem}>
                        <input type="hidden" name="restaurant_id" value={restaurant.id} />
                        <input type="hidden" name="id" value={item.id} />
                        <input type="hidden" name="available" value={String(!item.is_available)} />
                        <SubmitButton variant="secondary">
                          {item.is_available ? "Mark sold out" : "Make available"}
                        </SubmitButton>
                      </ActionForm>
                    </div>

                    <details className="mt-2">
                      <summary className="cursor-pointer text-sm text-slate-500 hover:text-slate-900">Edit</summary>
                      <ActionForm action={saveMenuItem} className="mt-3 space-y-4">
                        <input type="hidden" name="restaurant_id" value={restaurant.id} />
                        <input type="hidden" name="id" value={item.id} />
                        <MenuItemFields item={item} />
                        <SubmitButton>Save</SubmitButton>
                      </ActionForm>
                      <ActionForm action={deleteMenuItem} className="mt-2" confirmMessage={`Remove “${item.name}” from the menu?`}>
                        <input type="hidden" name="restaurant_id" value={restaurant.id} />
                        <input type="hidden" name="id" value={item.id} />
                        <SubmitButton variant="danger">Remove item</SubmitButton>
                      </ActionForm>
                    </details>
                  </li>
                ))}
              </ul>
            </Card>
          </section>
        ))
      )}
    </div>
  );
}

function MenuItemFields({ item }: { item?: MenuItem }) {
  return (
    <div className="grid gap-4 sm:grid-cols-6">
      <Field label="Name" className="sm:col-span-3">
        <input name="name" required defaultValue={item?.name} className={inputClass} placeholder="Classic Burger" />
      </Field>
      <Field label="Category" className="sm:col-span-2">
        <input
          name="category"
          required
          list="menu-categories"
          defaultValue={item?.category}
          className={inputClass}
          placeholder="Burgers"
        />
      </Field>
      <Field label="Price ($)" className="sm:col-span-1">
        <input
          name="price"
          type="number"
          step="0.01"
          min="0"
          required
          defaultValue={item?.price}
          className={inputClass}
          placeholder="13.50"
        />
      </Field>
      <Field label="Description" className="sm:col-span-4">
        <input name="description" defaultValue={item?.description ?? ""} className={inputClass} />
      </Field>
      <Field label="Dietary tags" hint="Comma separated: vegan, vegetarian, gluten-free" className="sm:col-span-2">
        <input name="dietary_tags" defaultValue={item?.dietary_tags.join(", ")} className={inputClass} />
      </Field>
      <label className="flex items-center gap-2 text-sm sm:col-span-6">
        <input type="checkbox" name="is_available" defaultChecked={item?.is_available ?? true} /> Available today
      </label>
    </div>
  );
}
