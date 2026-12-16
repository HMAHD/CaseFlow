const marker = "CaseFlow-AES256-GCM-v1";
const encode = (bytes: Uint8Array) => {
  let result = "";
  for (let i = 0; i < bytes.length; i += 16384)
    result += String.fromCharCode(...bytes.subarray(i, i + 16384));
  return btoa(result);
};
const decode = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function derive(password: string, salt: Uint8Array) {
  const raw = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, hash: "SHA-256", iterations: 600000 },
    raw,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
export async function protect(contents: string, password: string) {
  if (!password) return contents;
  if (password.length < 12)
    throw Error("Choose a password of at least 12 characters.");
  const salt = crypto.getRandomValues(new Uint8Array(16)),
    iv = crypto.getRandomValues(new Uint8Array(12));
  const bytes = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    await derive(password, salt),
    new TextEncoder().encode(contents),
  );
  return JSON.stringify({
    format: marker,
    salt: encode(salt),
    iv: encode(iv),
    content: encode(new Uint8Array(bytes)),
  });
}
export async function unlock(text: string, password: string) {
  const record = JSON.parse(text);
  if (record.format !== marker) return record;
  if (!password)
    throw Error("Enter the backup password above and choose the file again.");
  try {
    const clear = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: decode(record.iv) },
      await derive(password, decode(record.salt)),
      decode(record.content),
    );
    return JSON.parse(new TextDecoder().decode(clear));
  } catch {
    throw Error("Incorrect password or damaged backup. Nothing was restored.");
  }
}
