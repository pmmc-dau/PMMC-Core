import { useParams } from "react-router";
import { EquipmentForm } from "@/components/equipment-form";
import { NoPage } from "@/components/ui";
import { useEquipment } from "@/lib/equipment";

export default function EditItem() {
  const { id } = useParams();
  const items = useEquipment();
  const item = items.data?.find((one) => one.id === Number(id));

  if (!item || !items.fresh) return <NoPage loads={[items]} gone={items.fresh && !item ? "Can't find this item. It may have been deleted" : undefined}>Couldn't open this item</NoPage>;
  return <EquipmentForm key={id} item={item} />;
}
