import { ProfileForm } from "@/components/AccountForms";
import { SettingPage } from "@/components/Settings";
import { accountFor } from "@/lib/account";
import { worldCountries } from "@/lib/world";

export const metadata = { title: "Profil" };

export default async function Page() {
  const { user } = await accountFor("/dashboard/compte/profil");
  return (
    <SettingPage title="Profil">
      <div className="panel">
        <ProfileForm name={user.name ?? ""} country={user.country ?? ""} countries={worldCountries().map((c) => ({ value: c.code, label: c.name, flag: c.code }))} />
      </div>
    </SettingPage>
  );
}
