# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project follows [Semantic Versioning](https://semver.org/). While the major version is 0, the project is pre-release and anything may change.

## [Unreleased]

## [0.9.0-alpha.11] - 2026-12-25

### Added

- History of each note: see its earlier versions and restore one, without losing the current one. It is synced.
- Import markdown and text files as new notes.
- On Android, share a note with other apps, and receive text and pictures from them as new notes.
- The number of words and characters under each note.

### Notes

- Update from inside the app. Your notes are kept. The database on the device gets one new table for the history, so do not go back to an older version afterwards.
- The server needs `supabase/migrations/013_note_versions.sql`, run once, to sync the history.
- The history starts with this version, keeps the 20 newest versions of each note and is not part of backups.
- Pictures of a markdown file are not imported.
- None of this has been tried on a phone or in the Windows app yet.

## [0.9.0-alpha.10] - 2026-12-22

### Added

- Find and replace inside a note.
- A YouTube link on its own shows a small video player in the note.
- Read the text of a photo into the note, in Spanish and English, without internet.
- Link notes to the subjects of your schedules: filter the notes by subject, and see the notes of a subject from its schedule.
- Mark a schedule as the current one, so only its subjects are offered when linking a note. A checkbox shows the rest, and a box searches the subjects.
- Select several notes at once to move them, link them to a subject or delete them.
- On Android, the back button closes what is open and goes back to the list.

### Notes

- Update from inside the app. Your notes are kept. The database on the device gets one new table for the subjects of notes, so do not go back to an older version afterwards.
- The server needs `supabase/migrations/012_note_subjects.sql`, run once, to sync the subjects of notes.
- The current schedule is marked on each device, and is not synced.
- The app is bigger, because it carries what it needs to read text from photos.
- Videos, the text of photos and the back button have not been tried on a phone or in the Windows app yet.

## [0.9.0-alpha.9] - 2026-12-22

### Added

- Change the password of the account from Settings, Account. The current one is checked first.
- Change the email of the account, confirmed with the codes sent by email.
- A name and a profile picture. Both are also shown without internet, and the picture button of the folder column shows them.
- Delete the account and everything of it in the cloud, after entering the password. The notes on the device stay.

### Fixed

- A device remembers its linked account by the account itself and not by its email, so changing the email is not taken for another account.

### Notes

- Update from inside the app. Your notes are kept, and the database on the device does not change.
- Before changing the email, update every device and let it sync once.
- The server needs `supabase/migrations/010_avatars.sql` for profile pictures and `011_delete_account.sql` to delete accounts, each run once, and `{{ .Token }}` in the "Change email address" email template.
- The new account actions have not been tried on a phone or in the Windows app yet.

## [0.9.0-alpha.8] - 2026-12-22

### Added

- Folders inside folders: create them, move a folder into another one from its menu, and find your way with a path bar and a list of the subfolders of the open folder.
- Deleting a folder now asks what to do with its notes: keep them, or send them to the trash with its subfolders. Locked content is never deleted. Delete confirmations say the name of the note.
- Search filters: only the open folder, title only, notes with pictures, pinned notes, and a creation or edit date (today, week, month, year or your own range).
- Restore points: the app keeps copies of your notes on the device, by itself and before importing a backup or deleting for good. Restoring never replaces or deletes anything. In Settings, Backup.
- Pictures open full screen when tapped, with pinch zoom, dragging and double tap.
- A menu next to the title of the open note to add a tag, export to Markdown or PDF, and delete. The menu of each note in the list can export it too.

### Changed

- More room for the text on the phone: the row of buttons under the title is gone, margins are smaller and the toolbar sits at the bottom, above the keyboard. Notes are pinned from the menu of the list.
- Syncing uses less internet: only what changed is downloaded, and rounds are less frequent while real time is connected.
- The app opens lighter and the note list does less work while you type.

### Fixed

- Pins and tags changed on another device arrive right away.
- A change arriving from another device while a note is being saved is no longer written over.
- Plurals, wording and two French texts that showed a code instead of a space.

### Notes

- Update from inside the app. Your notes are kept. The database gets one new table for the restore points; nothing that exists is changed.
- For pins and tags to arrive right away, the file `supabase/migrations/009_realtime_pins_tags.sql` has to be run once in the Supabase SQL editor.
- Restore points live only on the device: uninstalling the app removes them.
- The new features have not been tried on a phone or in the Windows app yet.

## [0.9.0-alpha.7] - 2026-12-19

### Added

