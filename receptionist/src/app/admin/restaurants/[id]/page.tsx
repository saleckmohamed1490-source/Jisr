import { ExternalLink, KeyRound, Store, Trash2 } from "lucide-react";
import { requireRestaurantAccess } from "@/lib/auth";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Badge, ButtonLink, Card, CardHeader, Field, PageHeader, inputClass } from "@/components/ui";
import { RestaurantFields } from "@/components/restaurant-fields";
import { trialInfo } from "@/lib/format";
import { createOwnerLogin, deleteRestaurant, updateRestaurant } from "../../actions";

export const metadata = { title: "Edit restaurant" };

export default async function EditRestaurantPage({ params, searchParams }: PageProps<"/admin/restaurants/[id]">) {
  const { id } = await params;
  const { created } = await searchParams;
  const { restaurant } = await requireRestaurantAccess(id); // the admin layout already checked you are admin
  const t = trialInfo(restaurant.status, restaurant.trial_ends_at);

  return (
    <>
      <PageHeader
        back={{ href: "/admin", label: "All restaurants" }}
        title={restaurant.name}
        subtitle={
          <span className="inline-flex items-center gap-2">
            <Badge tone={t.tone} dot>
              {t.label}
            </Badge>
            <span>/{restaurant.slug}</span>
          </span>
        }
        action={
          <ButtonLink href={`/dashboard/${restaurant.id}`} variant="secondary">
            Open restaurant dashboard <ExternalLink className="size-4" />
          </ButtonLink>
        }
      />

      {created ? (
        <div className="mb-6 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          🎉 Restaurant created! Next: create the owner&apos;s login below, then fill in the menu, hours and FAQs from the
          restaurant dashboard.
        </div>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader icon={Store} title="Details" />
          <ActionForm action={updateRestaurant} className="space-y-6">
            <input type="hidden" name="id" value={restaurant.id} />
            <RestaurantFields admin restaurant={restaurant} />
            <SubmitButton>Save changes</SubmitButton>
          </ActionForm>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader
              icon={KeyRound}
              title="Owner login"
              description="Creates the owner's login with a temporary password, or resets it if they forgot."
            />
            <ActionForm action={createOwnerLogin} className="space-y-3">
              <input type="hidden" name="id" value={restaurant.id} />
              <Field label="Owner email">
                <input name="email" type="email" required defaultValue={restaurant.owner_email ?? ""} className={inputClass} />
              </Field>
              <SubmitButton variant="secondary" className="w-full">
                Create login / reset password
              </SubmitButton>
            </ActionForm>
          </Card>

          <Card className="border-rose-200/80">
            <div className="mb-4 flex items-start gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-600 ring-1 ring-rose-100">
                <Trash2 className="size-[18px]" />
              </span>
              <div>
                <h2 className="text-[15px] font-semibold text-zinc-900">Remove restaurant</h2>
                <p className="mt-0.5 text-sm text-zinc-500">
                  Permanently removes all its data. Tip: set the status to “paused” instead if you might need it later.
                </p>
              </div>
            </div>
            <ActionForm action={deleteRestaurant} className="space-y-3">
              <input type="hidden" name="id" value={restaurant.id} />
              <Field label={`Type “${restaurant.name}” to confirm`}>
                <input name="confirm_name" className={inputClass} autoComplete="off" />
              </Field>
              <SubmitButton variant="danger" className="w-full">
                Remove forever
              </SubmitButton>
            </ActionForm>
          </Card>
        </div>
      </div>
    </>
  );
}
