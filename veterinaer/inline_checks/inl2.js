
async function loggUtVeterinaer() {
  try {
    await supabaseClient.auth.signOut();
  } catch (e) {
    console.error(e);
  }

  window.location.href = "veterinaer-login.html";
}
