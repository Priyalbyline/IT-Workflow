
import jwt from "jsonwebtoken";
import { isTokenRevoked } from "../services/revokedTokens.js";

export const authenticate = async (req, res, next) => {
  const authorization = req.headers.authorization;
  if (!authorization?.startsWith("Bearer ")) {
    return res.status(401).json({
      success: false,
      message: "Authentication required"
    });
  }

  const token = authorization.slice("Bearer ".length).trim();
  let user;
  try {
    user = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired token"
    });
  }

  if (!user || typeof user !== "object") {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired token"
    });
  }

  try {
    if (await isTokenRevoked(token)) {
      return res.status(401).json({
        success: false,
        message: "Session has been logged out"
      });
    }
  } catch (error) {
    console.error("Session validation failed:", error.code || error.message);
    return res.status(503).json({
      success: false,
      message: "Unable to validate the current session"
    });
  }

  req.user = user;
  req.authToken = token;
  return next();
};
