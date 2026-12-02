import Link from "next/link";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Card, PageHeader } from "@/components/ui";
import { RestaurantFields } from "@/components/restaurant-fields";
import { createRestaurant } from "../../actions";

export const metadata = { title: "Add restaurant" };

export default function NewRestaurantPage() {
  return (
    <>
      <Link href="/admin" className="text-sm text-slate-500 hover:text-slate-900">
        ← All restaurants
      </Link>
      <PageHeader title="Add a restaurant" subtitle="You can add the menu, hours and FAQs on the next screen." />
      <Card>
        <ActionForm action={createRestaurant} className="space-y-5">
          <RestaurantFields admin restaurant={{ status: "trial", plan: "starter" }} />
          <SubmitButton>Create restaurant</SubmitButton>
        </ActionForm>
      </Card>
    </>
  );
}
