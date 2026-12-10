import { supabase, type Profile } from './supabase';

export type SignUpResult = { needsProfile: boolean };

function cleanPhone(phone: string): string {
  const digits = phone.replace(/[^\d+]/g, '');
  // Normalize Ghanaian local formats (0XX...) to the +233 international form
  if (digits.startsWith('0')) return `+233${digits.slice(1)}`;
  if (digits.startsWith('233')) return `+${digits}`;
  return digits;
}

/** Buyer quick sign-up: email derived from phone, profile row created. */
export async function buyerSignUp(input: {
  fullName: string;
  phone: string;
  hostel: string;
  password: string;
}): Promise<{ error: string | null }> {
  const email = `${cleanPhone(input.phone)}@cctu-market.app`;

  const { error: signUpError } = await supabase.auth.signUp({
    email,
    password: input.password,
  });
  if (signUpError) {
    if (signUpError.message.includes('already registered')) {
      return { error: 'An account with this phone number already exists. Please sign in.' };
    }
    return { error: signUpError.message };
  }

  const { error: profileError } = await supabase.from('profiles').insert({
    full_name: input.fullName.trim(),
    phone: cleanPhone(input.phone),
    hostel: input.hostel.trim(),
    role: 'buyer',
  });
  if (profileError) return { error: profileError.message };

  return { error: null };
}

export async function signInWithPhone(phone: string, password: string) {
  const email = `${cleanPhone(phone)}@cctu-market.app`;
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  return error?.message ?? null;
}

/**
 * Seller registration: creates the auth account, then atomically claims the
 * one-time reference code (validated server-side), creating the verified
 * shop and seller profile.
 */
export async function sellerRegister(input: {
  fullName: string;
  indexNumber: string;
  shopName: string;
  campusLocation: string;
  phone: string;
  password: string;
  referenceCode: string;
}): Promise<{ error: string | null }> {
  const email = `${cleanPhone(input.phone)}@cctu-market.app`;

  const { error: signUpError } = await supabase.auth.signUp({
    email,
    password: input.password,
  });
  if (signUpError) {
    if (signUpError.message.includes('already registered')) {
      return { error: 'An account with this phone number already exists. Please sign in instead.' };
    }
    return { error: signUpError.message };
  }

  // Claim the reference code server-side (validates unused + unexpired).
  const { data: shopId, error: claimError } = await supabase.rpc('claim_reference_code', {
    p_code: input.referenceCode.trim(),
    p_shop_name: input.shopName.trim(),
    p_campus_location: input.campusLocation,
  });
  if (claimError) return { error: claimError.message };

  const { error: profileError } = await supabase.from('profiles').insert({
    full_name: input.fullName.trim(),
    phone: cleanPhone(input.phone),
    index_number: input.indexNumber.trim(),
    role: 'seller',
    shop_id: shopId,
  });
  if (profileError) return { error: profileError.message };

  return { error: null };
}

export async function signOut() {
  await supabase.auth.signOut();
}

export async function updateProfileEdits(input: { full_name: string; phone: string; hostel: string }) {
  const { error } = await supabase
    .from('profiles')
    .update({
      full_name: input.full_name.trim(),
      phone: cleanPhone(input.phone),
      hostel: input.hostel.trim(),
    })
    .eq('id', (await supabase.auth.getUser()).data.user?.id ?? '');
  return error?.message ?? null;
}

export async function fetchShopById(shopId: string): Promise<{ name: string; verified: boolean } | null> {
  const { data } = await supabase
    .from('shops')
    .select('name, verified')
    .eq('id', shopId)
    .maybeSingle();
  return data as { name: string; verified: boolean } | null;
}

export type { Profile };
