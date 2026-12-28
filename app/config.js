// Supabase connection for the website.
// These two values are PUBLIC by design (see CLAUDE.md rule 4, exception):
// the publishable key only allows what the RLS rules in db/migrations allow.
// NEVER put the Secret key (sb_secret_ / service_role) in this file.
window.APP_CONFIG = {
  supabaseUrl: "https://ixhyfzrrwdgecwkrfzog.supabase.co",
  supabasePublishableKey: "sb_publishable_WWkxDpc_wTO8-wuZ49BHuA_vBcecsc4"
};
