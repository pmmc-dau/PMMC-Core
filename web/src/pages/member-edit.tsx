import { useParams } from "react-router";
import { MemberForm } from "@/components/member-form";
import { NoPage } from "@/components/ui";
import { useTeam } from "@/lib/team";

export default function EditMember() {
  const { id } = useParams();
  const team = useTeam();
  const member = team.data?.find((one) => one.id === Number(id));

  if (!member || !team.fresh) return <NoPage loads={[team]} gone={team.fresh && !member ? "Can't find this member" : undefined}>Couldn't open this member</NoPage>;
  return <MemberForm key={id} member={member} />;
}
