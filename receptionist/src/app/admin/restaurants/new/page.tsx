import { Store } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Card, CardHeader, PageHeader } from "@/components/ui";
import { RestaurantFields } from "@/components/restaurant-fields";
import { createRestaurant } from "../../actions";

export const metadata = { title: "Add restaurant" };

export default function NewRestaurantPage() {
  return (
    <>
      <PageHeader
        back={{ href: "/admin", label: "All restaurants" }}
        title="Add a restaurant"
        subtitle="Starts a 7-day free trial. You can add the menu, hours and FAQs on the next screen."
      />
      <Card className="max-w-3xl">
        <CardHeader icon={Store} title="Restaurant details" />
        <ActionForm action={createRestaurant} className="space-y-6">
          <RestaurantFields admin restaurant={{ status: "trial", plan: "starter" }} />
          <SubmitButton>Create restaurant</SubmitButton>
        </ActionForm>
      </Card>
    </>
  );
}
