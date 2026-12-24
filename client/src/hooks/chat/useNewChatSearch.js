import { useState } from "react";
import { useStaffSearch } from "./useStaffSearch.js";

export function useNewChatSearch({
  user,
  searchUsers,
  debounceMs,
}) {
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [newChatUsername, setNewChatUsername] = useState("");
  const [newChatError, setNewChatError] = useState("");
  const newChatDirectory = useStaffSearch({ open: newChatOpen, username: user.username, query: newChatUsername, searchUsers, debounceMs });

  return {
    newChatOpen,
    setNewChatOpen,
    newChatUsername,
    setNewChatUsername,
    newChatError,
    setNewChatError,
    newChatDirectory,
  };
}
