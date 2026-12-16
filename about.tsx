import React, { useState, useEffect } from "react";
import logo from "./aiapp.webp";
import { version } from "./package.json";

const key = "caseflow-personal-v1";
const decode = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function verify(raw: string) {
  const { name, signature } = JSON.parse(raw);
  const algorithm = { name: "ECDSA", namedCurve: "P-256" };
  const publicKey = await crypto.subtle.importKey(
    "spki",
    decode(
      "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEdC8k691ziCJUdhhg9zBEw2Tw4+9aUJyiUf8lhjRLLxESOo564pmtZRVxexGOxliNmbwsT6GhML413KyjsSzYIQ==",
    ),
    algorithm,
    false,
    ["verify"],
  );
  if (
    typeof name !== "string" ||
    !(await crypto.subtle.verify(
      { name: "ECDSA", hash: "SHA-256" },
      publicKey,
      decode(signature),
      new TextEncoder().encode(
        "CaseFlow Personal perpetual single user\n" + name,
      ),
    ))
  )
    throw Error();
  return name;
}
export function About({ device }: { device?: [string, string | null] }) {
  const [name, set] = useState(device?.[1] || ""),
    [error, msg] = useState("");
  useEffect(() => {
    if (device) return;
    const saved = localStorage.getItem(key);
    if (saved)
      verify(saved)
        .then(set)
        .catch(() =>
          msg(
            "Stored licence could not be verified. Import the original file.",
          ),
        );
  }, []);
  function quote() {
    const invoke = (window as any).__TAURI__?.core.invoke;
    if (invoke)
      invoke("request_quote").catch(() =>
        msg("Please contact the WhatsApp number shown below."),
      );
    else
      window.open(
        "https://wa.me/94767378901?text=Please%20send%20a%20CaseFlow%20quotation%20for%20my%20organisation.",
        "_blank",
        "noopener,noreferrer",
      );
  }
  return (
    <section className="about">
      <small>ABOUT</small>
      <h2>CaseFlow</h2>
      <p>Version {version}</p>
      {device && (
        <div>
          {device[0] ? (
            <label>
              Device code
              <input
                readOnly
                value={device[0]}
                onFocus={(e) => e.target.select()}
              />
            </label>
          ) : (
            <p role="alert">
              Device identity unavailable. Restart the app or export a backup.
            </p>
          )}
        </div>
      )}
      {name ? (
        <>
          <b>Personal Edition</b>
          <p>Licensed to {name}</p>
          <p>Perpetual licence · Single user</p>
        </>
      ) : (
        <>
          <p>
            {device
              ? "Send this device code to AIAPP.lk for activation. Import the signed device JSON here. Older portable licences require reissue. You can still export a workspace backup."
              : "Browser preview · Portable licences identify the owner only."}
          </p>
          <label>
            Licence file
            <input
              type="file"
              accept=".json"
              onChange={async (ev) => {
                const file = ev.target.files?.[0];
                ev.target.value = "";
                if (!file) return;
                try {
                  if (file.size > 4096) throw Error();
                  const raw = await file.text();
                  if (device) {
                    await (window as any).__TAURI__.core.invoke("activate", {
                      raw,
                    });
                    window.location.reload();
                    return;
                  }
                  const owner = await verify(raw);
                  localStorage.setItem(key, raw);
                  set(owner);
                  msg("");
                } catch {
                  msg(
                    "Unable to verify or store this licence. Choose the original CaseFlow JSON file.",
                  );
                }
              }}
            />
          </label>
        </>
      )}
      {error && <p role="alert">{error}</p>}
      <div>
        <img src={logo} alt="" width="44" height="44" />
        <div>
          Developed by <b>AIAPP.lk</b>
          <br />
          WhatsApp · +94767378901
        </div>
      </div>
      <h3>Interested in CaseFlow for your organisation?</h3>
      <button
        className="primary"
        onClick={quote}
        title="Open WhatsApp to review your message"
      >
        Request a Quotation
      </button>
    </section>
  );
}
