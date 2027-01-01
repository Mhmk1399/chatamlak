# Ouj Melk Chat Features

**Ouj Melk Chat / گفتگوی اوج ملک** is the dedicated messenger for **اوج ملک** at `oujamlak.ir`. It includes conversation organization, message search, polls, topics, and group controls. Voice and video calls are temporarily inactive. Open the selected conversation's **three-dot menu → Chat tools** to reach its panels; global **Chat tools** is also available in the account menu. Some panels appear only after selecting a conversation or when your role permits the action.

This distribution preserves the applicable open-source license, copyright notices and contributor attribution in the repository's `LICENSE` and README.

## Appearance and accessibility

The Ouj identity uses primary purple **`#66308d`** for selected states and primary actions, with secondary teal **`#01ae9b`** for restrained accents and positive status. Most of the interface remains neutral in both light and dark themes so long conversations remain comfortable to read.

Use the app's light/dark theme control to change the appearance; the Admin Panel also provides it in its header. Its accessible label names the mode the button will activate. The choice is remembered in this browser.

Selected shell and overlay surfaces use a subtle shared glass treatment. If reduced transparency is requested or backdrop filtering is unavailable, those surfaces remain opaque and readable. Reduced-motion preferences suppress decorative effects while keeping controls and status feedback available. Theme and language changes do not modify the text of your messages.

New default avatar colors use restrained tones that fit the Ouj palette. Existing saved user colors are preserved.

## Chat backgrounds

Open **Settings → Chat background** to choose from eight subtle built-in vector patterns or **Plain**. The live sample previews your selection; choose **Apply** to save it. A failed save keeps the pending selection available so you can retry.

If the browser's signed-in account changes in another tab, saving is rejected and you must sign in again, protecting the other account's background.

The saved background is private to your account and applies to all your direct messages, groups, channels and saved messages. It does not change another participant's background. Each pattern adapts automatically to the current light or dark theme and remains static, without animation.

The preference is stored in MongoDB as `users.chat_appearance`, with `wallpaperId`, `revision` and `updatedAt`. It travels with the existing account/session snapshot and `/api/me` response, without a separate wallpaper request at startup. An unchanged appearance revision does not trigger another appearance-cache write. Updating it changes the appearance/session cache while preserving messages, media, queued sends and text drafts.

Saving uses the authenticated `PUT /api/profile/appearance` endpoint and checks the submitted revision. A stale edit is rejected with HTTP `409` instead of silently replacing a newer saved choice. Own-account live events and journal recovery synchronize the accepted setting across devices as they connect or reconnect.

## Start a conversation

Open the **+** menu beside the conversation list to choose **New direct message**, **New group**, or **New channel**. The menu appears beside its button above the surrounding interface, follows the current right-to-left or left-to-right layout, and shifts or opens on the other side when needed to stay within the viewport. Use the arrow keys to move between choices and **Escape** to close it.

In federated mode, opening a new direct conversation, group or channel, or adding members, immediately shows the paginated list of staff authorized by Ouj Web. Search by name and browse further pages to find an eligible person, including someone who has never opened Chat. Starting a direct conversation or adding a group/channel member remains subject to their authorization. In `local_test` mode the people list remains local.

The directory loads 40 accounts per page and verifies up to 200 new members per request. For larger groups, add another batch from the group profile. Install the Web release with the internal `POST /api/internal/v1/chat/directory` route before updating Chat. It uses the existing Chat service credential and the same Web identity service as the status check.

New members with notifications enabled can receive an invitation alert. Files and forwarded messages also trigger notifications. Device preview settings and muted chats apply.

## Responsive conversation layout

At widths of **768 px and above**, a **76 px** navigation rail sits beside the resizable conversation list. Drag the separator between the list and the conversation to resize it. Your preferred list width is remembered in this browser and constrained by the space available for the conversation.

With the separator focused, **ArrowLeft/ArrowRight** change the width in **16 px** steps according to the current RTL/LTR layout. **Home** selects the **280 px** minimum; **End** selects up to **560 px**, limited by available space. **Enter** or a double-click resets the preferred width to **360 px**.

