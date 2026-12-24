import { useState } from "react";
import { useStaffSearch } from "./useStaffSearch.js";

export function useNewGroupModal({
  user,
  chats,
  activeChatId,
  editingGroup,
  searchUsers,
  debounceMs,
}) {
  const [newGroupOpen, setNewGroupOpen] = useState(false);
  const [creatingGroup, setCreatingGroup] = useState(false);
  const [groupModalType, setGroupModalType] = useState("group");
  const [newGroupForm, setNewGroupForm] = useState({
    nickname: "",
    username: "",
    groupColor: "#66308d",
    visibility: "public",
    allowMemberInvites: true,
    remoteChannelEnabled: false,
    remoteChannelProvider: "ouj-chat",
    remoteChannelSource: "",
    remoteChannelSyncMetadata: false,
    remoteChannelStreamMedia: false,
    remoteChannelStatus: null,
    remoteChannelLoading: false,
  });
  const [newGroupSearch, setNewGroupSearch] = useState("");
  const [newGroupMembers, setNewGroupMembers] = useState([]);
  const [newGroupError, setNewGroupError] = useState("");
  const [groupInviteOpen, setGroupInviteOpen] = useState(false);
  const [createdGroupInviteLink, setCreatedGroupInviteLink] = useState("");
  const [createdGroupInviteType, setCreatedGroupInviteType] = useState("group");
  const [editGroupInviteToken, setEditGroupInviteToken] = useState("");
  const [regeneratingGroupInviteLink, setRegeneratingGroupInviteLink] =
    useState(false);

  const directory = useStaffSearch({ open: newGroupOpen, username: user.username, query: newGroupSearch, searchUsers, debounceMs });
  const existing = new Set(editingGroup && newGroupOpen ? chats.find(chat => chat.id === activeChatId)?.members?.map(member => member.username) : []);
  const groupDirectory = { ...directory, users: directory.users.filter(person => !existing.has(person.username)) };

  return {
    newGroupOpen,
    setNewGroupOpen,
    creatingGroup,
    setCreatingGroup,
    groupModalType,
    setGroupModalType,
    newGroupForm,
    setNewGroupForm,
    newGroupSearch,
    setNewGroupSearch,
    groupDirectory,
    newGroupMembers,
    setNewGroupMembers,
    newGroupError,
    setNewGroupError,
    groupInviteOpen,
    setGroupInviteOpen,
    createdGroupInviteLink,
    setCreatedGroupInviteLink,
    createdGroupInviteType,
    setCreatedGroupInviteType,
    editGroupInviteToken,
    setEditGroupInviteToken,
    regeneratingGroupInviteLink,
    setRegeneratingGroupInviteLink,
  };
}
