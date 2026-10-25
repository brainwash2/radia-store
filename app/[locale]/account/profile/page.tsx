import { requireAccountPage } from '@/lib/auth/require-user';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { listActiveWilayas } from '@/lib/geo/wilayas';
import { ProfileAddressForm } from '@/components/account/profile-address-form';
import { AccountRequestsPanel } from '@/components/account/account-requests-panel';

export default async function AccountProfilePage() {
  const user = await requireAccountPage('/account/profile');
  const supabase = await createSupabaseServerClient();
  const [{ data: profile }, wilayas] = await Promise.all([
    supabase.from('profiles').select('full_name, address_wilaya_code, address_commune, address_line, address_delivery_type').eq('id', user.id).maybeSingle(),
    listActiveWilayas(),
  ]);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-serif text-3xl">Profil & adresse</h1>
        <p className="mt-2 text-sm text-muted-foreground">Enregistrez une adresse pour la pré-remplir à votre prochaine commande.</p>
      </div>

      <ProfileAddressForm
        wilayas={wilayas}
        initial={{
          fullName: profile?.full_name ?? '',
          wilayaCode: profile?.address_wilaya_code ?? null,
          commune: profile?.address_commune ?? '',
          addressLine: profile?.address_line ?? '',
          deliveryType: profile?.address_delivery_type ?? 'home',
        }}
      />

      <AccountRequestsPanel />
    </div>
  );
}
