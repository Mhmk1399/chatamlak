const SUBJECT = /^[a-f0-9]{24}$/;
const fail = status => { throw Object.assign(new Error("Team directory unavailable."), { status }); };

function actor(session) {
  if (session?.auth_kind !== "web_federated" || !session.web_scopes?.includes("chat:access") ||
      !SUBJECT.test(session.web_subject) || !session.web_authorization_established_at) fail(403);
  return { subject: session.web_subject, authorizationEstablishedAt: session.web_authorization_established_at };
}

function enabled(link) {
  return link?.status === "active" && link.user?.username && !Number(link.user.banned);
}

export function createStaffDirectory({ client, repository }) {
  async function list(session, { query = "", cursor = "" }) {
    const identity = actor(session);
    if (typeof query !== "string" || query.length > 64 || typeof cursor !== "string" || (cursor && !SUBJECT.test(cursor))) fail(400);
    const page = await client.directory({ ...identity, query: query.trim(), cursor });
    const links = await repository.staffLinks({ ids: page.users.map(row => row.id) });
    const bySubject = new Map(links.map(link => [link.web_user_id, link]));
    const users = [];
    for (const row of page.users) {
      const link = bySubject.get(row.id);
      if (link && !enabled(link)) continue;
      const user = link?.user;
      users.push({
        username: user?.username || "staff:" + row.id,
        nickname: row.name || user?.nickname || user?.username || "عضو اوج " + row.id.slice(-5),
        staffRole: row.role,
        ...(user ? { id: user.id, color: user.color, avatar_url: user.avatar_url } : {}),
      });
    }
    return { users, nextCursor: page.nextCursor };
  }

  // Verify new recipients against Web again, including pre-existing Chat usernames.
  // Existing group members are not being added and must survive unrelated edits.
  async function resolve(session, names, current = []) {
    const identity = actor(session);
    if (!Array.isArray(names) || names.some(name => typeof name !== "string")) fail(400);
    const existing = new Set([session.username, ...current.map(member => member.username)]);
    const added = [...new Set(names.map(name => name.trim().toLowerCase()).filter(name => name && !existing.has(name)))];
    if (added.length > 200) fail(400);
    const usernames = added.filter(name => !name.startsWith("staff:"));
    const links = usernames.length ? await repository.staffLinks({ usernames }) : [];
    const byName = new Map(links.filter(enabled).map(link => [link.user.username, link]));
    const ids = [...new Set(added.map(name => name.startsWith("staff:") ? name.slice(6) : byName.get(name)?.web_user_id))];
    if (ids.some(id => !SUBJECT.test(id) || id === identity.subject)) fail(403);
    const verified = new Map();
    for (let i = 0; i < ids.length; i += 40) {
      const page = await client.directory({ ...identity, subjects: ids.slice(i, i + 40) });
      for (const row of page.users) verified.set(row.id, row);
    }
    if (ids.some(id => !verified.has(id))) fail(403);
    const known = new Map(links.filter(enabled).map(link => [link.web_user_id, link.user]));
    const members = [];
    for (const id of ids) {
      const user = known.get(id);
      if (user?.nickname && user.username !== session.username) {
        members.push(user.username);
        continue;
      }
      const result = await repository.provisionNativeWebUser({ webUserId: id, nickname: verified.get(id).name || null });
      if (!result?.user?.username || result.link?.status !== "active" || Number(result.user.banned) ||
          result.user.username === session.username) fail(403);
      members.push(result.user.username);
    }
    return members;
  }
  return { list, resolve };
}

export async function directoryResponse(res, operation) {
  try {
    return await operation();
  } catch (error) {
    const status = [400, 401, 403, 409].includes(error.status) ? error.status : 503;
    res.status(status).json({ error: status === 403 ? "This team member is no longer available." :
      status === 400 ? "Check the search or select up to 200 people at a time." : "Could not load team members. Try again." });
    return null;
  }
}
