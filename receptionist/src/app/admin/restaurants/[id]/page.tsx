import Link from "next/link";
import { requireRestaurantAccess } from "@/lib/auth";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Card, Field, PageHeader, inputClass } from "@/components/ui";
import { RestaurantFields } from "@/components/restaurant-fields";
import { createOwnerLogin, deleteRestaurant, updateRestaurant } from "../../actions";

export const metadata = { title: "Edit restaurant" };

export default async function EditRestaurantPage({ params, searchParams }: PageProps<"/admin/restaurants/[id]">) {
  const { id } = await params;
  const { created } = await searchParams;
  const { restaurant } = await requireRestaurantAccess(id); // the admin layout already checked you are admin

  return (
    <>
      <Link href="/admin" className="text-sm text-slate-500 hover:text-slate-900">
        ← All restaurants
      </Link>
      <PageHeader
        title={restaurant.name}
        subtitle={
          created ? "Restaurant created! Next: create the owner's login and fill in the menu." : `/${restaurant.slug}`
        }
        action={
          <Link
            href={`/dashboard/${restaurant.id}`}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium hover:bg-slate-50"
          >
            Open restaurant dashboard (menu, hours, FAQs) →
          </Link>
        }
      />

      <div className="space-y-6">
        <Card>
          <h2 className="mb-4 font-semibold">Details</h2>
          <ActionForm action={updateRestaurant} className="space-y-5">
            <input type="hidden" name="id" value={restaurant.id} />
            <RestaurantFields admin restaurant={restaurant} />
            <SubmitButton>Save changes</SubmitButton>
          </ActionForm>
        </Card>

        <Card>
          <h2 className="font-semibold">Owner login</h2>
          <p className="mb-4 mt-1 text-sm text-slate-500">
            Creates a login for the owner with a temporary password (or resets it if they forgot). Send them the
            password and the link to <code>/login</code>.
          </p>
          <ActionForm action={createOwnerLogin} className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <input type="hidden" name="id" value={restaurant.id} />
            <Field label="Owner email" className="flex-1">
              <input
                name="email"
                type="email"
                required
                defaultValue={restaurant.owner_email ?? ""}
                className={inputClass}
              />
            </Field>
            <SubmitButton variant="secondary">Create login / reset password</SubmitButton>
          </ActionForm>
        </Card>

        <Card className="border-red-200">
          <h2 className="font-semibold text-red-700">Remove restaurant</h2>
          <p className="mb-4 mt-1 text-sm text-slate-500">
            Permanently removes the restaurant and ALL its menu, FAQs, conversations, reservations and orders. This
            cannot be undone. Tip: set the status to “paused” instead if you might need the data later.
          </p>
          <ActionForm action={deleteRestaurant} className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <input type="hidden" name="id" value={restaurant.id} />
            <Field label={`Type “${restaurant.name}” to confirm`} className="flex-1">
              <input name="confirm_name" className={inputClass} autoComplete="off" />
            </Field>
            <SubmitButton variant="danger">Remove forever</SubmitButton>
          </ActionForm>
        </Card>
      </div>
    </>
  );
}
