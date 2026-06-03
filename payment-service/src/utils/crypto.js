const crypto = require("crypto");

const ALGORITHM = "aes-256-gcm";
const SECRET = process.env.PAYMENT_ENCRYPTION_KEY || "aerolink-32bytes-encryption-key-!!";

// Securely derive 32-byte key
const KEY = crypto.scryptSync(SECRET, "aerolink-salt", 32);

const encrypt = (text) => {
  if (!text) return null;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGORITHM, KEY, iv);
  let encrypted = cipher.update(text, "utf8", "hex");
  encrypted += cipher.final("hex");
  const authTag = cipher.getAuthTag().toString("hex");
  
  return JSON.stringify({
    iv: iv.toString("hex"),
    content: encrypted,
    authTag: authTag
  });
};

const decrypt = (encryptedString) => {
  if (!encryptedString) return null;
  try {
    const { iv, content, authTag } = JSON.parse(encryptedString);
    const decipher = crypto.createDecipheriv(ALGORITHM, KEY, Buffer.from(iv, "hex"));
    decipher.setAuthTag(Buffer.from(authTag, "hex"));
    let decrypted = decipher.update(content, "hex", "utf8");
    decrypted += decipher.final("utf8");
    return decrypted;
  } catch (error) {
    return "[Decryption Error]";
  }
};

module.exports = { encrypt, decrypt };