- Tabs: notes open in tabs at the top, like in a browser. Each tab has its own close button, a tab can be picked with the arrow keys, and on the phone the bar slides sideways. The tabs that were open come back when the app is opened again.
- Schedules: a calendar button above "All notes" opens the new Schedules section. With no schedules it shows a guide in three steps. A schedule is created with a name, can be renamed or deleted from its menu, and opens in a tab.
- Weekly calendar: each schedule shows the week from Monday to Sunday, with the hours of the day, today highlighted, and a colored block for each subject. The hours grow when a subject starts earlier or ends later, and the calendar slides sideways on the phone.
- Subjects: a button adds a subject to the schedule. Only the name and the days are needed (it can be on several days); the type (class or lab), the modality, the start and end hours, the room, the teacher and the color are optional. Pressing a block shows everything about the subject, with buttons to edit or delete it.
- No two subjects can be at the same day and hour: when they clash, the subject is not saved and the message says which subject, which days and which hours.
- Schedules are part of the backup: exporting saves them and importing adds them without ever deleting or hiding anything.
- Schedules sync between your devices like the notes do. Schedules made before this version are sent the first time the app syncs.

### Notes

- Update from inside the app. Your notes are kept. The database gets two new tables for the schedules and their subjects; nothing that exists is changed.
- To sync schedules, the file `supabase/migrations/008_schedules.sql` has to be run once in the Supabase SQL editor. Until then the schedules stay on the device, waiting to be sent, and everything else syncs as usual.
- Schedules and tabs have not been tried on a phone or in the Windows app yet.

## [0.9.0-alpha.6] - 2026-12-19

### Added

- Tables in the editor: a Table button inserts a table (up to 30 rows and 10 columns) and a menu edits it: add or delete rows and columns, header row, delete the table.
- Table lines: choose which lines are drawn (all, horizontal only, outline only, none), their thickness (1 to 4) and their color.
- Table cells: select a row or a column from the menu, merge and split cells, give cells a background color, and align their text horizontally and vertically.
- Column width: drag the edge of a column with the mouse, or choose automatic, narrow, normal or wide from the menu. A wide table scrolls inside the note.
- Paste tables: a table copied from an AI chat, a web page, Word or a spreadsheet becomes a real table with the style of the app. Merged cells and alignment are kept; the colors and lines of the source are not. Pasting without formatting keeps the text.
- Export to PDF: a button next to Export to Markdown opens the print window of the system, where you choose Save as PDF. The page has the title and the note with its tables, formulas and pictures, always in light colors. It works on the computer and on the phone.
- Markdown export writes tables as real markdown tables (merged cells are written once and the cells they cover are left empty).

### Notes

- Update from inside the app. Your notes are kept. Tables are a new kind of block inside the note; notes without tables are stored exactly as before, and nothing in the database changes.
- Tables and the PDF export have not been tried on a phone or in the Windows app yet. On the phone, the PDF uses the print service of Android.

## [0.9.0-alpha.5] - 2026-12-18

### Added

- Pinned notes: inside a folder, a note can be pinned from the button next to Export or from its menu. Pinned notes show first, the most recently pinned on top. Hold a pinned note (mouse or finger) and move it, or use Move up / Move down in its menu, to put the pinned notes in the order you want; only the pinned ones move. Pins sync between devices without ever making a note conflict, and they are part of the backup. They apply inside a folder, not in All notes and not in a search.
- Export a note to Markdown: a button next to the delete button saves the note as a .md file, or as a .zip with an images folder when the note has pictures.
- Merge tags: each tag in the tag manager has a Merge button. The tag you choose keeps its name and color, takes all the notes of the other one, and the other one disappears.
- New app icon for the Windows app and the Android app.

### Notes

- Update from inside the app. Your notes are kept. The database gets a new table for the pins; nothing that exists is changed.
- Pins only sync between devices that have this version. Press and hold to reorder has not been tested on a phone yet.

## [0.9.0-alpha.4] - 2026-12-18

### Added

- Backup: the settings have a new section, Backup. Export saves all the notes (with their folders, tags and pictures, and what is in the trash) in one .zip file. Import reads such a file and adds it to what the device already has: nothing is deleted, a note is only replaced by a newer copy of itself, and before anything changes the window shows how many notes, folders, tags and pictures will be added or updated. It works on the computer and on the phone. Notes in a locked folder are not put in the file.

### Fixed

- Sync: when a round of sync finds no connection, the app tries again by itself after 5 seconds and then waits longer each time, up to a minute, until the connection is back. No more going to the settings to press Sync now.

