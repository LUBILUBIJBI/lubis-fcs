/* LUBI's Flashcards – Supabase connection.
 *
 * Put the shared project here once and every user signs in with just
 * e-mail and password — no setup screen, no technical steps.
 *
 * Project URL:  Supabase Dashboard → Project Settings → API → Project URL
 * anon key:     Supabase Dashboard → API Keys → Publishable key
 *
 * The publishable / anon key is safe to publish together with the app. It
 * only grants access allowed by the Row Level Security rules.
 *
 * NEVER put the service_role / secret key here. It is a secret and must
 * stay on a server.
 */
window.LUBI_SUPABASE = {
  url: 'https://hgitxqzlynanryhmyfdd.supabase.co',
  anonKey: 'sb_publishable_TM3MuuGT0ptt14kQFNRW_w_hRgHKrDo',
  // Login buttons shown in the app. Remove one to hide it, or set to [] for
  // e-mail/password only. The provider must also be enabled in Supabase.
  providers: ['google', 'discord']
};
