async function loggUtVeterinaer() {
  try {
    if (window.vetLagreAudit) await vetLagreAudit("LOGOUT", { epost: window.vetInnloggetEpost || null });
    await supabaseClient.auth.signOut();
  } catch (e) {
    console.error(e);
  }

  window.location.href = "veterinaer-login.html";
}