### Notes

- Update from inside the app. Your notes are kept.
- The backup on Android has not been tested on a phone yet.

## [0.9.0-alpha.3] - 2026-12-17

### Fixed

- The Android app and the Windows installer of 0.9.0-alpha.2 had no sign-in: the settings of the account were not in the builds made by GitHub, so the app hid everything about accounts. They are now in the builds, and a release is refused if they are missing.

### Notes

- If you have 0.9.0-alpha.2, update from inside the app: the new version brings the Account section back in the settings. Your notes are kept.
- An Android app installed before 0.9.0-alpha.2 was signed with another key: uninstall it first. Notes that are not synced with an account are lost when the app is uninstalled.

## [0.9.0-alpha.2] - 2026-12-17

### Fixed

- The Android app is now published with each release. The build of 0.9.0-alpha.1 compiled and signed the app but stopped while checking the signature, so that release only has the Windows installer.
- A test of the tags that failed now and then on a slow machine no longer does.

### Notes

- This is the first version that can be installed on Android, together with the one for Windows. It is installed by hand on each device; later versions update from inside the app.
- An Android app installed before this version was signed with another key: uninstall it first. Notes that are not synced with an account are lost when the app is uninstalled.
- The update on Android has not been tested on a phone yet.

## [0.9.0-alpha.1] - 2026-12-17

### Added

- The app updates itself. When a newer version is published, the computer shows a thin bar at the top with an Update button: one click downloads the installer, installs it and starts the app again, with the progress in the bar. The phone shows an icon with a dot in the top bar: it opens the patch notes of the new version, and Update downloads the app and opens the installer of Android, where one tap on Install finishes it. The first time, Android asks to allow JustNotes to install apps.
- What's new: after an update, a window tells what changed in the new version, once. The settings have a new section, What's new, with the versions that ran on the device and what changed in each. The history starts with the version the device has when it is updated to this one.
- The app looks for a newer version when it opens, when the connection comes back and every 6 hours, and without internet it does nothing. The settings have a button, Check for updates.
- The Android app can be downloaded from a fixed address, which always has the newest version: https://github.com/JustaSimp05/justnotes/releases/download/android-latest/JustNotes.apk

### Changed

- The database moves to version 11, which only adds a table for the history of versions. Existing notes, folders, tags, pictures and pending changes are kept as they are.
- The installers of this version are signed: the Windows installer with the key of the updater, and the Android app with its own key.

### Notes

- This is the first version that can update itself, so it has to be installed by hand on each device. Later versions update from inside the app.
- An Android app installed before this version was signed with another key: uninstall it first, then install this one. Notes that are not synced with an account are lost when the app is uninstalled.
- The update on Android has not been tested on a phone yet, and neither has the one of the computer between two published versions.

## [0.8.0-alpha.1] - 2026-12-17

### Added

- Tags: a note can have several tags, with free names. They are shown as chips under the title, where tags are added by typing (with suggestions of the ones that exist, and a comma to add several at once) and taken off with a button. A name is kept without spaces around it or a leading #, and two tags cannot have the same name, whatever the capital letters or accents. A note has up to 20 tags.
- The list of notes shows the tags of each note (three at most, and how many more).
- Filter by tag, under the search box: the list keeps the notes that have every chosen tag, in a folder or together with a search.
- Tags window, from the profile menu: every tag with how many notes have it, to rename it, change its color or delete it. Deleting asks first and says how many notes lose the tag; the notes are kept. A tag deleted this way is also taken off the notes in the trash.
- Sync of the tags with the account. A note that is in conflict keeps the tags of both versions. For a tag itself the most recent change wins.
- Any color for the folders, chosen with a color picker (a square for saturation and brightness, a hue bar, a hex field, recent colors and the eyedropper where the system has one), also for the tags. The names of colors are gone from the menu of a folder, which now has "Change color".
- The yellow of the conflicts changes by itself to another color when the folders or the tags have one that looks like it, so a conflict is never mistaken for a color of the user.

### Changed

- The database moves to version 9 (the colors of the folders become hex colors, the old names are converted) and to version 10 (tags, and the list of tags of each note). Existing notes, folders and pictures are kept.
- The profile menu has a new entry, Tags, between Settings and Trash.

### Fixed

- Choosing an accent color in the settings no longer moves the window out of place.

### Notes

