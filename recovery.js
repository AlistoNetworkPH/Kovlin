(() => {
  const SUPABASE_URL = "https://yfvsxafsbqqmohvrkoxn.supabase.co";
  const SUPABASE_KEY = "sb_publishable_GbaAgeuXma4ISZFPV1bSRA_Vcn9ONCm";

  function parseAuthParams() {
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const query = new URLSearchParams(window.location.search.replace(/^\?/, ""));
    const accessToken = hash.get("access_token") || "";
    const type = hash.get("type") || query.get("type") || "";
    const errorDesc =
      hash.get("error_description") ||
      query.get("error_description") ||
      hash.get("error") ||
      query.get("error") ||
      "";
    if (window.location.hash) {
      history.replaceState(null, "", window.location.pathname);
    }
    return { accessToken, type, errorDesc };
  }

  async function api(method, path, token, body) {
    const headers = {
      apikey: SUPABASE_KEY,
      Accept: "application/json",
    };
    if (token) headers.Authorization = `Bearer ${token}`;
    if (body !== undefined) headers["Content-Type"] = "application/json";
    const res = await fetch(`${SUPABASE_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch {}
    return { ok: res.ok, status: res.status, json, text };
  }

  async function logoutToken(token) {
    if (!token) return;
    try {
      await api("POST", "/auth/v1/logout", token);
    } catch {}
  }

  function setStatus(el, msg, kind) {
    el.hidden = !msg;
    el.textContent = msg || "";
    el.className = "status" + (kind ? " " + kind : "");
  }

  // Page 1: reset-password.html
  const resetForm = document.getElementById("resetForm");
  if (resetForm) {
    const statusEl = document.getElementById("resetStatus");
    const pwd1 = document.getElementById("newPassword");
    const pwd2 = document.getElementById("confirmPassword");
    const submitBtn = document.getElementById("resetSubmitBtn");
    const { accessToken, errorDesc } = parseAuthParams();

    if (errorDesc) {
      resetForm.hidden = true;
      setStatus(statusEl, `Recovery link error: ${errorDesc}. Request a fresh reset link inside Kovlin.`, "err");
      return;
    }
    if (!accessToken) {
      resetForm.hidden = true;
      setStatus(statusEl, "Missing or expired password reset token. Open Kovlin and request a new Forgot Password email.", "err");
      return;
    }

    resetForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      setStatus(statusEl, "", "");
      const p1 = pwd1.value;
      const p2 = pwd2.value;
      if (p1.length < 8) {
        setStatus(statusEl, "New password must be at least 8 characters.", "err");
        return;
      }
      if (p1 !== p2) {
        setStatus(statusEl, "Passwords do not match.", "err");
        return;
      }

      submitBtn.disabled = true;
      submitBtn.textContent = "Updating Password...";
      try {
        const res = await api("PUT", "/auth/v1/user", accessToken, { password: p1 });
        if (!res.ok) {
          const msg = (res.json && (res.json.msg || res.json.message || res.json.error_description)) || `Update failed (HTTP ${res.status})`;
          setStatus(statusEl, msg, "err");
          return;
        }
        await logoutToken(accessToken);
        resetForm.hidden = true;
        setStatus(statusEl, "Password updated successfully. You can now close this page and sign in to Kovlin with your username and new password.", "ok");
      } catch (err) {
        setStatus(statusEl, err && err.message ? err.message : "Network error while updating password.", "err");
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = "Save New Password";
      }
    });
    return;
  }

  // Page 2: recover-username.html
  const recoverBox = document.getElementById("recoverBox");
  if (recoverBox) {
    const statusEl = document.getElementById("recoverStatus");
    const handleEl = document.getElementById("recoveredUsername");
    const copyBtn = document.getElementById("copyUsernameBtn");
    const { accessToken, errorDesc } = parseAuthParams();

    (async () => {
      if (errorDesc) {
        setStatus(statusEl, `Verification link error: ${errorDesc}. Request a new Forgot Username email inside Kovlin.`, "err");
        return;
      }
      if (!accessToken) {
        setStatus(statusEl, "Missing or expired verification token. Open Kovlin and request a fresh Forgot Username link.", "err");
        return;
      }

      setStatus(statusEl, "Verifying your Kovlin account...", "");
      try {
        const userRes = await api("GET", "/auth/v1/user", accessToken);
        if (!userRes.ok || !userRes.json || !userRes.json.id) {
          setStatus(statusEl, "Verification link has expired. Please request a new one inside Kovlin.", "err");
          return;
        }

        const profRes = await api(
          "GET",
          `/rest/v1/profiles?id=eq.${encodeURIComponent(userRes.json.id)}&select=username,display_name`,
          accessToken
        );
        await logoutToken(accessToken);

        const row = Array.isArray(profRes.json) ? profRes.json[0] : null;
        if (!profRes.ok || !row || !row.username) {
          setStatus(statusEl, "Verified email, but no username was found on your profile. Contact alistonetworkph@gmail.com.", "err");
          return;
        }

        handleEl.textContent = `@${row.username}`;
        recoverBox.hidden = false;
        setStatus(statusEl, "Email verified and temporary browser session closed. Use the username below to sign in to Kovlin.", "ok");

        copyBtn.addEventListener("click", async () => {
          try {
            await navigator.clipboard.writeText(row.username);
            copyBtn.textContent = "Copied!";
            setTimeout(() => { copyBtn.textContent = "Copy Username"; }, 1800);
          } catch {}
        });
      } catch (err) {
        await logoutToken(accessToken);
        setStatus(statusEl, err && err.message ? err.message : "Network error while verifying account.", "err");
      }
    })();
  }
})();