Desktop filters form a vertical rail for **All**, **Unread**, **Groups**, **Channels**, **Archived** and your server-saved folders. On mobile, the list or open conversation uses the full width, and filters occupy one horizontally scrollable row. Counts use existing conversation data; custom folder names remain exactly as you entered them in either interface language.

### Unread conversations in the Ouj Melk Web work center

The Web work center can show a short list of your unread conversations and open the chosen conversation in Ouj Melk Chat. This requires an active link between your Web and Chat accounts. Opening a conversation does not grant access: Chat still checks the signed-in account and its membership. If Chat is unavailable, Web should show that the status is unavailable rather than report zero unread messages. Message read state remains owned by Chat.

The server-to-server contract is `POST /internal/v1/widget/conversations`, authenticated using the existing signed service request with `chat:widget:unread` scope. The JSON request contains only `webSubject`. Version 1 responds with `version`, `linked`, `unreadCount`, and at most 20 `conversations`, each containing `id`, `title`, and `unreadCount`. Muted conversations are excluded. The total `unreadCount` covers all unmuted conversations, not just the first 20. Chat resolves the active identity link and returns only conversations available to that Chat account. The title is the conversation's saved name, limited to 120 characters with control characters removed; the name itself may contain sensitive information and must only be displayed to that authenticated user. Message text, attachment contents, credentials and separate contact information are not included. The endpoint is internal and must not be exposed as an unauthenticated browser API.

Web can navigate to `/chat?chatId=<conversation-uuid>`; Chat handles the deep link after its normal sign-in and authorization checks. Deploy the additive Chat endpoint before depending on it in Web. A missing endpoint or failed service call requires an unavailable state and retry, not a fabricated empty list. Enabling this integration does not itself mark a message as read or prove a push was delivered.

The conversation uses one **72 px** header: mobile Back, avatar/title/status at the start of the current writing direction, then Search and the three-dot menu as available. Media, pin/archive, folder assignment, profile, mute, wallpaper, delete and **Chat tools** are reached through that menu according to the conversation and your permissions. Deleting still requires the existing confirmation. Topic and pinned-message strips appear only when relevant content exists, keeping general actions in the header menu.

## Media and attachments

Open the conversation profile or **More → Media** to browse the thumbnail gallery and the conversation's voice/audio and files. From the composer, use the attachment menu for camera, media or document, and use the recording control for voice and video notes. Availability follows your conversation permissions and device capabilities.

## My binder and work reports {#my-listings-and-daily-work-report}

Open the **paperclip** in the conversation where you want to share a card. To return to your draft, select **Close**, press **Escape**, or drag the header down.

<<<<<<< HEAD
### Share a listing
=======
- **My listings** shows properties you listed or were assigned. Search or filter by sale or rent, then use the page controls for more results. Choose **Send to this chat** to share a listing card with its property details and any shareable photo. The card omits the listing source and private market images.
- **Buyer matches** opens a private list of up to eight recent suggestions for eligible CRM accounts. The percentage shows how closely each property matches a buyer’s requirements. Select a suggestion or **Open all listings** to open Ouj Melk Web in a new tab. Web checks your permissions again. Opening these links sends nothing to the conversation and reveals no buyer details in Chat.
- **Daily work report** shows the active forms available to you and your reports submitted today. Choose a form if several are available, complete its required fields, then select **Submit report**. A confirmed submission appears under today’s reports, where you can expand it to read the answers. The reporting day follows Tehran time.
- In a supervisor report, choose an activity and its actions, then add the advisors involved. Under **Advisor performance**, select each advisor and enter their listing and promotion counts. Select **Promoted, count unknown** when only the promotion itself can be confirmed.
>>>>>>> bf8f644e (ss)

**My binder** shows listings you created and crawler properties assigned to you. Search across the whole binder or filter by sale or rent, then page through the results. Choose **Send to this chat** to share the listing’s origin, transaction, location, property details, price and available photo in one card.

