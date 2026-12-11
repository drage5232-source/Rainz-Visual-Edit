// /api/session
//   GET     who is logged in          -> { user } (user is null when logged out)
//   POST    log in { email, password } -> { user }, sets the session cookie
//   DELETE  log out
import {
  checkLogin, clearFailures, createSession, getCookie, loginBlocked, readSession, recordFailure,
  SESSION_COOKIE, sessionCookies,
} from "./_lib/auth.js";
import { HttpError, json, readJson, route } from "./_lib/http.js";

const withCookies = (response, cookies) => {
  for (const c of cookies) response.headers.append("Set-Cookie", c);
  return response;
};

export default route({
  async GET(request) {
    return json({ user: readSession(getCookie(request, SESSION_COOKIE)) });
  },

  async POST(request) {
    const { email, password } = await readJson(request, 10_000);
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "?";
    const key = `${ip}|${String(email ?? "").trim().toLowerCase()}`;
    if (loginBlocked(key)) throw new HttpError(429, "Too many attempts. Please wait 15 minutes and try again.");
    const user = await checkLogin(email, password);
    if (!user) {
      recordFailure(key);
      throw new HttpError(401, "That email and password don't match.");
    }
    clearFailures(key);
    return withCookies(json({ user }), sessionCookies(createSession(user)));
  },

  async DELETE() {
    return withCookies(json({ user: null }), sessionCookies(null));
  },
});
