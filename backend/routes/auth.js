
const express = require("express");
const bcrypt = require("bcryptjs");
const crypto = require("node:crypto");
const { rateLimit } = require("express-rate-limit");

const { getDB } = require("../db");
const { sendEmail } = require("../services/email");

const router = express.Router();

const VERIFY_EXPIRY_MS = 30 * 60 * 1000;
const RESET_EXPIRY_MS = 15 * 60 * 1000;

// Limit email requests to reduce spam and abuse.
const emailLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many requests. Try again later." }
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many attempts. Try again later." }
});

function usersCollection() {
  return getDB().collection("users");
}

// Generate a random token. Only its hash is stored in MongoDB.
function makeToken() {
  const token = crypto.randomBytes(32).toString("hex");
  return {
    token,
    hash: hashToken(token)
  };
}

function hashToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function validEmail(email) {
  return typeof email === "string" &&
    email.length <= 254 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function validPassword(password) {
  return typeof password === "string" &&
    password.length >= 8 &&
    password.length <= 128;
}

function validToken(token) {
  return typeof token === "string" &&
    /^[a-f0-9]{64}$/.test(token);
}

// Local testing uses the Express server.
// Production will use the publicly accessible HTTPS API.
function apiBaseUrl() {
  const url = process.env.API_BASE_URL;

  if (!url) {
    throw new Error("API_BASE_URL is missing");
  }

  return url.replace(/\/+$/, "");
}

function appBaseUrl() {
  const url = process.env.APP_BASE_URL;

  if (!url) {
    throw new Error("APP_BASE_URL is missing");
  }

  return url.replace(/\/+$/, "");
}

// Send the verification email.
async function sendVerificationEmail(user, token) {
  const url = new URL(`${apiBaseUrl()}/api/verify-email`);
  url.searchParams.set("token", token);

  await sendEmail({
    to: user.email,
    subject: "Verify your MERN Group 24 account",
    text:
      `Hello ${user.firstName},\n\n` +
      "Please verify your email address using this link:\n\n" +
      `${url.toString()}\n\n` +
      "This link expires in 30 minutes.\n\n" +
      "If you did not register, ignore this message."
  });
}

// Send the password reset email.
async function sendPasswordResetEmail(user, token) {
  const url = new URL(`${appBaseUrl()}/reset-password`);
  url.searchParams.set("token", token);

  await sendEmail({
    to: user.email,
    subject: "Reset your MERN Group 24 password",
    text:
      `Hello ${user.firstName},\n\n` +
      "You requested a password reset.\n\n" +
      `${url.toString()}\n\n` +
      "This link expires in 15 minutes.\n\n" +
      "If you did not request this, ignore this email."
  });
}

// --------------------------------------------------
// POST /api/register
// --------------------------------------------------
router.post("/register", emailLimiter, async (req, res) => {
  try {
    const { firstName, lastName, login, password, email } =
      req.body || {};

    if (
      typeof firstName !== "string" ||
      typeof lastName !== "string" ||
      typeof login !== "string" ||
      !firstName.trim() ||
      !lastName.trim() ||
      !login.trim() ||
      firstName.length > 100 ||
      lastName.length > 100 ||
      login.length > 100 ||
      !validEmail(email) ||
      !validPassword(password)
    ) {
      return res.status(400).json({
        error: "Provide valid registration fields and a password of 8 to 128 characters"
      });
    }

    const users = usersCollection();
    const cleanEmail = email.trim().toLowerCase();
    const cleanLogin = login.trim();

    const existing = await users.findOne({
      $or: [
        { login: cleanLogin },
        { email: cleanEmail }
      ]
    });

    if (existing) {
      return res.status(409).json({
        error: "Username or email already exists"
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const verification = makeToken();

    const newUser = {
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      login: cleanLogin,
      password: passwordHash,
      email: cleanEmail,
      role: "user",
      emailVerified: false,
      emailVerificationTokenHash: verification.hash,
      emailVerificationExpiresAt: new Date(
        Date.now() + VERIFY_EXPIRY_MS
      )
    };

    const result = await users.insertOne(newUser);

    try {
      await sendVerificationEmail(
        newUser,
        verification.token
      );
    } catch (emailError) {
      console.error(
        "Verification email delivery failed:",
        emailError.message
      );

      return res.status(503).json({
        error: "Account created, but verification email could not be delivered. Request another verification email."
      });
    }

    return res.status(201).json({
      message: "Account created. Check your email to verify your account.",
      userId: result.insertedId.toString()
    });
  } catch (error) {
    console.error("Registration error:", error.message);
    return res.status(500).json({
      error: "Internal server error"
    });
  }
});

// --------------------------------------------------
// GET /api/verify-email?token=...
// --------------------------------------------------
router.get("/verify-email", authLimiter, async (req, res) => {
  try {
    const token = req.query.token;

    if (!validToken(token)) {
      return res.status(400).json({
        error: "Invalid verification token"
      });
    }

    const result = await usersCollection().updateOne(
      {
        emailVerificationTokenHash: hashToken(token),
        emailVerificationExpiresAt: {
          $gt: new Date()
        },
        emailVerified: false
      },
      {
        $set: { emailVerified: true },
        $unset: {
          emailVerificationTokenHash: "",
          emailVerificationExpiresAt: ""
        }
      }
    );

    if (result.matchedCount === 0) {
      return res.status(400).json({
        error: "Verification link is invalid or expired"
      });
    }

    return res.status(200).json({
      message: "Email verified successfully. You may now log in."
    });
  } catch (error) {
    console.error("Email verification error:", error.message);
    return res.status(500).json({
      error: "Internal server error"
    });
  }
});

// --------------------------------------------------
// POST /api/resend-verification
// Body: { "email": "..." }
// --------------------------------------------------
router.post(
  "/resend-verification",
  emailLimiter,
  async (req, res) => {
    const genericMessage =
      "If verification is needed, a new email will be sent.";

    try {
      const email = req.body?.email;

      if (!validEmail(email)) {
        return res.status(400).json({
          error: "Valid email is required"
        });
      }

      const users = usersCollection();
      const user = await users.findOne({
        email: email.trim().toLowerCase()
      });

      if (user && user.emailVerified === false) {
        const verification = makeToken();

        await users.updateOne(
          { _id: user._id, emailVerified: false },
          {
            $set: {
              emailVerificationTokenHash: verification.hash,
              emailVerificationExpiresAt: new Date(
                Date.now() + VERIFY_EXPIRY_MS
              )
            }
          }
        );

        await sendVerificationEmail(
          user,
          verification.token
        );
      }

      return res.status(200).json({
        message: genericMessage
      });
    } catch (error) {
      console.error(
        "Resend verification error:",
        error.message
      );
      return res.status(200).json({
        message: genericMessage
      });
    }
  }
);

// --------------------------------------------------
// POST /api/forgot-password
// Body: { "email": "..." }
// --------------------------------------------------
router.post(
  "/forgot-password",
  emailLimiter,
  async (req, res) => {
    const genericMessage =
      "If an account exists, password reset instructions will be sent.";

    try {
      const email = req.body?.email;

      if (!validEmail(email)) {
        return res.status(400).json({
          error: "Valid email is required"
        });
      }

      const users = usersCollection();

      const user = await users.findOne({
        email: email.trim().toLowerCase()
      });

      if (user) {
        const reset = makeToken();

        await users.updateOne(
          { _id: user._id },
          {
            $set: {
              passwordResetTokenHash: reset.hash,
              passwordResetExpiresAt: new Date(
                Date.now() + RESET_EXPIRY_MS
              )
            }
          }
        );

        await sendPasswordResetEmail(
          user,
          reset.token
        );
      }

      return res.status(200).json({
        message: genericMessage
      });
    } catch (error) {
      console.error(
        "Forgot password error:",
        error.message
      );
      return res.status(200).json({
        message: genericMessage
      });
    }
  }
);

// --------------------------------------------------
// POST /api/reset-password
// Body: { "token": "...", "newPassword": "..." }
// --------------------------------------------------
router.post(
  "/reset-password",
  authLimiter,
  async (req, res) => {
    try {
      const { token, newPassword } = req.body || {};

      if (!validToken(token) ||
          !validPassword(newPassword)) {
        return res.status(400).json({
          error: "Valid token and password of 8 to 128 characters are required"
        });
      }

      const users = usersCollection();

      const user = await users.findOne({
        passwordResetTokenHash: hashToken(token),
        passwordResetExpiresAt: {
          $gt: new Date()
        }
      });

      if (!user) {
        return res.status(400).json({
          error: "Reset link is invalid or expired"
        });
      }

      const hashedPassword = await bcrypt.hash(
        newPassword,
        12
      );

      // The token and expiration are checked again in
      // the update to prevent reuse.
      const result = await users.updateOne(
        {
          _id: user._id,
          passwordResetTokenHash: hashToken(token),
          passwordResetExpiresAt: {
            $gt: new Date()
          }
        },
        {
          $set: { password: hashedPassword },
          $unset: {
            passwordResetTokenHash: "",
            passwordResetExpiresAt: ""
          }
        }
      );

      if (result.matchedCount === 0) {
        return res.status(400).json({
          error: "Reset link is invalid or expired"
        });
      }

      return res.status(200).json({
        message: "Password reset successfully"
      });
    } catch (error) {
      console.error("Password reset error:", error.message);
      return res.status(500).json({
        error: "Internal server error"
      });
    }
  }
);

// --------------------------------------------------
// POST /api/login
// Existing login request format is preserved.
// --------------------------------------------------
router.post("/login", authLimiter, async (req, res) => {
  try {
    const { login, password } = req.body || {};

    if (
      typeof login !== "string" ||
      typeof password !== "string" ||
      !login.trim() ||
      !password
    ) {
      return res.status(400).json({
        error: "Login and password are required"
      });
    }

    const users = usersCollection();

    const user = await users.findOne({
      login: login.trim()
    });

    if (!user) {
      return res.status(401).json({
        error: "Invalid login or password"
      });
    }

    const validPasswordHash =
      typeof user.password === "string" &&
      user.password.startsWith("$2") &&
      await bcrypt.compare(
        password,
        user.password
      );

    if (!validPasswordHash) {
      return res.status(401).json({
        error: "Invalid login or password"
      });
    }

    // Existing accounts without the emailVerified field
    // remain compatible. New registrations require verification.
    if (user.emailVerified === false) {
      return res.status(403).json({
        error: "Please verify your email before logging in"
      });
    }

    return res.status(200).json({
      message: "Login successful",
      user: {
        id: user._id.toString(),
        firstName: user.firstName,
        lastName: user.lastName,
        login: user.login,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    console.error("Login error:", error.message);
    return res.status(500).json({
      error: "Internal server error"
    });
  }
});

module.exports = router;