### Send an automatic work report

Open **Work report** and use the shortcut to send your activity for today so far. To change the period or person, choose today or the last 3, 7 or 30 days. Each period includes today and runs from midnight on the first day through the time you send the card, in Tehran time.

| Your role | People you can report on |
| --- | --- |
| Advisor or site administrator | Yourself |
| Supervisor | Yourself and your assigned advisors |
| Sales manager | Yourself, your supervisors and their advisors |
| General manager | Yourself and all sales managers, supervisors and advisors |

For a team report, select one active colleague, everyone in your team, or everyone in a role. Web checks access again when you send. Anyone who can read the message can see the report, so check the conversation before sharing.

The card shows the reporting period, activity counts and outcomes recorded in CRM. The team total includes everyone selected, with individual totals for up to 30 people. The card stays as sent. Send a fresh report to include later activity.

### Submit a supplemental form

Under **Work report**, open **Supplemental form**, choose an available form, complete its required fields and select **Submit report**. Web saves the answers without posting them in the conversation. Expand an entry in today's reports to review it. The reporting day follows Tehran time.

In a supervisor report, choose an activity and its actions, then add the advisors involved. Under **Advisor performance**, select each advisor and enter their listing and promotion counts. Select **Promoted, count unknown** when only the promotion itself can be confirmed.

If a service is unavailable, retry from the panel. If a tracking ID appears, include it when contacting support. The ID alone does not confirm a submission.

## Create a CRM task from chat

Open **Chat tools → Create CRM task** in a conversation, enter the task and choose a recipient from the active, authorized direct team members returned by Ouj Melk Web. If the recipient list cannot be loaded, use **Retry**; if it is empty, no eligible recipient is available. The list shows at most 200 members; use the Web panel for others. Web checks authorization again when the task is submitted, so selection alone does not grant permission. On confirmed success, the form displays the Web task ID.

If a request fails, times out, or returns an invalid response, task creation may be unconfirmed. Keep the form details and retry the **same request** in the same browser tab; the client retains its idempotency key and reuses it for the same conversation and unchanged task data. Changing the recipient or task data creates a different request. Up to eight keys are held in `sessionStorage` for at most 24 hours, subject to browser storage availability and limits; closing the tab, clearing its storage, or exceeding that limit can remove a key. This mechanism does not preserve the form contents after closing or reloading, and it does not guarantee recovery after the key is lost. If a tracking ID appears with an error, provide it to support.

Service failures can be logged as structured records with a tracking ID, error code and status, without credentials or message contents. Log collection and retention depend on the deployment environment; a visible tracking ID does not guarantee that a log is available indefinitely.

## Drafts

Start typing in a conversation, then open another conversation or reload the page. Ouj Melk Chat restores the unfinished text when you return. If the draft includes a reply, its reply target is restored too.

- Drafts are separate for each account and conversation. The stable account ID is used when available, with a username fallback.
- A draft expires seven days after its latest saved change.
- Drafts are local to the browser; they do not sync to another device.
- Editing an existing message does not replace the conversation's ordinary draft.
- A new-message draft is cleared after the message has been accepted into the local sending queue.

Selected attachments are not part of a text draft. They become part of the persistent queue when you send the message.

## Persistent sending queue

When you send a new text or attachment message, Ouj Melk Chat first saves it in the browser's IndexedDB storage. The composer is cleared only after that local save succeeds. The queue includes the message text, reply target, original request identity, and attachment bytes.

If connectivity is interrupted, unsent messages can be restored after a page reload and sent using the same request identity, allowing the server to recognize repeated attempts. While Ouj Melk Chat is open, queued messages can also be sent in the background when you view another conversation.

Transient failures use increasing retry delays. After at most five automatic attempts, the message remains failed rather than retrying indefinitely. Open **Chat tools → Outbox** to inspect queued work, retry a failed message, or remove a queued message. Removing an item from this queue is different from deleting a message that the server has already accepted.

