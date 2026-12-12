(() => {
  const SUPABASE_URL = "https://yfvsxafsbqqmohvrkoxn.supabase.co";
  const PUBLISHABLE_KEY = "sb_publishable_GbaAgeuXma4ISZFPV1bSRA_Vcn9ONCm";

  const form = document.getElementById("deleteForm");
  const emailEl = document.getElementById("email");
  const pwdEl = document.getElementById("password");
  const confirmEl = document.getElementById("confirmText");
  const statusBox = document.getElementById("statusBox");
  const submitBtn = document.getElementById("submitBtn");

  function showStatus(message, ok) {
    statusBox.hidden = false;
    statusBox.textContent = message;
    statusBox.className = ok ? "status ok" : "status err";
  }

  function parseError(raw, fallback) {
    try {
      const j = JSON.parse(raw);
      return j.error_description || j.msg || j.error || j.message || fallback;
    } catch {
      return raw || fallback;
    }
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = emailEl.value.trim();
    const password = pwdEl.value;
    const confirmVal = confirmEl.value.trim();

    if (confirmVal !== "DELETE") {
      showStatus('Please type "DELETE" in all caps to confirm.', false);
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = "Verifying & Deleting Account...";
    statusBox.hidden = true;

    try {
      const authRes = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
        method: "POST",
        headers: {
          apikey: PUBLISHABLE_KEY,
          "Content-Type": "application/json",
          Accept: "application/json"
        },
        body: JSON.stringify({ email, password })
      });
      const authText = await authRes.text();
      if (!authRes.ok) {
        showStatus(`Authentication failed: ${parseError(authText, "Invalid credentials")}`, false);
        return;
      }

      const authJson = JSON.parse(authText || "{}");
      const accessToken = authJson.access_token;
      if (!accessToken) {
        showStatus("Could not obtain a valid verification token.", false);
        return;
      }

      const delRes = await fetch(`${SUPABASE_URL}/functions/v1/delete-account`, {
        method: "POST",
        headers: {
          apikey: PUBLISHABLE_KEY,
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
          Accept: "application/json"
        },
        body: JSON.stringify({ confirm: true })
      });
      const delText = await delRes.text();
      if (!delRes.ok) {
        showStatus(`Deletion failed: ${parseError(delText, `HTTP ${delRes.status}`)}`, false);
        return;
      }

      const delJson = JSON.parse(delText || "{}");
      if (delJson.deleted === true) {
        form.reset();
        showStatus("Your Kovlin account and all associated cloud records have been permanently deleted.", true);
      } else {
        showStatus("Unexpected server response during deletion. Please contact alistonetworkph@gmail.com.", false);
      }
    } catch (err) {
      showStatus(err && err.message ? err.message : "Network error while contacting server.", false);
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "Permanently Delete My Kovlin Account";
    }
  });
})();
