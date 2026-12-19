import { NotificationsForm } from "@/components/AccountForms";
import { SettingPage } from "@/components/Settings";
import { accountFor } from "@/lib/account";

export const metadata = { title: "Notifications" };

export default async function Page() {
  const { user } = await accountFor("/dashboard/compte/notifications");
  return (
    <SettingPage title="Notifications" intro={`Les emails partent vers ${user.email}.`}>
      <div className="panel"><NotificationsForm expiry={user.notifyExpiry} login={user.notifyLogin} /></div>
    </SettingPage>
  );
}