A locally queued message is not yet a server-confirmed message. Its sending state remains visible until delivery is confirmed or an error requires attention. If local storage is unavailable or full, the composer retains the input and shows an error.

The queue is separate from the history cache. **Clear cache** in Ouj Melk Chat's data settings does not remove queued messages or text drafts. Clearing the site's data in browser settings, deleting the browser profile, or losing the device removes local drafts and queued work.

:::info Device-local storage
Drafts and the sending queue belong to this browser profile. They are not a backup of server history and are not transferred when you sign in on another device.
:::

## Record voice and video messages

With an empty composer and no pending attachments, use the **shared microphone/camera button**. Its icon identifies the selected recording mode. A short tap switches between voice and circular video; it does not start recording or send a message.

| Action | Result |
|---|---|
| Hold the button for about **250 ms** | Begin capture in the selected mode once the required permissions and recording stream are ready. |
| Release an active recording without locking | Finish and immediately submit it through the persistent sending queue. |
| Drag upward by at least **72 px**, or use **Lock** | Keep recording after release, with explicit **Send** and **Cancel** controls. |
| Choose **Review** for a locked voice recording | End capture and retain a preview until you explicitly choose **Send** or **Cancel**; review does not publish it. |
| Cancel, close the recorder, or switch conversations | Discard active capture and release its microphone/camera tracks without publishing it. |

For keyboard access, focus the recording button and hold **Space** or **Enter**. Use **ArrowUp** to lock and **Escape** to cancel. Releasing the key during an unlocked active recording follows the same immediate-send behavior as releasing the pointer. The visible **Lock**, **Send**, and **Cancel** buttons provide alternatives to the drag gesture. Locked voice recording supports **Review**, **Send**, and **Cancel**. Recording pause/resume is available only for video.

Use HTTPS outside `localhost` and allow the microphone, plus the camera for video. Releasing before capture has actually started, denying permission, cancelling, or changing conversations must not send a message; a permission response arriving after cancellation is discarded. Camera and microphone tracks are stopped when capture is discarded.

