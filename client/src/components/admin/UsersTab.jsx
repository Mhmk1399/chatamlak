import { t as localize, useLocale as useAppLocale } from "../../i18n/locale.js";
import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { UserPlus } from "../../icons/lucide.js";
import { api, cardCls, btnPrimary, fmtDate, DEFAULT_PAGE_SIZE } from "./adminShared.js";
import { LoadingRows, EmptyState, FilterPopover, SortTh, RoleBadge, Pagination, TabToolbar, TabSearchInput } from "./AdminCommon.jsx";
import AdminUserModal from "./AdminUserModal.jsx";
import ConfirmModal from "../modals/ConfirmModal.jsx";
import { useAdminConfirmation } from "./useAdminConfirmation.js";
import UserActions from "./UserActions.jsx";
import Avatar from "../common/Avatar.jsx";
import UserRoleBadge from "../common/UserRoleBadge.jsx";
import VerifiedBadge from "../common/VerifiedBadge.jsx";
import Tooltip from "../common/Tooltip.jsx";
import { hasPersian } from "../../utils/fontUtils.js";

const UsersTab = forwardRef(function UsersTab({ currentUser, active = true, onMutated, onStatsChange }, ref) {
  useAppLocale();
  const [users, setUsers]             = useState([]);
  const [total, setTotal]             = useState(0);
  const [page, setPage]               = useState(1);
  const [pageSize, setPageSize]       = useState(DEFAULT_PAGE_SIZE);
  const [initialized, setInitialized] = useState(false);
  const [loading, setLoading]         = useState(false);
  const [search, setSearch]           = useState("");
  const [roleFilter, setRoleFilter]   = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [verifiedFilter, setVerifiedFilter] = useState("");
  const [sortBy, setSortBy]           = useState("id");
  const [sortDir, setSortDir]         = useState("ASC");
  const [editUser, setEditUser]       = useState(null);
  const [createOpen, setCreateOpen]   = useState(false);
  // Pending action for confirmation modals. Shape: { type, user } or null.
  const { pending, setPending, submit, dialogProps } = useAdminConfirmation();
  const debounceRef = useRef(null);
  // Guards against out-of-order responses clobbering newer results.
  const requestIdRef = useRef(0);

  // Fetch one page from the server. Sorting/filtering/search are applied
  // server-side across the entire users table, so the returned page reflects
  // the whole dataset — not just locally held rows. `total` drives the
  // pagination footer.
  const trimmedSearch = search.trim();
  const fetchPage = useCallback(async (targetPage) => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    const offset = (Math.max(1, targetPage) - 1) * pageSize;
    const params = new URLSearchParams({
      limit: String(pageSize),
      offset: String(offset),
      sortBy,
      sortDir,
    });
    if (trimmedSearch) params.set("search", trimmedSearch);
    if (roleFilter) params.set("role", roleFilter);
    if (statusFilter) params.set("status", statusFilter);
    if (verifiedFilter) params.set("verified", verifiedFilter);
    try {
      const data = await api.get(`/api/admin/users?${params.toString()}`);
      if (requestId !== requestIdRef.current) return;
      setUsers(data.users ?? []);
      setTotal(Number(data.total || 0));
      setInitialized(true);
    } catch {
      if (requestId !== requestIdRef.current) return;
      setInitialized(true);
    } finally {
      if (requestId === requestIdRef.current) setLoading(false);
    }
  }, [trimmedSearch, roleFilter, statusFilter, verifiedFilter, sortBy, sortDir, pageSize]);

  // Refetch (debounced) whenever the query or page changes while the tab is visible.
  useEffect(() => {
    if (!active) return undefined;
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => fetchPage(page), 250);
    return () => clearTimeout(debounceRef.current);
  }, [active, page, fetchPage]);

  const refresh = useCallback(() => fetchPage(page), [fetchPage, page]);
  useImperativeHandle(ref, () => ({ refresh }), [refresh]);

  // Changing the query resets to page 1. This lives in the handlers (not an
  // effect) so re-revealing the tab via <Activity> — which re-runs effects but
  // keeps state — never resets the page the admin was already on.
  const changeSearch = (value) => { setSearch(value); setPage(1); };
  const changeRoleFilter = (value) => { setRoleFilter(value); setPage(1); };
  const changeStatusFilter = (value) => { setStatusFilter(value); setPage(1); };
  const changeVerifiedFilter = (value) => { setVerifiedFilter(value); setPage(1); };
  const changePageSize = (value) => { setPageSize(value); setPage(1); };
  const toggleSort = (field) => {
    setPage(1);
    setSortBy((prev) => {
      if (prev === field) { setSortDir((d) => (d === "DESC" ? "ASC" : "DESC")); return field; }
      setSortDir("DESC"); return field;
    });
  };

  const confirmAction = () => {
    const { user, type } = pending;
    const url = `/api/admin/users/${user.id}`;
    return submit(() => {
      if (type === "delete") return api.delete(url);
      if (type === "ban") return api.post(url + "/ban", { banned: !user.banned });
      return api.post(url + "/role", { role: user.role === "admin" ? "user" : "admin" });
    }, () => {
      refresh();
      onMutated?.();
      if (type !== "role") onStatsChange?.();
    });
  };

  const userFilterSections = [
    {
      id: "role",
      label: localize("Role"),
      value: roleFilter,
      onChange: changeRoleFilter,
      options: [["", "All roles"], ["user", "User"], ["admin", "Admin"], ["owner", "Owner"], ["banned", "Banned"]],
    },
    {
      id: "status",
      label: localize("Status"),
      value: statusFilter,
      onChange: changeStatusFilter,
      options: [["", "All statuses"], ["online", "Online"], ["offline", "Offline"]],
    },
    {
      id: "verified",
      label: "Verified Status",
      value: verifiedFilter,
      onChange: changeVerifiedFilter,
      options: [["", "All"], ["1", "Verified"], ["0", "Unverified"]],
    },
  ];

  const resetUserFilters = () => {
    setRoleFilter("");
    setStatusFilter("");
    setVerifiedFilter("");
    setPage(1);
  };

  return (
    <div className="space-y-3">
      <TabToolbar>
        <TabSearchInput value={search} onChange={changeSearch} placeholder={localize("Search users…")} />
        <FilterPopover sections={userFilterSections} onReset={resetUserFilters} />
        <button type="button" aria-label={localize("New user")} onClick={() => setCreateOpen(true)}
          className={btnPrimary + " w-9 shrink-0 justify-center px-0 sm:w-auto sm:justify-start sm:px-3"}>
          <UserPlus size={16} className="icon-anim-pop shrink-0" /> <span className="hidden sm:inline">{localize("New user")}</span>
        </button>
      </TabToolbar>

      {!initialized ? <LoadingRows /> : users.length === 0 ? <EmptyState message="No users found." /> : (
        <>
          {/* Mobile card list */}
          <div className="space-y-2 sm:hidden">
            {users.map((u) => {
              const displayName = u.nickname || u.username;
              const nameHasPersian = hasPersian(displayName);

              return (
                <div key={u.id} className={"p-3 " + cardCls}>
                  <div className="flex items-start gap-3">
                    <div className="relative shrink-0">
                      <Avatar
                        src={u.avatar_url}
                        name={u.nickname || u.username}
                        color={u.color || "#66308d"}
                        className="h-10 w-10 text-sm font-bold text-white"
                      />
                      {u.online ? (
                        <Tooltip label={localize("online")} className="absolute -bottom-0.5 -right-0.5">
                          <span className="h-3 w-3 rounded-full border-2 border-white bg-accent-500 dark:border-slate-900" />
                        </Tooltip>
                      ) : null}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="flex items-center gap-0.5 truncate text-sm font-semibold text-slate-700 dark:text-slate-200" dir="ltr">
                              <span className={`truncate ${nameHasPersian ? "font-fa" : ""}`} dir="auto">{displayName}</span>
                              {Boolean(u.verified) && <VerifiedBadge size={14} />}
                              <UserRoleBadge role={u.role} size={14} />
                            </p>
                            {Boolean(u.banned) && <RoleBadge role={u.role} banned />}
                          </div>
                          <p dir="ltr" className="truncate text-[11px] text-slate-500 dark:text-slate-400">@{u.username}</p>
                        </div>
                        <UserActions user={u} currentUser={currentUser} onEdit={setEditUser} onAction={setPending} />
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
                        {u.online
                          ? <span className="font-semibold text-accent-700 dark:text-accent-300">{localize("online")}</span>
                          : <span className="text-slate-400 dark:text-slate-500">{localize("Last seen")}{" "}{u.last_seen ? fmtDate(u.last_seen) : "—"}</span>}
                        <span className="text-slate-400 dark:text-slate-500">{localize("Joined")}{" "}{fmtDate(u.created_at)}</span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop table */}
          <div className={"hidden overflow-hidden sm:block " + cardCls}>
            <div className="overflow-x-auto">
              <table className="w-full text-start text-sm">
                <thead className="border-b border-slate-100 dark:border-white/5">
                  <tr>
                    <SortTh field="nickname" sortBy={sortBy} sortDir={sortDir} onToggle={toggleSort}>{localize("User")}</SortTh>
                    <SortTh field="role" sortBy={sortBy} sortDir={sortDir} onToggle={toggleSort}>{localize("Role")}</SortTh>
                    <SortTh field="last_seen" sortBy={sortBy} sortDir={sortDir} onToggle={toggleSort}>{localize("Last seen")}</SortTh>
                    <SortTh field="created_at" sortBy={sortBy} sortDir={sortDir} onToggle={toggleSort}>{localize("Joined")}</SortTh>
                    <th className="px-4 py-3 text-xs font-semibold text-slate-500 dark:text-slate-400">{localize("Actions")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50 dark:divide-white/4">
                  {users.map((u) => {
                    const displayName = u.nickname || u.username;
                    const nameHasPersian = hasPersian(displayName);

                    return (
                      <tr key={u.id} className="hover:bg-brand-50/30 dark:hover:bg-brand-500/5">
                        <td className="px-4 py-2.5">
                          <div className="flex items-center gap-2.5">
                            <div className="relative shrink-0">
                              <Avatar
                                src={u.avatar_url}
                                name={u.nickname || u.username}
                                color={u.color || "#66308d"}
                                className="h-7 w-7 text-xs font-bold text-white"
                              />
                              {u.online ? (
                                <Tooltip label={localize("online")} className="absolute -bottom-0.5 -right-0.5">
                                  <span className="h-2.5 w-2.5 rounded-full border-2 border-white bg-accent-500 dark:border-slate-900" />
                                </Tooltip>
                              ) : null}
                            </div>
                            <div className="min-w-0">
                              <p className="flex items-center gap-0.5 truncate text-xs font-semibold text-slate-700 dark:text-slate-200" dir="ltr">
                                <span className={`truncate ${nameHasPersian ? "font-fa" : ""}`} dir="auto">{displayName}</span>
                                {Boolean(u.verified) && <VerifiedBadge size={14} />}
                                <UserRoleBadge role={u.role} size={14} />
                              </p>
                              <p dir="ltr" className="text-[11px] text-slate-500 dark:text-slate-400">@{u.username}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="flex flex-wrap items-center gap-1">
                            <RoleBadge role={u.role} banned={u.banned} />
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-xs">
                          {u.online
                            ? <span className="font-semibold text-accent-700 dark:text-accent-300">{localize("online")}</span>
                            : <span className="text-slate-500 dark:text-slate-400">{u.last_seen ? fmtDate(u.last_seen) : "—"}</span>}
                        </td>
                        <td className="px-4 py-2.5 text-xs text-slate-500 dark:text-slate-400">{fmtDate(u.created_at)}</td>
                        <td className="px-4 py-2.5">
                          <UserActions user={u} currentUser={currentUser} onEdit={setEditUser} onAction={setPending} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <Pagination page={page} pageSize={pageSize} total={total} onPageChange={setPage}
            onPageSizeChange={changePageSize} busy={loading} />
        </>
      )}

      {createOpen && <AdminUserModal mode="create" onClose={() => setCreateOpen(false)} onSaved={() => { refresh(); onMutated(); onStatsChange(); }} />}
      {editUser && <AdminUserModal mode="edit" user={editUser} onClose={() => setEditUser(null)} onSaved={() => { refresh(); onMutated(); }} />}

      {/* Role toggle confirm */}
      <ConfirmModal
        open={pending?.type === "role"}
        title={pending?.user?.role === "admin" ? localize("Demote from admin") : localize("Promote to admin")}
        message={pending?.user?.role === "admin"
          ? localize("Remove admin role from @{username}? They will become a regular user.", { username: pending?.user.username })
          : localize("Grant admin access to @{username}? They will be able to access the admin panel.", { username: pending?.user.username })}
        confirmLabel={pending?.user?.role === "admin" ? localize("Demote") : localize("Promote")}
        onConfirm={confirmAction}
        {...dialogProps}
      />
      {/* Ban/unban confirm */}
      <ConfirmModal
        open={pending?.type === "ban"}
        title={pending?.user?.banned ? localize("Unban user") : localize("Ban user")}
        message={pending?.user?.banned
          ? localize("Unban @{username}? They will regain access to the app.", { username: pending?.user.username })
          : localize("Ban @{username}? They will be signed out and unable to log in.", { username: pending?.user.username })}
        confirmLabel={pending?.user?.banned ? localize("Unban") : localize("Ban")}
        onConfirm={confirmAction}
        {...dialogProps}
      />
      {/* Delete confirm */}
      <ConfirmModal
        open={pending?.type === "delete"}
        title={localize("Delete user")}
        message={localize("Permanently delete @{username}? This cannot be undone.", { username: pending?.user.username })}
        confirmLabel={localize("Delete")}
        onConfirm={confirmAction}
        {...dialogProps}
      />
    </div>
  );
});

export default UsersTab;