- Run `supabase/migrations/006_tags.sql` once in the SQL editor of the Supabase project (after 001 to 005). It is safe to run again. Until it is run, the tags stay on each device and wait to be sent, and everything else keeps syncing.
- An older version of the app that sends a note without tags does not take away the tags the note has on the server.
- Two tags with the same name made on two devices while offline stay as two tags.
- Changes to the name or the color of a tag reach the other devices on the next round of sync, not right away.
- The trash, the search, the colors and the tags have not been tested on Android yet.

## [0.7.0-alpha.1] - 2026-12-17

### Added

- Profile menu: the gear of the settings is now a profile icon (the initial of the email, or a generic person when there is no account). Its menu has Settings, Trash and Sync now.
- Trash: the deleted notes can be seen in a window, restored with the pictures that went with them, or deleted for good, one by one or all at once. Both ask first. The note of a folder with a PIN does not show its title in the trash.
- A note that has been in the trash for 30 days is deleted for good, when the app opens and every hour while it is open, with no internet needed. Each note says when it goes.
- Deleting for good follows the account: the other devices drop the note from their trash, the files of its pictures are removed from the storage, and a device that was offline cannot bring the note back. A note that is alive on a device is never deleted because of this: if the server cannot take it any more, it is kept as a new note with all its text and pictures.
- Search: a box over the list of notes that looks in the title and in the text of every note, whatever folder is open, with no internet needed. Capital letters and accents do not matter, a part of a word is enough, and with several words a note needs all of them. The best matches come first, each result shows its folder and the part of its text where the words are, with the words marked.
- Ctrl+F (Cmd+F on a Mac) goes to the search box.

### Changed

- The database moves to version 8 to hold the notes deleted for good that wait to be sent. Existing notes, folders and pictures are kept.
- The message to delete a note now says that it goes to the trash.
- The notes of a folder with a PIN never show up in a search while the folder is locked.

### Notes

- Run `supabase/migrations/005_purge.sql` once in the SQL editor of the Supabase project (after 001 to 004). It is safe to run again.
- A device that was offline and adds a picture to a note that was deleted for good may leave a file in the storage. The data is refused.
- The 30 days are counted with the clock of the device.

## [0.6.0-alpha.1] - 2026-12-17

### Added

- Accounts with email and password. The account is optional: every other feature keeps working with no account and no internet. Sign up and sign in use an 8-digit code sent by email, and a forgotten password is changed with a code as well.
- Password field with a "Show password" button, and a keyboard that does not capitalize or correct what is typed.
- Sync of notes and folders with the account. The notes on the device are the source of truth, and sync runs in the background and waits when there is no connection. The first sign-in uploads the notes of the device. When another account signs in, the app asks before uploading. Signing out keeps the notes on the device.
- Sync of the pictures of the notes, which are downloaded automatically when syncing. Pictures that existed before sync are sent once.
- Changes arrive in a couple of seconds from the other devices, and the note that is open follows them.
- Conflicts: when the same note or folder is changed on two devices while offline, or deleted on one and edited on the other, both full versions are kept and nothing is overwritten. The note shows in yellow in the list, and a window shows both versions side by side with their date and device, to keep one, keep both or edit.
- Sync status and the name of the device in Settings, in the Account section, with a "Sync now" button.

### Changed

- The database moves to version 7 to hold the changes waiting to be sent, the sync state and the conflicts. Existing notes, folders and pictures are kept.

### Notes

- The server is Supabase. The tables, the policies and the realtime publication are in `supabase/migrations`, to be run in order (001 to 004).
- Notes are stored as plain data on the server and are not end-to-end encrypted.

## [0.5.0-alpha.1] - 2026-12-16

### Added

- Images in notes, stored on the device and working offline.
- "Insert image" button in the editor toolbar, with a file picker (gallery and camera on a phone). Several images can be chosen at once.
- Paste images with Ctrl+V, or with Paste on a phone, and drop image files on a note. When the clipboard also has text, the text is pasted, so copying from a spreadsheet works as before.
- Big pictures are scaled down to 2000 px on the long side and compressed when they are added. PNG images stay PNG, GIFs keep their animation and small pictures are kept as they are.
- Resize an image with the handle at its corner (mouse or finger) or with the 25%, 50%, 75% and 100% buttons. With the keyboard, use the arrows on the handle, or `+` and `-` with the image selected.
- Optional caption under each image, with a button to add it. Captions are part of the text of the note.
- Deleting a note sends its images to the trash with it.

### Changed

- The database moves to version 4 to hold the images. Existing notes and folders are kept.

### Notes