Immediate submission still waits for successful local persistence in the outbox; it is not server delivery confirmation. A recording preview that has not entered the queue is temporary and does not survive closing the recorder or reloading the page. See [Persistent sending queue](#persistent-sending-queue) for offline delivery and retry behavior.

## Voice message playback

### Play, pause and details

Use the large round play/pause button to control a voice message. The denser waveform shows the played portion and also acts as the seek area. Elapsed/total time and file size are displayed with the recording, so you can check its duration and download size before continuing.

### Playback speed

Use the speed button beside the voice waveform to cycle through:

**1× → 1.25× → 1.5× → 1.75× → 2× → 1×**

Ouj Melk Chat remembers the selected speed in the browser and applies it to other voice players. Changing the speed does not change the original recording.

### Playback position

Click or drag along the waveform to move to another point in the recording. The elapsed and total time show the current position.

The playback-position control also supports the keyboard: focus it with **Tab**, then use the arrow keys to change the time. Seeking preserves the playing or paused state. Seeking is unavailable while the recording is still being processed or its duration is not yet known.

## Circular video messages

A video message is a short circular recording, distinct from an ordinary attached video. Sending a regular video file, including one recorded from the paperclip menu, keeps its normal rectangular presentation; it does not automatically become a circular video message.

### Record and send

Select the camera mode with a short tap on the shared microphone/camera button, then hold to record using the [recording controls above](#record-voice-and-video-messages). The video recorder appears in a centered dialog on both mobile and desktop, rather than being constrained to the message input area.

1. Use HTTPS, or `localhost` for local development, and allow camera and microphone access when the browser asks.
2. The dialog displays the camera preview and recording controls. Granting access or viewing a preview alone does not send a message.
3. Hold to record. Release an unlocked active recording to send immediately, or drag upward/use **Lock** to continue hands-free. Video messages are limited to **60 seconds** of recorded content.
4. In locked mode, use pause, resume and stop/review as needed, then explicitly send or cancel. Stopping to review does not publish the clip.

Cancelling, closing the recorder, or switching conversations stops camera and microphone tracks and discards the active capture. Late permission results cannot publish a discarded clip. If access is denied or the browser cannot record, the recorder shows an error without sending a message.

Releasing an unlocked recording or choosing **Send** in locked mode submits the clip through the same attachment upload and persistent sending queue as other message files. Its video-message type is preserved through that path, and the server's normal attachment limits still apply. Until the queue has accepted it, a preview is temporary and should not be treated as saved work after closing the recorder.

### Playback

Received video messages play inline in a circular frame. Use play/pause, the seek control and mute/unmute to control playback; the time display shows the current position. These controls belong to the video message, so they do not require opening the ordinary video viewer.

## Conversation organization

Use the selected conversation's three-dot menu for **Pin chat** and **Archive**. To assign a folder, open **Chat tools → Folder**:

- Pinned conversations are prioritized in your list.
- Archived conversations are available through the **Archived** filter. Use **Unarchive** to return them to the ordinary list.
- Enter a folder name in the Folder panel to group a conversation with others; save an empty name to remove its folder assignment. The filter rail or mobile filter row offers your saved folders alongside the built-in filters.

These preferences belong to your account and are saved on the server. Archiving does not delete messages or remove you from a group.

## Emoji in messages

Open **Choose emoji** inside the composer to browse categories, search with English or Persian keywords, and select an available skin tone. Choosing an emoji inserts native Unicode text at the caret or replaces the selected text. If the whole emoji would exceed the existing message-length limit, it is rejected rather than cut in half.

Selecting an emoji does not send the message. Choose **Send** explicitly; the usual draft, reply, edit and persistent-queue rules still apply. Skin-tone preferences and up to **24 recently used choices** are saved separately for each account in this browser. They are not synchronized to the server or another device, and clearing browser data removes them.

The picker opens as a modal bottom sheet with Persian/English direction and light/dark styling on mobile and desktop. It starts at about half the visible height, with a **300 px** minimum on short screens, bounded by the available viewport. Scroll toward later emoji with the wheel downward or an upward swipe to expand it to nearly the full visible height. Reverse vertical scrolling returns it to half height; horizontal, multi-touch and zoom gestures do not resize it.

Use the header's resize button as a touch or keyboard alternative. With that button focused, **ArrowDown** expands the sheet and **ArrowUp** returns it to half height. Resizing preserves the search, emoji-grid scroll position, text draft and local preferences. Close with **Escape**, **Close** or a click outside; focus returns to the **Choose emoji** button. Choosing an emoji returns the caret to the writing input.

Height changes animate smoothly, and reversing direction continues from the current height. Reduced-motion preferences remove the resize transition.

The picker loads on demand from this site and uses native glyphs without a CDN; searches and message text are not sent to a third-party emoji service. First use may need a connection. After loading, offline reopening depends on the browser retaining the required cached assets.

The bundled `emoji-picker-react` **5.1.4** catalog contains **1,906 base entries** and **3,931 entries including variations**, covering Unicode versions up to **16**. Native appearance and support depend on the operating system and font; the picker filters unsupported glyphs. English/Persian search includes vendored Unicode CLDR annotations with their pinned source and Unicode-3.0 license retained in the repository.

Check search, skin tones, insertion position and on-screen keyboard layout on the target phone/browser; desktop checks alone do not establish native rendering on every device.

## Reactions, pinned messages and mentions

Hold a non-interactive part of a message bubble for about **450 ms** to open its menu. Scrolling, swiping or releasing early cancels the hold. Links and buttons keep their own actions. You can also right-click, use **Shift+F10** or select the **React** button that appears when you hover over a message or focus the button with your keyboard.

The reaction row offers these seven reactions: **👍 ❤️ 😂 🎉 😮 😢 👎**. Choose a reaction to add it; choosing your already-selected reaction removes it. Counts update for participants. **Reply**, **Copy**, **Edit**, **Forward**, **Delete** and changing the message's **Topic** follow the existing message permissions.

**Pin/Unpin** requires the **owner** or **admin** role in the selected group or channel's membership. A server-wide Admin Panel role alone does not grant that permission. Pinned messages appear above the history and can be opened from there.

Reactions and pinning are unavailable for pending messages or while offline. If saving fails, the menu stays open with the error so you can retry.

The menu fits mobile and desktop viewports and follows the selected Persian/English direction. Its glass panel has a shadow, background blur only while displayed, and short entrance/exit transitions. Reduced-motion and reduced-transparency preferences are respected, with an opaque fallback where needed.

When writing a message, type `@` followed by part of a member's username to see mention suggestions. Selecting a suggestion inserts the username into the composer.

## Shared media

Open the composer's **paperclip menu → Take photo / Record video** to capture an ordinary media attachment. These actions request the rear/environment camera through the browser's native file-capture controls. The operating system and browser manage the camera interface and permissions, and may show a file picker instead, especially on desktop. Opening the attachment menu alone does not start a camera stream or recording.

Captured files pass through the existing type, size and attachment-count checks, then appear in the attachment preview with the current caption and reply context. Choose **Send** explicitly to use the normal upload, persistent queue and retry flow; capture does not publish a message automatically. Cancelling keeps the text draft and pending attachments. Results returned after the account or conversation changes are ignored.

Verify camera opening, cancellation, preview and sending on each target phone/browser. Desktop file-picker or automated upload checks cover file handling and do not establish that the phone's native camera interface works.

Open **three-dot menu → Media** to browse a conversation's attachments. Filter by images, video, voice/audio, or documents. The list is paginated; use **Load more** or **Previous** to browse older files. Opening an attachment uses the normal authenticated file route.

## Dates, times and the Persian calendar

Product date/time inputs use shared, keyboard-accessible controls with the Persian calendar (`fa-IR-u-ca-persian`) and Persian numerals in both interface languages. Weeks start on **Saturday**, and time uses the **24-hour** clock.

The calendar popup belongs to Ouj Melk Chat and follows its light/dark styling and responsive layout. Field labels follow your selected Persian or English interface language; changing that language does not switch the calendar to Gregorian.

Calendar and clock icons sit at the end of the interface's writing direction: **left in Persian, right in English**. Click or tap anywhere inside a field, including empty space or numeric segments, to open its picker. The icon buttons remain keyboard accessible, and you can edit the date/time segments directly with the keyboard. **Clear** only clears the value and does not open the picker. Inside the calendar, navigate months or jump to today; use the popup's selection, **Done** and **Close** controls.

Business dates and times use **Asia/Tehran**, regardless of the browser's local timezone. Scheduling converts the selected Tehran wall date/time to a UTC ISO timestamp for the API. The existing API and MongoDB date fields keep their current format.

## Message search

Use **Search** in the conversation header and choose **This chat** or **All chats**. You can also restrict results by sender username and a date range. Open a result to navigate to its conversation and message.

Select the date range with the shared Persian-calendar controls. The selected dates include the full corresponding days in **Asia/Tehran**, from the beginning of the first day through the end of the last day, even if your device uses another timezone.

Search covers messages you are currently allowed to see, including text that is stored encrypted on the server. The server decrypts bounded pages of eligible messages for matching instead of creating a plaintext search index. Use **Load more** to continue through older pages; a page without matches can still have more history to scan.

This approach preserves the existing encrypted storage format but can be slower on large histories than a dedicated search index. Deleted, hidden, expired, or inaccessible messages are excluded according to the server's visibility rules.

## Reconnection and synchronization

The server keeps a persistent event journal for message and chat-tool changes. When the app reconnects or becomes visible, it can replay changes after its last stored cursor, refresh affected conversations, and reconcile edits or deletions in loaded history.

The journal complements live WebSocket/SSE events. Your current membership and message visibility still determine what can be returned. Event replay is not a backup and does not restore deleted content.

## Active devices

Open **Chat tools → Devices** to inspect your account's sessions, their browser/device labels, and last activity. The current session is marked. **Sign out device** asks for confirmation and revokes only the selected session. Signing out the current session returns this browser to authentication.

## Scheduled messages

Hold **Send** with a mouse or touch for about **450 ms** to open a themed scheduling dialog for the current text draft. Use the Send button's context menu or **Alt+ArrowDown** for alternative access. A short click or **Enter** still sends immediately. The Send icon is on the left in Persian and on the right in English.

Choose a future Persian/Jalali date and 24-hour time, then confirm **Schedule message**. The calendar stays Persian in both interface languages; **Asia/Tehran** wall time is converted to a UTC ISO timestamp for the server. Scheduling accepts times between ten seconds and one year ahead.

Scheduling currently supports new text messages only. Editing, pending media uploads and voice keep their existing immediate-send behavior; attachments cannot be scheduled. Cancelling or a failed save preserves the draft. A successful server save clears only the submitted draft.

Text scheduled from Send retains its original reply target and selected topic; dispatch still checks the current conversation permissions.

Scheduled messages are saved on the server, so you can close the browser. **The Ouj Melk Chat server must be running to dispatch them.** If it is stopped at the due time, pending work is handled after it starts again. Sending rechecks membership, account state, and posting permissions. An item that fails those checks is shown with an error rather than bypassing the current rules.

**Chat tools → Schedule** remains an alternative way to create a scheduled text message, inspect the list and cancel an item that is still eligible for cancellation.

If a scheduling or chat-tool request fails, including an empty or malformed HTTP response, the interface shows a readable error in the selected language and retains the form values for correction or retry. Raw JSON parser errors are not shown as user-facing failure messages.

## Polls

Open **Chat tools → Polls** and enter a question plus two to ten distinct options, one per line. Participants choose one option and can change their vote while the poll is open. Counts update as votes arrive. The poll creator or a conversation administrator can close the poll; closed polls no longer accept votes.

## Group topics and permissions

Group owners and administrators can create topics and close or reopen them through **Topics**. Assign a message to an open topic using its message controls, then use the topic selector to filter the conversation. Authors can classify their own messages; moving another author's message requires administrator permission.

Under **Group settings**, owners and administrators can configure:

- Whether ordinary members may send messages.
- Whether ordinary members may upload files.
- Slow mode, with a delay from zero to 3,600 seconds between a member's messages.

The group owner can promote a member to administrator or remove that role, with confirmation. These are group roles, separate from the server-wide Admin Panel roles. The server enforces the posting restrictions, including when forwarding or dispatching scheduled messages.

## Voice and video calls

Voice and video calls are temporarily inactive. Choosing a call action shows an explanatory message instead of starting a call. Voice and video messages remain separate composer features.

## Language and direction

Persian is the default when this browser has no saved language preference. Use the global **فارسی / English** control to select either language on sign-in, invitation, chat and administration screens. The choice is remembered in this browser, including an explicitly selected English preference.

Application-owned labels, dialogs, validation, status messages, human-readable errors and accessibility labels follow the selected language. Persian mode uses right-to-left application layout and localized date/number formatting. Date/time inputs retain the Persian calendar and Tehran business timezone in both languages. User-written messages, names, usernames, links, code snippets, identifiers and technical configuration keys retain their original content and direction where appropriate.

## Installation and background notifications

Where the browser offers installation, Ouj Melk Chat uses Persian/RTL installation metadata for Persian and English/LTR metadata for English. Both manifests use square 192×192 and 512×512 icons derived from the original Ouj logo. Select your preferred language before opening the browser's install action; installed-app presentation is controlled by the browser and operating system.

### Optional device setup

After signup, sign in through the existing login flow. Your first authenticated chat offers an optional setup guide in the selected Persian or English language. The guide can also appear once on first use of the installed PWA, and you can reopen it from **Settings → Notifications**.

Opening the guide does not request permissions. Microphone and camera checks are optional and stop immediately after testing. Neither is required for message alerts.

1. Open Ouj Melk Chat over HTTPS. On iPhone or iPad with iOS/iPadOS **16.4 or later**, use **Share → Add to Home Screen**, then open Chat from that icon before continuing. [WebKit’s Home Screen guidance](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/)
2. Under **Settings → Notifications**, turn on **Show notifications** and allow the permission prompt. Turn the same switch off to stop alerts on this device.
3. Turn off **Message preview** to hide the message text. The sender or conversation name may still appear on the lock screen.
4. Open **Set up device permissions** and select **Send test notification**. Check the device's notification center for the result. A successful send alone cannot confirm that you saw it.

Notification permission must be granted separately on each device. Muted conversations do not produce Web Push alerts. Your message-preview preference is preserved; when preview is off, message text is hidden. The background worker remembers the selected language for application-owned notification wording, including generic message text. Sender names and any permitted message preview retain their received content rather than being translated.

### Background delivery and platform support

Web Push can reach the service worker while the app interface is closed. It requires HTTPS, stable VAPID keys, a reachable server and push service, browser/OS notification permission and network access. Force-stopping the browser or app, battery restrictions and other OS policies can prevent delivery; closing the interface alone is different from forcing the application to stop.

When Chat has focus, a short banner appears inside the app and each accepted message push requests one system notification. The device controls sound and how alerts appear. Select the notification to open the conversation. See [WebKit's visible-push requirements](https://webkit.org/blog/16535/).

SSE avoids creating a duplicate notification when Web Push is registered. Activity on another device does not suppress pushes to this device.

If just one conversation is quiet, check whether you muted it. If even the test is missing, check notification access for the site and the browser or installed app in system settings. Restore any blocked permission there, check Focus or Do Not Disturb, then reopen Chat and repeat the test.

On Android, the browser, operating system and launcher determine whether the icon shows an unread count. See [MDN's badge support guide](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/How_to/Display_badge_on_app_icon).

### Badges and account privacy

Where supported, the service worker updates or clears the installed app's badge and opens the target conversation when you select a notification. Returning to the foreground reconciles unread counts, excluding muted conversations. A badge may be a number, a dot or unavailable. On iOS/iPadOS, badge display also depends on notification permission and system settings; see [WebKit's Home Screen badge guidance](https://webkit.org/blog/14112/badging-for-home-screen-web-apps/).

Signing out clears this app's badge and notifications and removes the device subscription. Account-ownership checks reject stale pushes belonging to a previous account, so a device shared between accounts does not reuse another account's notification ownership.

## Long histories and performance

The message history uses virtual rendering so that loaded messages outside the visible window do not all require active message elements. The timeline measures message heights and maintains its reading position as media loads.

Open **Chat tools → Performance** to compare **Loaded messages** with **Rendered message bubbles**, refresh measurements, and optionally record long browser tasks. Measurements remain on this device. The panel shows recent chat-open and long-task measurements; it does not upload a performance report.

## Deployment notes

Deploy Web with the `/api/internal/v1/chat/activity-report` endpoint and the delegated `crm:activity:read` scope before deploying Chat. Existing sessions may need to refresh their authorization. Chat retrieves the roster through `GET /api/integrations/crm/activity-report`. On `POST /api/messages`, the server resolves `activityReportRef` through Web and stores the resulting `activityReportCard` with the message. No migration is required.

Normal server startup initializes the MongoDB collections and indexes required by this branch. Message changes and their replay-journal records use MongoDB transactions, so a replica set is required. Existing SQL releases and their migrations 42/43 are legacy import sources; use the explicit [MongoDB import procedure](./MongoDB#import-a-legacy-sql-installation) rather than starting the active server against a SQL database.

Back up MongoDB records, encryption keys and local/S3 binary files together. The MongoDB change preserves public UUIDs and API field names; files remain with their storage provider and are not moved into chat documents or GridFS. Verify imports, permissions, journal replay and concurrent writes on your own deployment. The features above do not imply Telegram-scale capacity; measure your workload before increasing user counts.

## Related guides

- [Voice and video calls](./Voice-Video-Calls)
- [Push notifications](./Push-Notification-Proxy)
- [Troubleshooting](./Troubleshooting)