- Pasting with a long press on a phone depends on the keyboard or the app handing the image over as a file. It has not been tested on a phone yet.

## [0.4.0-alpha.2] - 2026-12-16

### Added

- Settings window: appearance (light, dark or follow the system, accent color), interface size, reduced motion, editor font and width, note order and list layout, and keyboard shortcuts that can be rebound on desktop.
- Ten languages with right-to-left support (Spanish, English, French, Portuguese, Russian, Chinese, Hindi, Japanese, Arabic and Urdu). The translations still need a review by native speakers.
- Link button in the editor (Ctrl+K) with a dialog to add, edit and remove links.
- Links open with a click or a tap, with Ctrl+click, or with the "Open link" button of the link dialog. They open in the system browser on desktop, in the phone browser on Android and in a new tab on the web. Only web, email and phone addresses are opened.
- Pasted Markdown is converted to rich text.
- PIN lock for the whole app and for each folder. The PIN is kept on the device, wrong tries make the app wait longer, and locked folders hide their notes everywhere. A "Lock now" menu item locks the app at once.
- Unlock with the fingerprint on Android, with the PIN always available as a fallback.

### Fixed

- The math menu no longer takes the focus away from the editor.
- Text such as `5 * 3 * 2` or `2 ** 3 ** 2` keeps its asterisks when typed or pasted instead of turning part of it into italic or bold.
- Buttons in dialogs keep their text on one line and the footer wraps on narrow screens.

## [0.4.0-alpha.1] - 2026-12-15

### Added

- Rich text editor for notes: headings, bold, italic, underline, strikethrough, code, bulleted, numbered and task lists, indent and outdent, quotes, code blocks and separator lines. Every action has a button with its shortcut in the tooltip.
- Math formulas, drawn with KaTeX and working offline: inline formulas (`$x^2$`) and block formulas (`$$x^2$$`, `\[ x^2 \]`). Click a formula to edit or delete it.
- One math button in the toolbar with a menu: inline formula, block formula, templates (fraction, square root, power, subscript, sum, integral, limit), Greek letters and operators.
- Live preview while writing a formula, with a message when it is empty or not valid yet.
- Pasting formulas: text copied from AI chats, web pages and documents becomes real formulas, whether they are written as `\[ ... \]`, `$$ ... $$`, `\( ... \)`, `$ ... $`, or drawn with KaTeX or MathML. Text without formulas is pasted as before.

### Changed

- Notes are now stored as rich text. Notes written before this version are kept and shown as plain paragraphs; they are converted only when edited.

## [0.3.0-alpha.1] - 2026-12-14

### Added

- Folders for notes, each with its own color, stored on the device. Existing notes are kept.
- Folder column in the sidebar: one tile per folder with its letter and color, a home button for all notes and a button to create folders.
- Right-click menus for folders (rename, change color, delete) and for notes (move to folder, delete). Each note also has a button with three dots for the same menu.
- Drag a note onto a folder to move it, onto the home button to take it out of its folder, or onto another note to group both in a new folder.
- Deleting a folder keeps its notes and subfolders: they move up one level.
- Drag and drop also works inside the desktop window.
- Context menu component with submenus and full keyboard support.
- Nested folders are supported by the data model; the screen shows only top-level folders for now.

## [0.2.0-alpha.1] - 2026-11-29

### Added

- Windows desktop app shell built with Tauri 2.
- GitHub Actions workflow that builds the Windows installer.
- Android app shell built with Capacitor 8.

### Changed

- Desktop build workflow runs only when the desktop shell changes.
- The desktop app version is read from the app package.json.

### Fixed

- Layout respects the status bar, navigation bar and notch on phones.

## [0.1.0-alpha.1] - 2026-11-25

### Added

- pnpm workspace monorepo with the app in `apps/app` (Vite, React, TypeScript).
- Tailwind CSS.
- Prettier, EditorConfig and Git attributes for consistent formatting.
- Husky and commitlint to enforce Conventional Commits.
- Vitest and Testing Library test setup.
- GitHub Actions workflow for format check, lint, tests and build.
- Cursor project rules.
- README, contributing guide and changelog.
- Design tokens with light and dark themes (red accent, yellow reserved for sync conflicts).
- Inter font bundled with the app so it works offline.
- Button, text field and modal components.
- Responsive app layout: fixed sidebar on desktop, slide-over menu on mobile.
- Note data model with soft delete.
- Local note storage with Dexie (IndexedDB), working without internet.
- Create, edit and delete notes.
- Live note list, note editor and main screen connected to the notes.
